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
    const sheetName = workbook.SheetNames[0] || 'Target từ Excel';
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
    const idxSegmentation = getColIdx(['phân tầng', 'phan tang', 'phân tầng', 'phan tang'], 2);
    const idxDefinition = getColIdx(['định nghĩa', 'dinh nghia', 'mô tả', 'mo ta'], 3);
    const idxLevel = getColIdx(['level', 'cấp độ', 'cap do', 'cấp', 'cap'], 4);
    const idxIndicator = getColIdx(['biểu hiện', 'bieu hien', 'hành vi', 'hanh vi'], 5);
    const idxQCount = getColIdx(['số lượng', 'so luong', 'số câu', 'so cau', 'câu hỏi', 'cau hoi'], 6);

    const dataRows = rows.slice(1);
    const db = getDb();

    // Perform database import and retrieve config items
    const importAndConfig = db.transaction((dataRows: any[][]) => {
      const finalTargetName = sheetName.toLowerCase().startsWith('sheet') ? 'Target từ Excel' : sheetName;
      let target = db.prepare('SELECT * FROM targets WHERE name = ?').get(finalTargetName) as { id: number; name: string } | undefined;
      if (!target) {
        const result = db.prepare('INSERT INTO targets (name, description) VALUES (?, ?)').run(
          finalTargetName, 
          'Tạo tự động từ import Excel'
        );
        target = { id: Number(result.lastInsertRowid), name: finalTargetName };
      }

      // Map to track configured items: key is "competencyId_level"
      const configuredItemsMap = new Map<string, {
        competency_group_id: number;
        competency_id: number;
        competency_name: string;
        definition: string;
        group_name: string;
        segmentation: number;
        level: number;
        number_of_questions: number;
      }>();

      for (const row of dataRows) {
        if (!row || row.length === 0) continue;

        const groupName = String(row[idxGroup] || '').trim();
        const compName = String(row[idxCompName] || '').trim();
        const segmentation = parseInt(String(row[idxSegmentation] || '1'), 10) || 1;
        const definition = String(row[idxDefinition] || '').trim();
        const levelVal = parseInt(String(row[idxLevel] || '1'), 10) || 1;
        const indicatorContent = String(row[idxIndicator] || '').trim();
        const qCount = parseInt(String(row[idxQCount] || '2'), 10) || 2;

        if (!groupName || !compName) continue;

        // 1. Group
        let group = db.prepare('SELECT * FROM competency_groups WHERE name = ?').get(groupName) as { id: number } | undefined;
        if (!group) {
          const maxId = db.prepare('SELECT MAX(id) as maxId FROM competency_groups').get() as { maxId: number | null };
          const newId = (maxId?.maxId || 0) + 1;
          db.prepare('INSERT INTO competency_groups (id, name, sort_order) VALUES (?, ?, ?)').run(newId, groupName, newId);
          group = { id: newId };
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
        } else if (definition && !competency.definition) {
          db.prepare('UPDATE competencies SET definition = ? WHERE id = ?').run(definition, competency.id);
        }

        // 3. Map target to competency
        db.prepare('INSERT OR IGNORE INTO target_competency_map (target_id, competency_id) VALUES (?, ?)').run(target.id, competency.id);

        // 4. Behavior Indicator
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
          }
        }

        // 5. Track configured item
        const key = `${competency.id}_${levelVal}`;
        if (!configuredItemsMap.has(key)) {
          configuredItemsMap.set(key, {
            competency_group_id: group.id,
            competency_id: competency.id,
            competency_name: compName,
            definition: definition || competency.definition || '',
            group_name: groupName,
            segmentation,
            level: levelVal,
            number_of_questions: qCount,
          });
        }
      }

      const itemsList = Array.from(configuredItemsMap.values());
      const finalizedItems = itemsList.map(item => {
        const indicators = db.prepare(
          'SELECT * FROM behaviour_indicators WHERE competency_id = ? ORDER BY level, sort_order'
        ).all(item.competency_id) as { level: number; content: string }[];

        return {
          ...item,
          behaviour_indicators: {
            level_1: indicators.filter(i => i.level === 1).map(i => i.content),
            level_2: indicators.filter(i => i.level === 2).map(i => i.content),
            level_3: indicators.filter(i => i.level === 3).map(i => i.content),
          }
        };
      });

      return {
        target_id: target.id,
        target_name: target.name,
        items: finalizedItems,
      };
    });

    const result = importAndConfig(dataRows);

    return Response.json({
      success: true,
      ...result,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return Response.json({ error: `Lỗi import: ${msg}` }, { status: 500 });
  }
}
