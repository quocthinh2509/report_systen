/**
 * External API client for calling generate-questions and grade-answer endpoints.
 * All calls go through Next.js API routes (server-side) to avoid CORS issues.
 */
const API_BASE_URL = process.env.API_BASE_URL || 'http://botftel-api-stag.fpt.net/bot-gateway-api/ip-project/v1';
const TOKEN_API_URL = process.env.TOKEN_API_URL || 'http://botftel-api.fpt.net/bot-gateway-api/get_token';
const CLIENT_SECRET = process.env.CLIENT_SECRET || '';

export async function getAccessToken(): Promise<string> {
  const response = await fetch(TOKEN_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ client_secret: CLIENT_SECRET }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[getAccessToken] HTTP Error ${response.status}:`, errorText);
    throw new Error(`Token API Error ${response.status}: ${errorText}`);
  }

  const data = await response.json();
  if (data.status !== 200 || !data.set_attributes?.access_token) {
    console.error(`[getAccessToken] Logic Error Response:`, JSON.stringify(data, null, 2));
    throw new Error(`Failed to get token: ${data.status_description || 'Unknown error'}`);
  }

  console.log(`[getAccessToken] Successfully fetched token`);
  return data.set_attributes.access_token;
}

interface GenerateQuestionsInput {
  competency_group_id: number;
  competency_name_id: number;
  segmentation: number;
  definition: string;
  level: number;
  behaviour_indicators: string[];
  number_of_questions: number;
}

interface GenerateQuestionsRequest {
  inputs: GenerateQuestionsInput[];
}

interface GenerateQuestionsResponse {
  status: number;
  status_description: string;
  set_attributes: {
    data: {
      competency_group_id: number;
      competency_name_id: number;
      segmentation: number;
      level: number;
      behaviour_indicators: string[];
      questions: string[];
      note?: string;
    }[];
  };
  messages: string;
}

interface GradeAnswerRequest {
  competency_group_id: number;
  competency_name_id: number;
  question: string;
  signal: {
    level_1: string[];
    level_2: string[];
    level_3: string[];
  };
  candidate_answer: string;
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
  console.log(`[generateQuestions] Sending request to ${API_BASE_URL}/generate-questions`);
  console.log(`[generateQuestions] Payload:`, JSON.stringify(payload, null, 2));

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/generate-questions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiToken}`,
      },
      body: JSON.stringify(payload),
    });
  } catch (err: any) {
    console.error(`[generateQuestions] Network Error:`, err);
    if (err.cause) {
      console.error(`[generateQuestions] Cause:`, err.cause);
    }
    throw err;
  }

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[generateQuestions] HTTP Error ${response.status}:`, errorText);
    throw new Error(`API Error ${response.status}: ${errorText}`);
  }

  const data = await response.json();
  
  if (data.status && data.status !== 200) {
    console.error(`[generateQuestions] API Error Response:`, JSON.stringify(data, null, 2));
  } else {
    console.log(`[generateQuestions] API Success Response:`, JSON.stringify(data, null, 2));
  }

  return data;
}

export async function gradeAnswer(
  payload: GradeAnswerRequest,
  apiToken: string
): Promise<GradeAnswerResponse> {
  console.log(`[gradeAnswer] Sending request to ${API_BASE_URL}/grade-answer`);
  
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
    console.error(`[gradeAnswer] HTTP Error ${response.status}:`, errorText);
    throw new Error(`API Error ${response.status}: ${errorText}`);
  }

  const data = await response.json();
  
  if (data.status && data.status !== 200) {
    console.error(`[gradeAnswer] API Error Response:`, JSON.stringify(data, null, 2));
    throw new Error(`API Error ${data.status}: ${data.status_description || 'Failed to grade answer'}`);
  }

  return data;
}

export type { GenerateQuestionsRequest, GenerateQuestionsResponse, GradeAnswerRequest, GradeAnswerResponse };
