import getDb from '@/lib/db';
import { type NextRequest } from 'next/server';

export async function GET() {
  const db = getDb();
  const sets = db.prepare(`
    SELECT qs.*, t.name as target_name,
      (SELECT COUNT(*) FROM question_set_items WHERE question_set_id = qs.id) as item_count
    FROM question_sets qs
    LEFT JOIN targets t ON t.id = qs.target_id
    ORDER BY qs.created_at DESC
  `).all();

  return Response.json(sets);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { target_id, name, api_token, items } = body;

  if (!target_id || !name) {
    return Response.json({ error: 'target_id and name are required' }, { status: 400 });
  }

  const db = getDb();

  const createSet = db.transaction(() => {
    const result = db.prepare(
      'INSERT INTO question_sets (target_id, name, api_token, status) VALUES (?, ?, ?, ?)'
    ).run(target_id, name, api_token || null, 'draft');

    const setId = result.lastInsertRowid;

    // Insert question set items
    if (items && items.length > 0) {
      const insertItem = db.prepare(`
        INSERT INTO question_set_items 
        (question_set_id, competency_group_id, competency_id, segmentation, level, number_of_questions, signal_override) 
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      for (const item of items) {
        insertItem.run(
          setId,
          item.competency_group_id,
          item.competency_id,
          item.segmentation || 1,
          item.level,
          item.number_of_questions || 2,
          item.signal_override ? JSON.stringify(item.signal_override) : null
        );
      }
    }

    return setId;
  });

  const setId = createSet();
  const questionSet = db.prepare('SELECT * FROM question_sets WHERE id = ?').get(setId) as Record<string, any>;
  const setItems = db.prepare('SELECT * FROM question_set_items WHERE question_set_id = ?').all(setId);

  return Response.json({ ...questionSet, items: setItems }, { status: 201 });
}
