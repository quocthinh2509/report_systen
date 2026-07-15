import getDb from '@/lib/db';
import { type NextRequest } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const competency = db.prepare('SELECT * FROM competencies WHERE id = ?').get(id);
  if (!competency) {
    return Response.json({ error: 'Competency not found' }, { status: 404 });
  }

  const indicators = db.prepare(
    'SELECT * FROM behaviour_indicators WHERE competency_id = ? ORDER BY level, sort_order'
  ).all(id);

  const signals = db.prepare(
    'SELECT * FROM competency_signals WHERE competency_id = ? ORDER BY level, sort_order'
  ).all(id);

  const group = db.prepare(
    'SELECT * FROM competency_groups WHERE id = ?'
  ).get((competency as { competency_group_id: number }).competency_group_id);

  return Response.json({ ...competency, group, indicators, signals });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const db = getDb();

  const competency = db.prepare('SELECT * FROM competencies WHERE id = ?').get(id);
  if (!competency) {
    return Response.json({ error: 'Competency not found' }, { status: 404 });
  }

  const update = db.transaction(() => {
    // Update competency fields
    if (body.name !== undefined || body.definition !== undefined) {
      const fields: string[] = [];
      const values: (string | number)[] = [];

      if (body.name !== undefined) { fields.push('name = ?'); values.push(body.name); }
      if (body.definition !== undefined) { fields.push('definition = ?'); values.push(body.definition); }
      fields.push("updated_at = datetime('now')");

      values.push(Number(id));
      db.prepare(`UPDATE competencies SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    }

    // Update indicators if provided
    if (body.indicators) {
      // Delete existing indicators for this competency
      db.prepare('DELETE FROM behaviour_indicators WHERE competency_id = ?').run(id);

      // Insert new indicators
      const insertIndicator = db.prepare(
        'INSERT INTO behaviour_indicators (competency_id, level, content, sort_order) VALUES (?, ?, ?, ?)'
      );
      for (const indicator of body.indicators) {
        insertIndicator.run(id, indicator.level, indicator.content, indicator.sort_order || 0);
      }
    }

    // Update signals if provided
    if (body.signals) {
      // Delete existing signals for this competency
      db.prepare('DELETE FROM competency_signals WHERE competency_id = ?').run(id);

      // Insert new signals
      const insertSignal = db.prepare(
        'INSERT INTO competency_signals (competency_id, level, content, sort_order) VALUES (?, ?, ?, ?)'
      );
      for (const signal of body.signals) {
        insertSignal.run(id, signal.level, signal.content, signal.sort_order || 0);
      }
    }
  });

  update();

  // Return updated data
  const updated = db.prepare('SELECT * FROM competencies WHERE id = ?').get(id) as Record<string, any>;
  const indicators = db.prepare(
    'SELECT * FROM behaviour_indicators WHERE competency_id = ? ORDER BY level, sort_order'
  ).all(id);
  const signals = db.prepare(
    'SELECT * FROM competency_signals WHERE competency_id = ? ORDER BY level, sort_order'
  ).all(id);

  return Response.json({ ...updated, indicators, signals });
}
