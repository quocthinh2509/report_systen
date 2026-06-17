import getDb from '@/lib/db';
import { generateQuestions, getAccessToken } from '@/lib/api-client';
import { type NextRequest } from 'next/server';

interface QuestionSetRow {
  id: number;
  api_token: string;
  status: string;
}

interface ItemRow {
  id: number;
  competency_id: number;
  competency_group_id: number;
  segmentation: number;
  level: number;
  number_of_questions: number;
  signal_override: string | null;
}

interface CompetencyRow {
  id: number;
  name: string;
  definition: string;
}

interface IndicatorRow {
  level: number;
  content: string;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const questionSet = db.prepare('SELECT * FROM question_sets WHERE id = ?').get(id) as QuestionSetRow | undefined;
  if (!questionSet) {
    return Response.json({ error: 'Question set not found' }, { status: 404 });
  }

  let apiToken: string;
  try {
    apiToken = await getAccessToken();
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return Response.json({ error: `Failed to get API token: ${errorMessage}` }, { status: 500 });
  }

  const items = db.prepare('SELECT * FROM question_set_items WHERE question_set_id = ?').all(id) as ItemRow[];

  if (items.length === 0) {
    return Response.json({ error: 'No items configured for this question set' }, { status: 400 });
  }

  const results: { itemId: number; success: boolean; questions?: string[]; error?: string }[] = [];

  for (const item of items) {
    try {
      // Get competency details
      const competency = db.prepare('SELECT * FROM competencies WHERE id = ?').get(item.competency_id) as CompetencyRow;

      // Get behaviour indicators (use signal_override if available)
      let signals: string[];

      if (item.signal_override) {
        signals = JSON.parse(item.signal_override);
      } else {
        const indicators = db.prepare(
          'SELECT * FROM behaviour_indicators WHERE competency_id = ? AND level = ? ORDER BY sort_order'
        ).all(item.competency_id, item.level) as IndicatorRow[];

        signals = indicators.map(i => i.content);
      }

      const response = await generateQuestions({
        inputs: [{
          competency_group_id: item.competency_group_id,
          competency_name_id: item.competency_id,
          segmentation: item.segmentation,
          definition: competency.definition || '',
          level: item.level,
          behaviour_indicators: signals,
          number_of_questions: item.number_of_questions,
        }]
      }, apiToken);

      const responseData = response.set_attributes?.data?.[0];
      if (!responseData) {
        throw new Error('Invalid response format from API');
      }

      // Save generated questions
      db.prepare(`
        UPDATE question_set_items 
        SET generated_questions = ?, api_note = ?, generated_at = datetime('now')
        WHERE id = ?
      `).run(
        JSON.stringify(responseData.questions || []),
        responseData.note || null,
        item.id
      );

      results.push({ itemId: item.id, success: true, questions: responseData.questions });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      results.push({ itemId: item.id, success: false, error: errorMessage });
    }
  }

  // Update question set status
  const allSuccess = results.every(r => r.success);
  const newStatus = allSuccess ? 'generated' : 'draft';
  db.prepare("UPDATE question_sets SET status = ?, updated_at = datetime('now') WHERE id = ?").run(newStatus, id);

  return Response.json({ status: newStatus, results });
}
