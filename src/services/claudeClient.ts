import type { Message, ClaudeResponse, ActiveUI } from '../types';
import { allSkills } from './skills';
import { buildSystemPrompt } from '../utils/systemPrompt';

const API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY;
const API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-sonnet-4-20250514';

export const callClaudeAPI = async (
  messages: Message[],
  activeUI: ActiveUI | null
): Promise<ClaudeResponse> => {
  if (!API_KEY) {
    throw new Error('API Key가 설정되지 않았습니다. .env 파일을 확인해주세요.');
  }

  const requestBody = {
    model: MODEL,
    max_tokens: 4096,
    system: buildSystemPrompt(activeUI),
    messages: messages,
    tools: allSkills,
    tool_choice: { type: "auto" }  // Claude가 자율적으로 판단
  };

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(30000)  // 30초 타임아웃
    });

    if (!response.ok) {
      // HTTP 에러 처리
      if (response.status === 429) {
        throw new Error('요청이 너무 많습니다. 잠시 후 다시 시도해주세요.');
      } else if (response.status >= 500) {
        throw new Error('서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
      } else if (response.status === 401) {
        throw new Error('API Key가 올바르지 않습니다.');
      } else {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`요청 실패: ${response.status} - ${JSON.stringify(errorData)}`);
      }
    }

    const data = await response.json();

    // API 응답 검증
    if (!data.content || !Array.isArray(data.content)) {
      throw new Error('잘못된 응답 형식입니다.');
    }

    return data as ClaudeResponse;

  } catch (error) {
    if (error instanceof Error) {
      if (error.name === 'TimeoutError' || error.name === 'AbortError') {
        throw new Error('요청 시간이 초과되었습니다. 다시 시도해주세요.');
      }
      throw error;
    }
    throw new Error('알 수 없는 오류가 발생했습니다.');
  }
};
