import getDb from '@/lib/db';
import { parseSheet } from '@/lib/sheet-parser';
import { type NextRequest } from 'next/server';

interface ItemRow {
  id: number;
  generated_questions: string | null;
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get('file') as File | null;
  const questionSetId = formData.get('question_set_id') as string;

  if (!file || !questionSetId) {
    return Response.json({ error: 'file and question_set_id are required' }, { status: 400 });
  }

  const db = getDb();

  // Get question set info
  const questionSet = db.prepare('SELECT * FROM question_sets WHERE id = ?').get(questionSetId);
  if (!questionSet) {
    return Response.json({ error: 'Question set not found' }, { status: 404 });
  }

  // Get generated questions for mapping
  const items = db.prepare(
    'SELECT id, generated_questions FROM question_set_items WHERE question_set_id = ?'
  ).all(questionSetId) as ItemRow[];

  const generatedQuestions = items
    .filter(item => item.generated_questions)
    .map(item => ({
      itemId: item.id,
      questions: JSON.parse(item.generated_questions!) as string[],
    }));

  // Parse CSV
  const csvContent = await file.text();
  const parseResult = parseSheet(csvContent, generatedQuestions);

  if (parseResult.errors.length > 0 && parseResult.candidates.length === 0) {
    // Log import failure
    db.prepare(
      'INSERT INTO import_logs (filename, row_count, status, errors) VALUES (?, ?, ?, ?)'
    ).run(file.name, 0, 'failed', JSON.stringify(parseResult.errors));

    return Response.json({ error: 'Failed to parse CSV', details: parseResult.errors }, { status: 400 });
  }

  // Save candidates and answers
  const targetId = (questionSet as { target_id: number }).target_id;
  const importData = db.transaction(() => {
    const candidateIds: number[] = [];

    for (const candidate of parseResult.candidates) {
      // Insert candidate
      const candidateResult = db.prepare(
        'INSERT INTO candidates (email, branch, period, target_id) VALUES (?, ?, ?, ?)'
      ).run(candidate.email, candidate.branch, candidate.period, targetId);

      const candidateId = candidateResult.lastInsertRowid as number;
      candidateIds.push(candidateId);

      // Insert answers (only for mapped columns)
      for (let i = 0; i < candidate.answers.length; i++) {
        const mapping = parseResult.columnMappings[i];
        if (mapping && mapping.questionSetItemId) {
          db.prepare(`
            INSERT INTO candidate_answers (candidate_id, question_set_item_id, question_text, answer_text, question_index)
            VALUES (?, ?, ?, ?, ?)
          `).run(
            candidateId,
            mapping.questionSetItemId,
            candidate.answers[i].questionText,
            candidate.answers[i].answerText,
            mapping.questionIndex
          );
        }
      }
    }

    return candidateIds;
  });

  const candidateIds = importData();

  // Log import success
  db.prepare(
    'INSERT INTO import_logs (filename, row_count, status, errors) VALUES (?, ?, ?, ?)'
  ).run(
    file.name,
    parseResult.candidates.length,
    parseResult.errors.length > 0 ? 'partial' : 'success',
    parseResult.errors.length > 0 ? JSON.stringify(parseResult.errors) : null
  );

  return Response.json({
    success: true,
    candidateCount: candidateIds.length,
    candidateIds,
    columnMappings: parseResult.columnMappings,
    unmappedColumns: parseResult.unmappedColumns,
    errors: parseResult.errors,
  });
}
