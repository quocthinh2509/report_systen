import getDb from '@/lib/db';
import { type NextRequest } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ setId: string }> }
) {
  const { setId } = await params;
  const db = getDb();

  const questionSet = db.prepare('SELECT * FROM question_sets WHERE id = ?').get(setId);
  if (!questionSet) {
    return Response.json({ error: 'Question set not found' }, { status: 404 });
  }

  // Get all candidates who have answers for this question set
  const candidates = db.prepare(`
    SELECT DISTINCT c.*
    FROM candidates c
    JOIN candidate_answers ca ON ca.candidate_id = c.id
    JOIN question_set_items qsi ON qsi.id = ca.question_set_item_id
    WHERE qsi.question_set_id = ?
    ORDER BY c.email
  `).all(setId);

  // Get all grading results for this set
  const results = db.prepare(`
    SELECT gr.*, ca.question_text, ca.answer_text,
           c.name as competency_name, cg.name as group_name,
           qsi.level as expected_level
    FROM grading_results gr
    JOIN candidate_answers ca ON ca.id = gr.candidate_answer_id
    JOIN question_set_items qsi ON qsi.id = gr.question_set_item_id
    JOIN competencies c ON c.id = qsi.competency_id
    JOIN competency_groups cg ON cg.id = qsi.competency_group_id
    WHERE qsi.question_set_id = ?
    ORDER BY gr.candidate_id, cg.sort_order, c.sort_order
  `).all(setId);

  // Group results by candidate
  const resultsByCandidate: Record<string, unknown[]> = {};
  for (const r of results) {
    const candidateId = String((r as { candidate_id: number }).candidate_id);
    if (!resultsByCandidate[candidateId]) {
      resultsByCandidate[candidateId] = [];
    }
    resultsByCandidate[candidateId].push(r);
  }

  return Response.json({
    questionSet,
    candidates,
    resultsByCandidate,
  });
}
