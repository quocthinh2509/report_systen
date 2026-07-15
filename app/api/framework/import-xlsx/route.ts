import getDb from '@/lib/db';
import { type NextRequest } from 'next/server';
import * as XLSX from 'xlsx';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return Response.json({ error: 'Không tìm thấy file upload' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

    if (rows.length < 2) {
      return Response.json({ error: 'File Excel không có dữ liệu' }, { status: 400 });
    }

    const headers = (rows[0] || []).map(h => String(h || '').trim().toLowerCase());
    
    const getColIdx = (names: string[], defaultIdx: number) => {
      const idx = headers.findIndex(h => names.some(name => h.includes(name)));
      return idx !== -1 ? idx : defaultIdx;
    };

    const idxGroup = getColIdx(['nhóm năng lực', 'nhom nang luc', 'nhóm', 'nhom'], 0);
    const idxCompName = getColIdx(['tên năng lực', 'ten nang luc', 'tên', 'ten'], 1);
    const idxDefinition = getColIdx(['định nghĩa', 'dinh nghia', 'mô tả', 'mo ta'], 3);
    const idxLevel = getColIdx(['level', 'cấp độ', 'cap do', 'cấp', 'cap'], 4);
    const idxIndicator = getColIdx(['biểu hiện', 'bieu hien', 'hành vi', 'hanh vi'], 5);
    const idxSignal = getColIdx(['signal', 'tín hiệu', 'tin hieu'], -1);

    const dataRows = rows.slice(1);
    const db = getDb();

    const importFramework = db.transaction((dataRows: any[][]) => {
      let groupCount = 0;
      let compCount = 0;
      let indicatorCount = 0;
      let signalCount = 0;

      for (const row of dataRows) {
        if (!row || row.length === 0) continue;

        const groupName = String(row[idxGroup] || '').trim();
        const compName = String(row[idxCompName] || '').trim();
        const definition = String(row[idxDefinition] || '').trim();
        const levelVal = parseInt(String(row[idxLevel] || '1'), 10) || 1;
        const indicatorContent = String(row[idxIndicator] || '').trim();
        const signalContent = idxSignal >= 0 ? String(row[idxSignal] || '').trim() : '';

        if (!groupName || !compName) continue;

        // 1. Group
        let group = db.prepare('SELECT * FROM competency_groups WHERE name = ?').get(groupName) as { id: number } | undefined;
        if (!group) {
          const maxId = db.prepare('SELECT MAX(id) as maxId FROM competency_groups').get() as { maxId: number | null };
          const newId = (maxId?.maxId || 0) + 1;
          db.prepare('INSERT INTO competency_groups (id, name, sort_order) VALUES (?, ?, ?)').run(newId, groupName, newId);
          group = { id: newId };
          groupCount++;
        }

        // 2. Competency
        let competency = db.prepare('SELECT * FROM competencies WHERE competency_group_id = ? AND name = ?').get(group.id, compName) as { id: number; definition?: string } | undefined;
        if (!competency) {
          const maxId = db.prepare('SELECT MAX(id) as maxId FROM competencies').get() as { maxId: number | null };
          const newId = (maxId?.maxId || 0) + 1;
          db.prepare('INSERT INTO competencies (id, competency_group_id, name, definition, sort_order) VALUES (?, ?, ?, ?, ?)').run(
            newId, group.id, compName, definition || null, newId
          );
          competency = { id: newId };
          compCount++;
        } else if (definition && !competency.definition) {
          db.prepare('UPDATE competencies SET definition = ? WHERE id = ?').run(definition, competency.id);
        }

        // 3. Behavior Indicator
        if (indicatorContent) {
          const existing = db.prepare('SELECT * FROM behaviour_indicators WHERE competency_id = ? AND level = ? AND content = ?').get(
            competency.id, levelVal, indicatorContent
          );
          if (!existing) {
            const maxSort = db.prepare('SELECT MAX(sort_order) as maxSort FROM behaviour_indicators WHERE competency_id = ? AND level = ?').get(competency.id, levelVal) as { maxSort: number | null };
            const nextSort = (maxSort?.maxSort || 0) + 1;
            db.prepare('INSERT INTO behaviour_indicators (competency_id, level, content, sort_order) VALUES (?, ?, ?, ?)').run(
              competency.id, levelVal, indicatorContent, nextSort
            );
            indicatorCount++;
          }
        }

        // 4. Signal
        if (signalContent) {
          const existing = db.prepare('SELECT * FROM competency_signals WHERE competency_id = ? AND level = ? AND content = ?').get(
            competency.id, levelVal, signalContent
          );
          if (!existing) {
            const maxSort = db.prepare('SELECT MAX(sort_order) as maxSort FROM competency_signals WHERE competency_id = ? AND level = ?').get(competency.id, levelVal) as { maxSort: number | null };
            const nextSort = (maxSort?.maxSort || 0) + 1;
            db.prepare('INSERT INTO competency_signals (competency_id, level, content, sort_order) VALUES (?, ?, ?, ?)').run(
              competency.id, levelVal, signalContent, nextSort
            );
            signalCount++;
          }
        }
      }

      return { groupCount, compCount, indicatorCount, signalCount };
    });

    const result = importFramework(dataRows);

    return Response.json({
      success: true,
      message: `Đã import thành công: ${result.groupCount} nhóm, ${result.compCount} năng lực, ${result.indicatorCount} biểu hiện hành vi, ${result.signalCount} signal.`,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return Response.json({ error: `Lỗi import: ${msg}` }, { status: 500 });
  }
}
