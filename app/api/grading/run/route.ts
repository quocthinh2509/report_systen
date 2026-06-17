import getDb from '@/lib/db';
import { gradeAnswer, getAccessToken } from '@/lib/api-client';
import { type NextRequest } from 'next/server';

interface AnswerRow {
  id: number;
  candidate_id: number;
  question_set_item_id: number;
  question_text: string;
  answer_text: string;
}

interface ItemRow {
  id: number;
  competency_id: number;
  level: number;
  signal_override: string | null;
}

interface CompetencyRow {
  name: string;
  definition: string;
}

interface IndicatorRow {
  level: number;
  content: string;
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { question_set_id, candidate_ids } = body;

  if (!question_set_id) {
    return Response.json({ error: 'question_set_id is required' }, { status: 400 });
  }

  let apiToken: string;
  try {
    apiToken = await getAccessToken();
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return Response.json({ error: `Failed to get API token: ${errorMessage}` }, { status: 500 });
  }

  const db = getDb();

  // Get answers to grade
  let answers: AnswerRow[];
  if (candidate_ids && candidate_ids.length > 0) {
    const placeholders = candidate_ids.map(() => '?').join(',');
    answers = db.prepare(`
      SELECT ca.* FROM candidate_answers ca
      JOIN question_set_items qsi ON qsi.id = ca.question_set_item_id
      WHERE qsi.question_set_id = ? AND ca.candidate_id IN (${placeholders})
      AND ca.answer_text IS NOT NULL AND ca.answer_text != ''
    `).all(question_set_id, ...candidate_ids) as AnswerRow[];
  } else {
    answers = db.prepare(`
      SELECT ca.* FROM candidate_answers ca
      JOIN question_set_items qsi ON qsi.id = ca.question_set_item_id
      WHERE qsi.question_set_id = ?
      AND ca.answer_text IS NOT NULL AND ca.answer_text != ''
    `).all(question_set_id) as AnswerRow[];
  }

  // SSE streaming
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (data: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      sendEvent({ type: 'start', total: answers.length });

      let graded = 0;
      let errors = 0;

      for (const answer of answers) {
        try {
          // Get item and competency details
          const item = db.prepare('SELECT * FROM question_set_items WHERE id = ?').get(answer.question_set_item_id) as ItemRow;
          const competency = db.prepare('SELECT * FROM competencies WHERE id = ?').get(item.competency_id) as CompetencyRow;

          // Get signals
          let signals: string[];
          if (item.signal_override) {
            signals = JSON.parse(item.signal_override);
          } else {
            const indicators = db.prepare(
              'SELECT * FROM behaviour_indicators WHERE competency_id = ? AND level = ? ORDER BY sort_order'
            ).all(item.competency_id, item.level) as IndicatorRow[];
            signals = indicators.map(i => i.content);
          }

          const result = await gradeAnswer({
            competency_name: competency.name,
            competency_definition: competency.definition || '',
            level: item.level,
            question: answer.question_text,
            answer: answer.answer_text,
            signals,
          }, apiToken);

          // Save grading result
          db.prepare(`
            INSERT INTO grading_results 
            (candidate_answer_id, candidate_id, question_set_item_id, signal_used, level, score, signals_summary, standard_breakdown, feedback, api_token)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            answer.id,
            answer.candidate_id,
            answer.question_set_item_id,
            JSON.stringify(signals),
            result.level,
            result.score,
            JSON.stringify(result.signals_summary),
            result.standard_breakdown,
            result.feedback,
            apiToken
          );

          graded++;
          sendEvent({
            type: 'progress',
            graded,
            total: answers.length,
            current: {
              candidateId: answer.candidate_id,
              competency: competency.name,
              score: result.score,
              level: result.level,
            },
          });
        } catch (error) {
          errors++;
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          sendEvent({
            type: 'error',
            answerId: answer.id,
            candidateId: answer.candidate_id,
            error: errorMessage,
          });
        }
      }

      sendEvent({ type: 'complete', graded, errors, total: answers.length });
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
