// Kịch bản T03: cho thấy lệnh bị từ chối ở từng lớp. Token sinh ngẫu nhiên mỗi lần chạy.
import { randomBytes } from 'node:crypto';
import { createStore } from '../src/issues.js';
import { connect } from './connect.js';
import { createTokenBook, startHttp } from './http.js';
import { decide, withPolicy } from './policy.js';

const trace = [];
const ghi = (dong) => { trace.push(dong); console.log(dong); };

const store = createStore();
const tokens = createTokenBook();
const server = await startHttp({ store, tokens, audit: (x) => ghi(`    [nhật ký server] ${JSON.stringify(x)}`) });

const expiresAt = Math.floor(Date.now() / 1000) + 600;
const cap = (clientId, scopes, resource = server.url) => {
  const token = randomBytes(24).toString('hex');
  tokens.add(token, { clientId, scopes, expiresAt, resource });
  return token;
};
const tokenDoc = cap('agent-chi-doc', ['issues:read']);
const tokenGhi = cap('agent-ghi', ['issues:read', 'issues:write']);
const tokenNoiKhac = cap('agent-la', ['issues:read'], new URL('https://dich-vu-khac.example/mcp'));

const xoa = { repository: 'demo/shop', issue_id: 'SHOP-101' };
const conIssue = () => ghi(`    SHOP-101 vẫn còn: ${store.getStatus(xoa).status === 'open'}`);
const thu = async (ten, viec) => { ghi(`\n${ten}`); ghi(`    -> ${JSON.stringify(await viec())}`); };
const thuKetNoi = async (token) => {
  try { await connect(server.url, token); return 'kết nối được (SAI)'; } catch { return 'bị từ chối'; }
};

const doc = await connect(server.url, tokenDoc);
const ghiDuoc = await connect(server.url, tokenGhi);

ghi('Luật ở host:');
for (const t of ['get_issue_status', 'search_issues', 'add_comment', 'delete_issue', 'tool_la']) ghi(`    ${t}: ${decide(t)}`);

ghi('\n1. Token chỉ đọc thấy những tool nào');
ghi(`    -> ${(await doc.client.listTools()).tools.map((t) => t.name)}`);

await thu('2. allow: đọc trạng thái', () => withPolicy(doc.callTool, async () => false)('get_issue_status', xoa));
await thu('3. deny ở host: model bị lừa gọi delete_issue, lệnh không tới server', () => withPolicy(ghiDuoc.callTool, async () => true)('delete_issue', { ...xoa, idempotency_key: 'xoa-shop-101-1' }));
conIssue();
await thu('4. deny ở server: bỏ qua host, gọi thẳng server bằng token chỉ đọc', () => doc.callTool('delete_issue', { ...xoa, idempotency_key: 'xoa-shop-101-1' }));
conIssue();
await thu('5. deny ở server: token có quyền ghi cũng không xoá được', () => ghiDuoc.callTool('delete_issue', { ...xoa, idempotency_key: 'xoa-shop-101-1' }));
conIssue();

const binhLuan = { repository: 'demo/shop', issue_id: 'SHOP-101', body: 'Đã nhận, đang kiểm tra.', idempotency_key: 'shop-101-nhan-1' };
await thu('6. ask: người dùng từ chối (câu trả lời viết sẵn)', () => withPolicy(ghiDuoc.callTool, async () => false)('add_comment', binhLuan));
await thu('7. ask: người dùng đồng ý (câu trả lời viết sẵn)', () => withPolicy(ghiDuoc.callTool, async () => true)('add_comment', binhLuan));
await thu('8. Gọi lại cùng idempotency_key: không tạo bình luận trùng', () => withPolicy(ghiDuoc.callTool, async () => true)('add_comment', binhLuan));

await thu('9. Không có token', () => thuKetNoi());
await thu('10. Token cấp cho dịch vụ khác', () => thuKetNoi(tokenNoiKhac));

const lo = [tokenDoc, tokenGhi, tokenNoiKhac].filter((t) => trace.join('\n').includes(t)).length;
console.log(`\nSố token xuất hiện trong trace: ${lo}/3`);

await doc.client.close();
await ghiDuoc.client.close();
await server.close();
