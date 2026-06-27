import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
});

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o';

export interface StreamOptions {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  temperature?: number;
  maxTokens?: number;
}

export async function* streamChat(options: StreamOptions): AsyncGenerator<string> {
  const stream = await openai.chat.completions.create({
    model: MODEL,
    messages: options.messages,
    temperature: options.temperature ?? 0.8,
    max_tokens: options.maxTokens ?? 1024,
    stream: true,
  });

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content;
    if (delta) yield delta;
  }
}

export async function chatComplete(options: StreamOptions): Promise<string> {
  const response = await openai.chat.completions.create({
    model: MODEL,
    messages: options.messages,
    temperature: options.temperature ?? 0.8,
    max_tokens: options.maxTokens ?? 1024,
  });
  return response.choices[0]?.message?.content ?? '';
}

// ===== Tool calling =====

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>; // JSON Schema
  };
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string; // role='tool' 时必填
}

export interface ToolCallHandler {
  (name: string, argsJson: string): Promise<string>;
}

/**
 * 带 tool calling 的非流式 chat。
 *
 * 行为：
 * - 第一次调用：把 tools 给 LLM，让它决定是否调 tool
 * - 若有 tool_calls：依次执行 handler，把结果作为 role='tool' 消息加回 messages，再调一次
 * - 最多循环 3 轮（防止 LLM 反复调 tool）
 * - 返回最终 assistant 文本（不含 tool_calls）
 *
 * LLM 选择后会把 tool 结果写入最终回复（如 `<sticker id="xxx"/>` 标签），调用方自行解析。
 */
export async function chatCompleteWithTools(
  messages: ChatMessage[],
  tools: ToolDefinition[],
  toolHandler: ToolCallHandler,
  options?: { temperature?: number; maxTokens?: number }
): Promise<string> {
  const chatMessages = [...messages];
  const maxRounds = 3;

  for (let round = 0; round < maxRounds; round++) {
    const response = await openai.chat.completions.create({
      model: MODEL,
      // OpenAI SDK 接受的 messages 类型与 ChatMessage 兼容
      messages: chatMessages as OpenAI.Chat.Completions.ChatCompletionMessageParam[],
      tools: tools as OpenAI.Chat.Completions.ChatCompletionTool[],
      tool_choice: 'auto',
      temperature: options?.temperature ?? 0.8,
      max_tokens: options?.maxTokens ?? 1024,
    });

    const msg = response.choices[0]?.message;
    if (!msg) return '';

    // 没有 tool_calls — 最终回复
    if (!msg.tool_calls || msg.tool_calls.length === 0) {
      return msg.content ?? '';
    }

    // SDK 类型把 tool_call 拆成 function / custom 两类联合；
    // 我们只用 function 类型 — 先 narrow 出来，避免 TS 报 .function 不存在
    type FunctionToolCall = OpenAI.Chat.Completions.ChatCompletionMessageFunctionToolCall;
    const functionCalls = msg.tool_calls.filter(
      (tc): tc is FunctionToolCall => tc.type === 'function',
    );
    if (functionCalls.length === 0) {
      return msg.content ?? '';
    }

    // 把 assistant 消息（含 tool_calls）加回历史
    chatMessages.push({
      role: 'assistant',
      content: msg.content,
      tool_calls: functionCalls.map(tc => ({
        id: tc.id,
        type: 'function',
        function: { name: tc.function.name, arguments: tc.function.arguments },
      })),
    });

    // 逐个执行 tool 并把结果作为 role='tool' 加回
    for (const tc of functionCalls) {
      const result = await toolHandler(tc.function.name, tc.function.arguments);
      chatMessages.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: result,
      });
    }
    // 继续下一轮让 LLM 输出最终回复
  }

  // 达到上限 — 最后一次无 tool 调用，强制让 LLM 给结论
  const finalResponse = await openai.chat.completions.create({
    model: MODEL,
    messages: chatMessages as OpenAI.Chat.Completions.ChatCompletionMessageParam[],
    temperature: options?.temperature ?? 0.8,
    max_tokens: options?.maxTokens ?? 1024,
  });
  return finalResponse.choices[0]?.message?.content ?? '';
}
