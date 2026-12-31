// Host: nhận tin nhắn của model, chạy các tool_use rồi gửi trả tool_result.

/** Nội dung sẽ gửi tới Claude. tool_choice là auto vì Opus 5.6 không nhận kiểu ép gọi tool. */
export function buildRequest(tools, messages) {
  return { model: 'claude-opus-5-6', max_tokens: 1024, tools, tool_choice: { type: 'auto' }, messages };
}

/**
 * Chạy mọi tool_use trong một tin nhắn. Kết quả nằm chung trong MỘT tin nhắn user,
 * mỗi tool_result mang đúng id của tool_use, lỗi thì có is_error: true.
 */
export async function runToolCalls(assistantMessage, callTool) {
  const calls = assistantMessage.content.filter((b) => b.type === 'tool_use');
  const content = await Promise.all(
    calls.map(async ({ id, name, input }) => {
      const result = await callTool(name, input);
      return { type: 'tool_result', tool_use_id: id, is_error: result.is_error, content: JSON.stringify(result) };
    }),
  );
  return { role: 'user', content };
}
