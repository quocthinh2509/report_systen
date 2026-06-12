import getDb from '@/lib/db';
import { generateQuestions } from '@/lib/api-client';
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
  const body = await request.json();
  const db = getDb();

  const questionSet = db.prepare('SELECT * FROM question_sets WHERE id = ?').get(id) as QuestionSetRow | undefined;
  if (!questionSet) {
    return Response.json({ error: 'Question set not found' }, { status: 404 });
  }

  const apiToken = body.api_token || questionSet.api_token;
  if (!apiToken) {
    return Response.json({ error: 'API token is required' }, { status: 400 });
  }

  // Save token if provided
  if (body.api_token) {
    db.prepare('UPDATE question_sets SET api_token = ? WHERE id = ?').run(body.api_token, id);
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
      let signals: { level_1: string[]; level_2: string[]; level_3: string[] };

      if (item.signal_override) {
        signals = JSON.parse(item.signal_override);
      } else {
        const indicators = db.prepare(
          'SELECT * FROM behaviour_indicators WHERE competency_id = ? ORDER BY level, sort_order'
        ).all(item.competency_id) as IndicatorRow[];

        signals = {
          level_1: indicators.filter(i => i.level === 1).map(i => i.content),
          level_2: indicators.filter(i => i.level === 2).map(i => i.content),
          level_3: indicators.filter(i => i.level === 3).map(i => i.content),
        };
      }

      const response = await generateQuestions({
        competency_name: competency.name,
        competency_definition: competency.definition || '',
        segmentation: item.segmentation,
        level: item.level,
        number_of_questions: item.number_of_questions,
        behaviour_indicators: signals,
      }, apiToken);

      // Save generated questions
      db.prepare(`
        UPDATE question_set_items 
        SET generated_questions = ?, api_note = ?, generated_at = datetime('now')
        WHERE id = ?
      `).run(
        JSON.stringify(response.questions),
        response.note || null,
        item.id
      );

      results.push({ itemId: item.id, success: true, questions: response.questions });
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
