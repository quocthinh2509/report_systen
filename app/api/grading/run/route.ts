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
  competency_group_id: number;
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

  // Group answers by candidate_id — token sẽ được lấy mới cho mỗi ứng viên
  const answersByCandidate = new Map<number, AnswerRow[]>();
  for (const answer of answers) {
    if (!answersByCandidate.has(answer.candidate_id)) {
      answersByCandidate.set(answer.candidate_id, []);
    }
    answersByCandidate.get(answer.candidate_id)!.push(answer);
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

      for (const [candidateId, candidateAnswers] of answersByCandidate) {
        // Lấy token mới cho mỗi ứng viên
        let apiToken: string;
        try {
          apiToken = await getAccessToken();
          sendEvent({ type: 'token_refreshed', candidateId });
        } catch (tokenError) {
          const errorMessage = tokenError instanceof Error ? tokenError.message : 'Unknown error';
          // Nếu không lấy được token, báo lỗi toàn bộ câu của ứng viên này và bỏ qua
          for (const answer of candidateAnswers) {
            errors++;
            sendEvent({
              type: 'error',
              answerId: answer.id,
              candidateId: answer.candidate_id,
              error: `Không thể lấy token: ${errorMessage}`,
            });
          }
          continue;
        }

        for (const answer of candidateAnswers) {
          try {
            // Get item and competency details
            const item = db.prepare('SELECT * FROM question_set_items WHERE id = ?').get(answer.question_set_item_id) as ItemRow;
            const competency = db.prepare('SELECT * FROM competencies WHERE id = ?').get(item.competency_id) as CompetencyRow;

            // Helper to get signals for a specific level (override > competency_signals > behaviour_indicators)
            const getSignalsForLevel = (lvl: number) => {
              if (lvl === item.level && item.signal_override) {
                return JSON.parse(item.signal_override) as string[];
              }
              
              // Try competency_signals first
              const compSignals = db.prepare(
                'SELECT content FROM competency_signals WHERE competency_id = ? AND level = ? ORDER BY sort_order'
              ).all(item.competency_id, lvl) as { content: string }[];
              
              if (compSignals.length > 0) {
                return compSignals.map(s => s.content);
              }
              
              // Fallback to behaviour_indicators
              const indicators = db.prepare(
                'SELECT content FROM behaviour_indicators WHERE competency_id = ? AND level = ? ORDER BY sort_order'
              ).all(item.competency_id, lvl) as { content: string }[];
              return indicators.map(i => i.content);
            };

            const signalPayload = {
              level_1: getSignalsForLevel(1),
              level_2: getSignalsForLevel(2),
              level_3: getSignalsForLevel(3)
            };

            const totalSignalsCount = signalPayload.level_1.length + signalPayload.level_2.length + signalPayload.level_3.length;

            let result: {
              level: string;
              score: string;
              signals_summary: Record<string, unknown>;
              standard_breakdown: string;
              feedback: string;
            };

            if (!answer.answer_text || !answer.answer_text.trim()) {
              result = {
                level: '0',
                score: '0',
                signals_summary: { info: 'Ứng viên không trả lời câu hỏi' },
                standard_breakdown: 'Không có câu trả lời từ ứng viên.',
                feedback: 'Ứng viên không cung cấp câu trả lời cho câu hỏi này.'
              };
            } else if (totalSignalsCount === 0) {
              throw new Error(`Năng lực "${competency.name}" không có signals đánh giá. Vui lòng cấu hình signals cho năng lực này.`);
            } else {
              result = await gradeAnswer({
                competency_group_id: item.competency_group_id,
                competency_name_id: item.competency_id,
                question: answer.question_text,
                signal: signalPayload,
                candidate_answer: answer.answer_text,
              }, apiToken);
            }

            // Save grading result (save the full multi-level signals in signal_used)
            db.prepare(`
              INSERT INTO grading_results 
              (candidate_answer_id, candidate_id, question_set_item_id, signal_used, level, score, signals_summary, standard_breakdown, feedback, api_token)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
              answer.id,
              answer.candidate_id,
              answer.question_set_item_id,
              JSON.stringify(signalPayload),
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
