/**
 * External API client for calling generate-questions and grade-answer endpoints.
 * All calls go through Next.js API routes (server-side) to avoid CORS issues.
 */

const API_BASE_URL = process.env.API_BASE_URL || 'http://botftel-api-stag.fpt.net/bot-gateway-api/ip-project/v1';

interface GenerateQuestionsRequest {
  competency_name: string;
  competency_definition: string;
  segmentation: number;
  level: number;
  number_of_questions: number;
  behaviour_indicators: {
    level_1: string[];
    level_2: string[];
    level_3: string[];
  };
}

interface GenerateQuestionsResponse {
  questions: string[];
  note?: string;
}

interface GradeAnswerRequest {
  competency_name: string;
  competency_definition: string;
  level: number;
  question: string;
  answer: string;
  signals: {
    level_1: string[];
    level_2: string[];
    level_3: string[];
  };
}

interface GradeAnswerResponse {
  level: string;
  score: string;
  signals_summary: Record<string, unknown>;
  standard_breakdown: string;
  feedback: string;
}

export async function generateQuestions(
  payload: GenerateQuestionsRequest,
  apiToken: string
): Promise<GenerateQuestionsResponse> {
  const response = await fetch(`${API_BASE_URL}/generate-questions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiToken}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API Error ${response.status}: ${errorText}`);
  }

  return response.json();
}

export async function gradeAnswer(
  payload: GradeAnswerRequest,
  apiToken: string
): Promise<GradeAnswerResponse> {
  const response = await fetch(`${API_BASE_URL}/grade-answer`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiToken}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API Error ${response.status}: ${errorText}`);
  }

  return response.json();
}

export type { GenerateQuestionsRequest, GenerateQuestionsResponse, GradeAnswerRequest, GradeAnswerResponse };
