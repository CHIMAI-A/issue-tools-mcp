// MCP client: mở server qua stdio, hỏi xem server có gì, rồi gọi tool.
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const in_ = (nhan, x) => console.log(`${nhan}: ${JSON.stringify(x)}`);
const client = new Client({ name: 'demo-client', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
await client.connect(new StdioClientTransport({
  command: process.execPath,
  args: [fileURLToPath(new URL('stdio.js', import.meta.url))],
}));

in_('Phiên bản giao thức', client.getNegotiatedProtocolVersion());
in_('Khả năng của server', client.getServerCapabilities());
in_('tools/list', (await client.listTools()).tools.map((t) => t.name));
in_('resources/list', (await client.listResources()).resources.map((r) => r.uri));
in_('prompts/list', (await client.listPrompts()).prompts.map((p) => p.name));

const goi = async (name, args) => {
  const r = await client.callTool({ name, arguments: args });
  console.log(`\ntools/call ${name} ${JSON.stringify(args)}\n  isError=${r.isError} ${r.content[0].text}`);
  return r.structuredContent;
};
const trang1 = await goi('search_issues', { repository: 'demo/shop', query: 'thanh toán', status: 'any', cursor: null });
await goi('search_issues', { repository: 'demo/shop', query: 'thanh toán', status: 'any', cursor: trang1.data.next_cursor });
await goi('get_issue_status', { repository: 'demo/shop', issue_id: 'SHOP-105' });
await goi('get_issue_status', { repository: 'demo/shop', issue_id: 'shop105' });

in_('\nresources/read issues://demo/blog/BLOG-7', (await client.readResource({ uri: 'issues://demo/blog/BLOG-7' })).contents[0].text);
in_('prompts/get bao-cao-issue', (await client.getPrompt({ name: 'bao-cao-issue', arguments: { repository: 'demo/shop' } })).messages[0].content.text);
await client.close();
