/**
 * Google Sheet CSV parser and column mapper.
 * 
 * Sheet structure:
 * - Col A: Timestamp
 * - Col B: Email 
 * - Col C: Branch
 * - Col D: Period (kỳ đánh giá)
 * - Col E+: Answers (column header = question text)
 */

import Papa from 'papaparse';

export interface ParsedCandidate {
  email: string;
  branch: string;
  period: string;
  answers: { questionText: string; answerText: string }[];
}

export interface ColumnMapping {
  columnIndex: number;
  columnHeader: string;
  questionSetItemId: number | null;
  questionIndex: number;
  confidence: number; // 0-1, how confident the auto-match is
}

export interface ParseResult {
  candidates: ParsedCandidate[];
  columnMappings: ColumnMapping[];
  unmappedColumns: string[];
  errors: string[];
}

/**
 * Parse CSV content from Google Sheet export
 */
export function parseCSV(csvContent: string): Papa.ParseResult<string[]> {
  return Papa.parse<string[]>(csvContent, {
    header: false,
    skipEmptyLines: true,
  });
}

/**
 * Calculate similarity between two strings using Levenshtein distance
 */
function similarity(s1: string, s2: string): number {
  const a = s1.toLowerCase().trim();
  const b = s2.toLowerCase().trim();
  
  if (a === b) return 1;
  if (a.length === 0 || b.length === 0) return 0;
  
  const matrix: number[][] = [];
  
  for (let i = 0; i <= a.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= b.length; j++) {
    matrix[0][j] = j;
  }
  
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

/**
 * Auto-map CSV columns to question_set_items based on generated_questions
 */
export function autoMapColumns(
  headers: string[],
  generatedQuestions: { itemId: number; questions: string[] }[]
): ColumnMapping[] {
  const METADATA_COLS = 4; // A-D are metadata
  const mappings: ColumnMapping[] = [];
  
  for (let colIdx = METADATA_COLS; colIdx < headers.length; colIdx++) {
    const header = headers[colIdx];
    let bestMatch: ColumnMapping = {
      columnIndex: colIdx,
      columnHeader: header,
      questionSetItemId: null,
      questionIndex: 0,
      confidence: 0,
    };
    
    for (const item of generatedQuestions) {
      for (let qIdx = 0; qIdx < item.questions.length; qIdx++) {
        const sim = similarity(header, item.questions[qIdx]);
        if (sim > bestMatch.confidence) {
          bestMatch = {
            columnIndex: colIdx,
            columnHeader: header,
            questionSetItemId: item.itemId,
            questionIndex: qIdx,
            confidence: sim,
          };
        }
      }
    }
    
    // Only auto-map if confidence > 0.7
    if (bestMatch.confidence < 0.7) {
      bestMatch.questionSetItemId = null;
    }
    
    mappings.push(bestMatch);
  }
  
  return mappings;
}

/**
 * Full parsing pipeline: CSV → candidates with answers
 */
export function parseSheet(
  csvContent: string,
  generatedQuestions: { itemId: number; questions: string[] }[]
): ParseResult {
  const parsed = parseCSV(csvContent);
  const errors: string[] = [];
  
  if (parsed.errors.length > 0) {
    errors.push(...parsed.errors.map(e => `Row ${e.row}: ${e.message}`));
  }
  
  if (parsed.data.length < 2) {
    return { candidates: [], columnMappings: [], unmappedColumns: [], errors: ['File has no data rows'] };
  }
  
  const headers = parsed.data[0];
  const dataRows = parsed.data.slice(1);
  
  // Auto-map columns
  const columnMappings = autoMapColumns(headers, generatedQuestions);
  const unmappedColumns = columnMappings
    .filter(m => m.questionSetItemId === null)
    .map(m => m.columnHeader);
  
  // Parse candidates
  const candidates: ParsedCandidate[] = [];
  for (const row of dataRows) {
    if (!row[1]) continue; // skip rows without email
    
    const candidate: ParsedCandidate = {
      email: row[1]?.trim() || '',
      branch: row[2]?.trim() || '',
      period: row[3]?.trim() || '',
      answers: [],
    };
    
    for (const mapping of columnMappings) {
      candidate.answers.push({
        questionText: mapping.columnHeader,
        answerText: row[mapping.columnIndex]?.trim() || '',
      });
    }
    
    candidates.push(candidate);
  }
  
  return { candidates, columnMappings, unmappedColumns, errors };
}
