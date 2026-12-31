import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { createStore } from './src/issues.js';
import { buildRequest, runToolCalls } from './src/host.js';
import { forClaude, forOpenAI, runTool, TOOLS } from './src/tools.js';
import { connect } from './T03/connect.js';
import { createTokenBook, startHttp } from './T03/http.js';
import { decide, withPolicy } from './T03/policy.js';

const DOC = ['issues:read'];
const TAT_CA = ['issues:read', 'issues:write', 'issues:delete'];
const S101 = { repository: 'demo/shop', issue_id: 'SHOP-101' };
const ma = (r) => (r.is_error ? r.error.code : 'OK');

test('T01: mọi schema dùng được với strict mode', () => {
  for (const { name, schema, description } of TOOLS) {
    assert.equal(schema.additionalProperties, false, name);
    assert.deepEqual(schema.required, Object.keys(schema.properties), name);
    assert.doesNotMatch(JSON.stringify(schema), /"(minimum|maximum|minLength|maxLength|oneOf|not)"/, name);
    assert.ok(description.split('. ').length >= 3, `${name}: mô tả quá ngắn`);
  }
  assert.ok(forClaude(TOOLS).every((t) => t.strict && t.input_schema));
  assert.ok(forOpenAI(TOOLS).every((t) => t.strict && t.parameters && t.type === 'function'));
  assert.deepEqual(buildRequest([], []).tool_choice, { type: 'auto' });
});

test('T01: input đúng thì chạy, input sai thì trả lỗi có hướng sửa', () => {
  const s = createStore();
  const ca = [
    [S101, 'OK'],
    [{ issue_id: 'SHOP-101' }, 'INVALID_INPUT'],
    [{ repository: 'demo/shop' }, 'INVALID_INPUT'],
    [{ ...S101, issue_id: 101 }, 'INVALID_INPUT'],
    [{ ...S101, issue_id: 'shop-101' }, 'INVALID_INPUT'],
    [{ ...S101, la: 1 }, 'INVALID_INPUT'],
    [null, 'INVALID_INPUT'],
    [{ ...S101, issue_id: 'SHOP-999' }, 'ISSUE_NOT_FOUND'],
    [{ ...S101, repository: 'demo/khong-co' }, 'REPOSITORY_NOT_FOUND'],
    [{ ...S101, repository: 'demo/offline' }, 'UPSTREAM_TIMEOUT'],
  ];
  for (const [input, mong] of ca) {
    const r = runTool(s, DOC, 'get_issue_status', input);
    assert.equal(ma(r), mong, JSON.stringify(input));
    if (r.is_error) assert.ok(r.error.message && r.error.next_step);
  }
  assert.equal(ma(runTool(s, DOC, 'khong_co', {})), 'UNKNOWN_TOOL');
});

test('T01: các lần gọi song song trả về chung một tin nhắn, đúng id', async () => {
  const s = createStore();
  const msg = await runToolCalls(
    { role: 'assistant', content: [
      { type: 'text', text: 'Để tôi xem.' },
      { type: 'tool_use', id: 'a', name: 'get_issue_status', input: S101 },
      { type: 'tool_use', id: 'b', name: 'get_issue_status', input: {} },
    ] },
    async (n, i) => runTool(s, DOC, n, i),
  );
  assert.equal(msg.role, 'user');
  assert.deepEqual(msg.content.map((c) => [c.tool_use_id, c.is_error]), [['a', false], ['b', true]]);
});

test('Tìm kiếm có phân trang, bình luận không bị tạo trùng', () => {
  const s = createStore();
  const q = { repository: 'demo/shop', query: 'thanh toán', status: 'any', cursor: null };
  const p1 = runTool(s, DOC, 'search_issues', q).data;
  const p2 = runTool(s, DOC, 'search_issues', { ...q, cursor: p1.next_cursor }).data;
  assert.deepEqual([p1.items.length, p2.items.length, p2.next_cursor], [3, 1, null]);

  const c = { ...S101, body: 'x', idempotency_key: 'khoa-so-1' };
  assert.equal(runTool(s, TAT_CA, 'add_comment', c).data.created, true);
  assert.equal(runTool(s, TAT_CA, 'add_comment', c).data.created, false);
  assert.equal(ma(runTool(s, TAT_CA, 'add_comment', { ...c, body: 'y' })), 'IDEMPOTENCY_CONFLICT');
});

test('T03: luật ở host', async () => {
  assert.deepEqual(['get_issue_status', 'add_comment', 'delete_issue', 'tool_la'].map(decide), ['allow', 'ask', 'deny', 'deny']);
  const daGoi = [];
  const goi = async (n) => { daGoi.push(n); return { is_error: false }; };
  assert.equal(ma(await withPolicy(goi, async () => true)('delete_issue', S101)), 'DENIED_BY_HOST');
  assert.equal(ma(await withPolicy(goi, async () => false)('add_comment', S101)), 'REJECTED_BY_USER');
  assert.deepEqual(daGoi, [], 'lệnh bị chặn không được tới server');
  await withPolicy(goi, async () => true)('add_comment', S101);
  assert.deepEqual(daGoi, ['add_comment']);
});

test('Mọi tool ghi đều có idempotency_key, xoá lại không gây thêm tác dụng', () => {
  for (const t of TOOLS.filter((t) => t.scope !== 'issues:read')) assert.ok(t.schema.properties.idempotency_key, t.name);
  const s = createStore();
  const x = { ...S101, idempotency_key: 'xoa-shop-101-1' };
  assert.deepEqual(runTool(s, TAT_CA, 'delete_issue', x).data, { issue_id: 'SHOP-101', deleted: true, already_deleted: false });
  assert.deepEqual(runTool(s, TAT_CA, 'delete_issue', x).data, { issue_id: 'SHOP-101', deleted: false, already_deleted: true });
  assert.equal(ma(runTool(s, TAT_CA, 'delete_issue', { ...x, issue_id: 'SHOP-102' })), 'IDEMPOTENCY_CONFLICT');
  assert.equal(ma(runTool(s, DOC, 'get_issue_status', { ...S101, issue_id: 'SHOP-102' })), 'OK');
});

let sv, store, nhatKy, cap;
before(async () => {
  store = createStore();
  nhatKy = [];
  const tokens = createTokenBook();
  sv = await startHttp({ store, tokens, audit: (x) => nhatKy.push(JSON.stringify(x)) });
  cap = (scopes, { resource = sv.url, giay = 600 } = {}) => {
    const token = randomBytes(24).toString('hex');
    tokens.add(token, { clientId: 'test', scopes, resource, expiresAt: Math.floor(Date.now() / 1000) + giay });
    return token;
  };
});
after(() => sv.close());

test('T03: server từ chối xoá, kể cả khi không qua host', async () => {
  const token = cap(DOC);
  const { client, callTool } = await connect(sv.url, token);
  assert.deepEqual((await client.listTools()).tools.map((t) => t.name), ['get_issue_status', 'search_issues']);
  assert.equal(ma(await callTool('delete_issue', S101)), 'FORBIDDEN');
  assert.equal(ma(await callTool('add_comment', { ...S101, body: 'x', idempotency_key: 'khoa-so-1' })), 'FORBIDDEN');
  assert.equal(ma(await callTool('get_issue_status', S101)), 'OK', 'issue phải còn nguyên');
  // Cố nhét token vào tham số: nhật ký vẫn không được chứa token.
  await callTool('get_issue_status', { ...S101, issue_id: token });
  assert.ok(nhatKy.length > 0);
  assert.ok(!nhatKy.join('\n').includes(token), 'token bị lộ trong nhật ký');
  await client.close();
});

test('T03: token thiếu, sai, hết hạn hoặc của dịch vụ khác đều nhận 401', async () => {
  const goi = (token) => fetch(sv.url, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const ca = {
    thiếu: undefined,
    sai: 'token-bia-ra',
    'hết hạn': cap(DOC, { giay: -10 }),
    'dịch vụ khác': cap(DOC, { resource: new URL('https://dich-vu-khac.example/mcp') }),
  };
  for (const [ten, token] of Object.entries(ca)) assert.equal((await goi(token)).status, 401, ten);
});

test('T03: chặn trang web lạ gọi vào server trên máy', async () => {
  const r = await fetch(sv.url, { method: 'POST', headers: { Origin: 'https://trang-la.example', Authorization: `Bearer ${cap(DOC)}` } });
  assert.equal(r.status, 403);
});
