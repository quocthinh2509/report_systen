import getDb from '@/lib/db';
import { type NextRequest } from 'next/server';

export async function GET() {
  const db = getDb();
  const targets = db.prepare(`
    SELECT t.*, 
      (SELECT COUNT(*) FROM target_competency_map WHERE target_id = t.id) as competency_count
    FROM targets t 
    ORDER BY t.created_at DESC
  `).all();
  
  return Response.json(targets);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { name, description } = body;

  if (!name) {
    return Response.json({ error: 'Name is required' }, { status: 400 });
  }

  const db = getDb();
  const result = db.prepare(
    'INSERT INTO targets (name, description) VALUES (?, ?)'
  ).run(name, description || null);

  const target = db.prepare('SELECT * FROM targets WHERE id = ?').get(result.lastInsertRowid);
  return Response.json(target, { status: 201 });
}
