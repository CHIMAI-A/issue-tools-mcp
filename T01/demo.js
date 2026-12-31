// Mô phỏng agent gọi tool. "Model" ở đây là KỊCH BẢN viết sẵn, chưa gọi API thật.
// Phần thật là: kiểm tra input, chạy tool, tạo tool_result.
import { createStore } from '../src/issues.js';
import { buildRequest, runToolCalls } from '../src/host.js';
import { forClaude, runTool, toolsFor } from '../src/tools.js';

const scopes = ['issues:read'];
const store = createStore();
const tools = forClaude(toolsFor(scopes));
const callTool = async (name, input) => runTool(store, scopes, name, input);

// Mỗi lượt là danh sách tool mà model giả lập muốn gọi.
const kichBan = [
  ['1. Gọi đúng', 'SHOP-101 của demo/shop đang thế nào?',
    [[['get_issue_status', { issue_id: 'SHOP-101', repository: 'demo/shop' }]]]],
  ['2. Thiếu repository, đọc lỗi rồi gọi lại đúng', 'BLOG-7 trong demo/blog đang mở hay đóng?',
    [[['get_issue_status', { issue_id: 'BLOG-7' }]], [['get_issue_status', { issue_id: 'BLOG-7', repository: 'demo/blog' }]]]],
  ['3. Issue không tồn tại', 'SHOP-999 của demo/shop xong chưa?',
    [[['get_issue_status', { issue_id: 'SHOP-999', repository: 'demo/shop' }]]]],
  ['4. Gọi song song, một đúng một lỗi tạm thời', 'So sánh SHOP-102 của demo/shop với OPS-1 của demo/offline',
    [[['get_issue_status', { issue_id: 'SHOP-102', repository: 'demo/shop' }], ['get_issue_status', { issue_id: 'OPS-1', repository: 'demo/offline' }]]]],
];

let so = 0;
for (const [ten, cauHoi, cacLuot] of kichBan) {
  console.log(`\n=== ${ten} ===\nNgười dùng: ${cauHoi}`);
  const messages = [{ role: 'user', content: cauHoi }];
  for (const luot of cacLuot) {
    const assistant = {
      role: 'assistant',
      content: luot.map(([name, input]) => ({ type: 'tool_use', id: `toolu_${++so}`, name, input })),
    };
    const ketQua = await runToolCalls(assistant, callTool);
    messages.push(assistant, ketQua);
    for (const b of assistant.content) console.log(`Model (kịch bản) -> tool_use ${b.id} ${b.name} ${JSON.stringify(b.input)}`);
    for (const b of ketQua.content) console.log(`Host -> tool_result ${b.tool_use_id} is_error=${b.is_error}\n  ${b.content}`);
  }
  if (so === 1) {
    const { tools: t, messages: m, ...rest } = buildRequest(tools, messages);
    console.log(`Yêu cầu sẽ gửi tiếp cho Claude (chưa gửi thật): ${JSON.stringify({ ...rest, tools: t.map((x) => x.name), so_tin_nhan: m.length })}`);
  }
}
