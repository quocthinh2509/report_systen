import getDb from '@/lib/db';
import { type NextRequest } from 'next/server';

interface CompetencyRow {
  id: number;
  competency_group_id: number;
  name: string;
  definition: string;
  sort_order: number;
}

interface GroupRow {
  id: number;
  name: string;
  sort_order: number;
}

interface IndicatorRow {
  id: number;
  competency_id: number;
  level: number;
  content: string;
  sort_order: number;
}

interface SignalRow {
  id: number;
  competency_id: number;
  level: number;
  content: string;
  sort_order: number;
}

export async function GET() {
  const db = getDb();

  const groups = db.prepare('SELECT * FROM competency_groups ORDER BY sort_order').all() as GroupRow[];
  const competencies = db.prepare('SELECT * FROM competencies ORDER BY sort_order').all() as CompetencyRow[];
  const indicators = db.prepare('SELECT * FROM behaviour_indicators ORDER BY competency_id, level, sort_order').all() as IndicatorRow[];
  const signals = db.prepare('SELECT * FROM competency_signals ORDER BY competency_id, level, sort_order').all() as SignalRow[];

  // Nest: groups → competencies → indicators + signals
  const result = groups.map(group => ({
    ...group,
    competencies: competencies
      .filter(c => c.competency_group_id === group.id)
      .map(comp => ({
        ...comp,
        indicators: indicators.filter(i => i.competency_id === comp.id),
        signals: signals.filter(s => s.competency_id === comp.id),
      })),
  }));

  return Response.json(result);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { type } = body;

  const db = getDb();

  if (type === 'group') {
    const { name, sort_order } = body;
    const maxId = db.prepare('SELECT MAX(id) as maxId FROM competency_groups').get() as { maxId: number | null };
    const newId = (maxId?.maxId || 0) + 1;
    db.prepare('INSERT INTO competency_groups (id, name, sort_order) VALUES (?, ?, ?)').run(newId, name, sort_order || 0);
    const group = db.prepare('SELECT * FROM competency_groups WHERE id = ?').get(newId);
    return Response.json(group, { status: 201 });
  }

  if (type === 'competency') {
    const { competency_group_id, name, definition, sort_order } = body;
    const maxId = db.prepare('SELECT MAX(id) as maxId FROM competencies').get() as { maxId: number | null };
    const newId = (maxId?.maxId || 0) + 1;
    db.prepare('INSERT INTO competencies (id, competency_group_id, name, definition, sort_order) VALUES (?, ?, ?, ?, ?)').run(
      newId, competency_group_id, name, definition || null, sort_order || 0
    );
    const comp = db.prepare('SELECT * FROM competencies WHERE id = ?').get(newId);
    return Response.json(comp, { status: 201 });
  }

  if (type === 'indicator') {
    const { competency_id, level, content, sort_order } = body;
    const result = db.prepare('INSERT INTO behaviour_indicators (competency_id, level, content, sort_order) VALUES (?, ?, ?, ?)').run(
      competency_id, level, content, sort_order || 0
    );
    const indicator = db.prepare('SELECT * FROM behaviour_indicators WHERE id = ?').get(result.lastInsertRowid);
    return Response.json(indicator, { status: 201 });
  }

  if (type === 'signal') {
    const { competency_id, level, content, sort_order } = body;
    const result = db.prepare('INSERT INTO competency_signals (competency_id, level, content, sort_order) VALUES (?, ?, ?, ?)').run(
      competency_id, level, content, sort_order || 0
    );
    const signal = db.prepare('SELECT * FROM competency_signals WHERE id = ?').get(result.lastInsertRowid);
    return Response.json(signal, { status: 201 });
  }

  return Response.json({ error: 'Invalid type. Use: group, competency, indicator, or signal' }, { status: 400 });
}
