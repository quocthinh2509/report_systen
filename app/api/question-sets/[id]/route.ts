import getDb from '@/lib/db';
import { type NextRequest } from 'next/server';

interface QuestionSetItem {
  id: number;
  competency_group_id: number;
  competency_id: number;
  level: number;
  competency_name?: string;
  competency_definition?: string;
  group_name?: string;
  generated_questions?: string;
  signal_override?: string | null;
  api_note?: string | null;
  generated_at?: string | null;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const questionSet = db.prepare(`
    SELECT qs.*, t.name as target_name
    FROM question_sets qs
    LEFT JOIN targets t ON t.id = qs.target_id
    WHERE qs.id = ?
  `).get(id);

  if (!questionSet) {
    return Response.json({ error: 'Question set not found' }, { status: 404 });
  }

  const items = db.prepare(`
    SELECT qsi.*, c.name as competency_name, c.definition as competency_definition,
           cg.name as group_name
    FROM question_set_items qsi
    JOIN competencies c ON c.id = qsi.competency_id
    JOIN competency_groups cg ON cg.id = qsi.competency_group_id
    WHERE qsi.question_set_id = ?
    ORDER BY cg.sort_order, c.sort_order
  `).all(id) as QuestionSetItem[];

  // Parse JSON fields and retrieve behaviour indicators + signals
  const parsedItems = items.map(item => {
    const indicators = db.prepare(`
      SELECT content 
      FROM behaviour_indicators 
      WHERE competency_id = ? AND level = ?
      ORDER BY sort_order
    `).all(item.competency_id, item.level) as { content: string }[];

    const compSignals = db.prepare(`
      SELECT content 
      FROM competency_signals 
      WHERE competency_id = ? AND level = ?
      ORDER BY sort_order
    `).all(item.competency_id, item.level) as { content: string }[];

    // Determine effective signals: signal_override > competency_signals > behaviour_indicators
    let effectiveSignals: string[];
    if (item.signal_override) {
      effectiveSignals = JSON.parse(item.signal_override);
    } else if (compSignals.length > 0) {
      effectiveSignals = compSignals.map(s => s.content);
    } else {
      effectiveSignals = indicators.map(i => i.content);
    }

    return {
      ...item,
      behaviour_indicators: indicators.map(i => i.content),
      competency_signals: compSignals.map(s => s.content),
      effective_signals: effectiveSignals,
      signal_override: item.signal_override ? JSON.parse(item.signal_override) : null,
      generated_questions: item.generated_questions ? JSON.parse(item.generated_questions) : [],
    };
  });

  return Response.json({ ...questionSet, items: parsedItems });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const db = getDb();

  const questionSet = db.prepare('SELECT * FROM question_sets WHERE id = ?').get(id);
  if (!questionSet) {
    return Response.json({ error: 'Question set not found' }, { status: 404 });
  }

  const fields: string[] = [];
  const values: (string | number)[] = [];

  if (body.name !== undefined) { fields.push('name = ?'); values.push(body.name); }
  if (body.status !== undefined) { fields.push('status = ?'); values.push(body.status); }
  if (body.api_token !== undefined) { fields.push('api_token = ?'); values.push(body.api_token); }
  fields.push("updated_at = datetime('now')");

  if (fields.length > 1) {
    values.push(Number(id));
    db.prepare(`UPDATE question_sets SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }

  const updated = db.prepare('SELECT * FROM question_sets WHERE id = ?').get(id);
  return Response.json(updated);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  db.prepare('DELETE FROM question_set_items WHERE question_set_id = ?').run(id);
  db.prepare('DELETE FROM question_sets WHERE id = ?').run(id);
  return Response.json({ success: true });
}
