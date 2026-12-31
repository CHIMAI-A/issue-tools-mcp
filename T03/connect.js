// Mở kết nối MCP qua HTTP bằng một token. Token chỉ nằm ở lớp truyền tin, model không thấy.
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

export async function connect(url, token) {
  const client = new Client({ name: 't03-client', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
  const requestInit = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
  await client.connect(new StreamableHTTPClientTransport(url, { requestInit }));
  const callTool = async (name, input) => (await client.callTool({ name, arguments: input })).structuredContent;
  return { client, callTool };
}
