import getDb from '@/lib/db';
import { type NextRequest } from 'next/server';
import * as XLSX from 'xlsx';

interface ItemRow {
  id: number;
  competency_id: number;
  level: number;
  generated_questions: string | null;
}

/**
 * Strip "Câu N:" prefix from column header to get the actual question text.
 * Examples:
 *   "Câu 1: Bạn đã làm gì..." → "Bạn đã làm gì..."
 *   "Câu 2: Mô tả cách..." → "Mô tả cách..."
 *   "Câu 10 : Giải thích..." → "Giải thích..."
 */
function stripQuestionPrefix(header: string): string {
  // Match: "Câu" + optional spaces + digits (with optional commas) + optional spaces + ":"
  return header.replace(/^Câu\s*[\d,\s]+\s*:\s*/i, '').trim();
}

/**
 * Calculate similarity between two strings (Levenshtein-based)
 */
function similarity(s1: string, s2: string): number {
  const a = s1.toLowerCase().trim();
  const b = s2.toLowerCase().trim();

  if (a === b) return 1;
  if (a.length === 0 || b.length === 0) return 0;

  // If one contains the other, high similarity
  if (a.includes(b) || b.includes(a)) {
    return 0.9;
  }

  const matrix: number[][] = [];
  for (let i = 0; i <= a.length; i++) matrix[i] = [i];
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }

  const maxLen = Math.max(a.length, b.length);
  return 1 - matrix[a.length][b.length] / maxLen;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const questionSetId = formData.get('question_set_id') as string;

    if (!file || !questionSetId) {
      return Response.json(
        { error: 'file and question_set_id are required' },
        { status: 400 }
      );
    }

    const db = getDb();

    // Verify question set
    const questionSet = db.prepare('SELECT * FROM question_sets WHERE id = ?').get(questionSetId);
    if (!questionSet) {
      return Response.json({ error: 'Question set not found' }, { status: 404 });
    }

    // Get question set items with generated questions
    const items = db.prepare(
      'SELECT id, competency_id, level, generated_questions FROM question_set_items WHERE question_set_id = ?'
    ).all(questionSetId) as ItemRow[];

    const generatedQuestions = items
      .filter(item => item.generated_questions)
      .map(item => ({
        itemId: item.id,
        questions: JSON.parse(item.generated_questions!) as string[],
      }));

    // Parse XLSX
    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

    if (rows.length < 2) {
      return Response.json({ error: 'File không có dữ liệu' }, { status: 400 });
    }

    const headers = (rows[0] || []).map(h => String(h || '').trim());

    // Find email column — look for column containing "email"
    const emailColIdx = headers.findIndex(h =>
      h.toLowerCase().includes('email')
    );

    if (emailColIdx === -1) {
      return Response.json(
        { error: 'Không tìm thấy cột Email trong file' },
        { status: 400 }
      );
    }

    // Map question columns (all columns except the email column)
    interface ColumnMapping {
      colIdx: number;
      originalHeader: string;
      strippedQuestion: string;
      matchedItemId: number | null;
      matchedQuestionIndex: number;
      confidence: number;
    }

    const columnMappings: ColumnMapping[] = [];
    const unmappedColumns: string[] = [];

    for (let colIdx = 0; colIdx < headers.length; colIdx++) {
      if (colIdx === emailColIdx) continue;

      const header = headers[colIdx];
      if (!header) continue;

      const strippedQuestion = stripQuestionPrefix(header);
      if (!strippedQuestion) continue;

      let bestMatch: ColumnMapping = {
        colIdx,
        originalHeader: header,
        strippedQuestion,
        matchedItemId: null,
        matchedQuestionIndex: 0,
        confidence: 0,
      };

      for (const item of generatedQuestions) {
        for (let qIdx = 0; qIdx < item.questions.length; qIdx++) {
          const sim = similarity(strippedQuestion, item.questions[qIdx]);
          if (sim > bestMatch.confidence) {
            bestMatch = {
              ...bestMatch,
              matchedItemId: item.itemId,
              matchedQuestionIndex: qIdx,
              confidence: sim,
            };
          }
        }
      }

      // Only auto-map if confidence > 0.6
      if (bestMatch.confidence < 0.6) {
        bestMatch.matchedItemId = null;
        unmappedColumns.push(header);
      }

      columnMappings.push(bestMatch);
    }

    // Parse candidates from data rows
    const dataRows = rows.slice(1);
    const targetId = (questionSet as { target_id: number }).target_id;

    const importData = db.transaction(() => {
      const candidateIds: number[] = [];
      const errors: string[] = [];

      for (let rowIdx = 0; rowIdx < dataRows.length; rowIdx++) {
        const row = dataRows[rowIdx];
        const email = String(row[emailColIdx] || '').trim();

        if (!email) continue;

        // Insert candidate
        const candidateResult = db.prepare(
          'INSERT INTO candidates (email, branch, period, target_id) VALUES (?, ?, ?, ?)'
        ).run(email, '', '', targetId);

        const candidateId = candidateResult.lastInsertRowid as number;
        candidateIds.push(candidateId);

        // Insert answers for mapped columns
        for (const mapping of columnMappings) {
          if (!mapping.matchedItemId) continue;

          const answerText = String(row[mapping.colIdx] || '').trim();
          if (!answerText) continue;

          db.prepare(`
            INSERT INTO candidate_answers 
            (candidate_id, question_set_item_id, question_text, answer_text, question_index)
            VALUES (?, ?, ?, ?, ?)
          `).run(
            candidateId,
            mapping.matchedItemId,
            mapping.strippedQuestion,
            answerText,
            mapping.matchedQuestionIndex
          );
        }
      }

      return { candidateIds, errors };
    });

    const result = importData();

    // Log import
    db.prepare(
      'INSERT INTO import_logs (filename, row_count, status, errors) VALUES (?, ?, ?, ?)'
    ).run(
      file.name,
      result.candidateIds.length,
      unmappedColumns.length > 0 ? 'partial' : 'success',
      unmappedColumns.length > 0 ? JSON.stringify(unmappedColumns) : null
    );

    return Response.json({
      success: true,
      candidateCount: result.candidateIds.length,
      candidateIds: result.candidateIds,
      mappedColumns: columnMappings.filter(m => m.matchedItemId !== null).length,
      totalQuestionColumns: columnMappings.length,
      unmappedColumns,
      errors: result.errors,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return Response.json({ error: `Lỗi import: ${msg}` }, { status: 500 });
  }
}
