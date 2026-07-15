import getDb from '@/lib/db';
import { type NextRequest } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { question_set_id, items } = body;

    if (!question_set_id || !items || !Array.isArray(items)) {
      return Response.json(
        { error: 'question_set_id and items array are required' },
        { status: 400 }
      );
    }

    const db = getDb();

    // Verify question set exists
    const questionSet = db.prepare('SELECT * FROM question_sets WHERE id = ?').get(question_set_id);
    if (!questionSet) {
      return Response.json({ error: 'Question set not found' }, { status: 404 });
    }

    const updateSignals = db.transaction(() => {
      const updateStmt = db.prepare(
        'UPDATE question_set_items SET signal_override = ? WHERE id = ? AND question_set_id = ?'
      );

      let updated = 0;
      for (const item of items) {
        if (!item.item_id) continue;

        const signalValue = item.signals && item.signals.length > 0
          ? JSON.stringify(item.signals)
          : null;

        const result = updateStmt.run(signalValue, item.item_id, question_set_id);
        if (result.changes > 0) updated++;
      }

      return updated;
    });

    const updatedCount = updateSignals();

    return Response.json({
      success: true,
      message: `Đã cập nhật signal cho ${updatedCount}/${items.length} items`,
      updated: updatedCount,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return Response.json({ error: `Lỗi save signals: ${msg}` }, { status: 500 });
  }
}
