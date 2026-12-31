// Lớp 1: host xét luật allow / ask / deny TRƯỚC khi gửi lệnh tới server.
import { readFileSync } from 'node:fs';

const policy = JSON.parse(readFileSync(new URL('policy.json', import.meta.url), 'utf8'));

/** deny thắng ask, ask thắng allow, không có trong luật nào thì chặn. */
export const decide = (tool) => ['deny', 'ask', 'allow'].find((luat) => policy[luat].includes(tool)) ?? 'deny';

const chan = (code, message) => ({
  is_error: true,
  error: { code, message, next_step: 'Không thử lại. Báo người dùng.', retryable: false },
});

/** Bọc hàm gọi tool. hoiNguoi(name, input) trả true khi người dùng đồng ý. */
export function withPolicy(callTool, hoiNguoi) {
  return async (name, input) => {
    const luat = decide(name);
    if (luat === 'deny') return chan('DENIED_BY_HOST', `Host không cho phép gọi ${name}.`);
    if (luat === 'ask' && !(await hoiNguoi(name, input))) return chan('REJECTED_BY_USER', `Người dùng không đồng ý gọi ${name}.`);
    return callTool(name, input);
  };
}
