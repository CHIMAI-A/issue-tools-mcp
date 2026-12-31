// Chạy MCP server qua stdio. Host (client) tự mở tiến trình này.
// Mặc định chỉ có quyền đọc. Muốn thêm quyền thì người cài đặt sửa ISSUE_SCOPES, model không sửa được.
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createStore } from '../src/issues.js';
import { createServer } from '../src/server.js';

const store = createStore();
const scopes = (process.env.ISSUE_SCOPES ?? 'issues:read').split(',');
// stdout dành riêng cho JSON-RPC, nên mọi log đi qua stderr.
const audit = (dong) => console.error(`[server] ${JSON.stringify(dong)}`);

serveStdio(() => createServer({ store, scopes, caller: 'local', audit }));
console.error(`[server] sẵn sàng, quyền: ${scopes}`);
