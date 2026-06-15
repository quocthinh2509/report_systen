import getDb from '@/lib/db';
import { type NextRequest } from 'next/server';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> }
) {
  const { itemId } = await params;
  const body = await request.json();
  const db = getDb();

  const item = db.prepare('SELECT * FROM question_set_items WHERE id = ?').get(itemId);
  if (!item) {
    return Response.json({ error: 'Question set item not found' }, { status: 404 });
  }

  const fields: string[] = [];
  const values: (string | number)[] = [];

  if (body.generated_questions !== undefined) {
    fields.push('generated_questions = ?');
    values.push(JSON.stringify(body.generated_questions));
  }

  if (body.api_note !== undefined) {
    fields.push('api_note = ?');
    values.push(body.api_note);
  }

  if (fields.length > 0) {
    values.push(Number(itemId));
    db.prepare(`UPDATE question_set_items SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }

  const updated = db.prepare('SELECT * FROM question_set_items WHERE id = ?').get(itemId);
  return Response.json(updated);
}
