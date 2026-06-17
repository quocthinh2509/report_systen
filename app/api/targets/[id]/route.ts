import getDb from '@/lib/db';
import { type NextRequest } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const target = db.prepare('SELECT * FROM targets WHERE id = ?').get(id);
  if (!target) {
    return Response.json({ error: 'Target not found' }, { status: 404 });
  }

  // Get mapped competencies with group info
  const competencies = db.prepare(`
    SELECT c.*, cg.name as group_name, cg.sort_order as group_sort_order
    FROM target_competency_map tcm
    JOIN competencies c ON c.id = tcm.competency_id
    JOIN competency_groups cg ON cg.id = c.competency_group_id
    WHERE tcm.target_id = ?
    ORDER BY cg.sort_order, c.sort_order
  `).all(id) as any[];

  // Get behaviour indicators for each competency
  for (const c of competencies) {
    const indicators = db.prepare(
      'SELECT * FROM behaviour_indicators WHERE competency_id = ? ORDER BY level, sort_order'
    ).all(c.id) as any[];

    c.behaviour_indicators = {
      level_1: indicators.filter(i => i.level === 1).map(i => i.content),
      level_2: indicators.filter(i => i.level === 2).map(i => i.content),
      level_3: indicators.filter(i => i.level === 3).map(i => i.content),
    };
  }

  return Response.json({ ...target, competencies });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { name, description, competency_ids } = body;

  const db = getDb();

  const target = db.prepare('SELECT * FROM targets WHERE id = ?').get(id);
  if (!target) {
    return Response.json({ error: 'Target not found' }, { status: 404 });
  }

  const updateTarget = db.transaction(() => {
    if (name !== undefined) {
      db.prepare('UPDATE targets SET name = ?, updated_at = datetime(\'now\') WHERE id = ?').run(name, id);
    }
    if (description !== undefined) {
      db.prepare('UPDATE targets SET description = ?, updated_at = datetime(\'now\') WHERE id = ?').run(description, id);
    }
    if (competency_ids !== undefined) {
      db.prepare('DELETE FROM target_competency_map WHERE target_id = ?').run(id);
      const insert = db.prepare('INSERT INTO target_competency_map (target_id, competency_id) VALUES (?, ?)');
      for (const cId of competency_ids) {
        insert.run(id, cId);
      }
    }
  });

  updateTarget();
  const updated = db.prepare('SELECT * FROM targets WHERE id = ?').get(id);
  return Response.json(updated);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  db.prepare('DELETE FROM target_competency_map WHERE target_id = ?').run(id);
  db.prepare('DELETE FROM targets WHERE id = ?').run(id);
  return Response.json({ success: true });
}
