// Lớp 2: server chạy qua Streamable HTTP, tự kiểm token và quyền ở mọi yêu cầu.
import { createHash } from 'node:crypto';
import { createServer as createHttp } from 'node:http';
import { localhostHostValidation, localhostOriginValidation, toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, OAuthError, OAuthErrorCode, requireBearerAuth } from '@modelcontextprotocol/server';
import { createServer } from '../src/server.js';

const bam = (token) => createHash('sha256').update(token).digest('hex');

/**
 * Sổ token giả lập, thay cho authorization server (OAuth 2.1) trong thực tế.
 * Chỉ giữ mã băm, không giữ token gốc.
 */
export function createTokenBook() {
  const so = new Map();
  return {
    add: (token, info) => so.set(bam(token), info),
    async verifyAccessToken(token) {
      const info = so.get(bam(token));
      if (!info) throw new OAuthError(OAuthErrorCode.InvalidToken, 'Token không hợp lệ');
      return { token, ...info };
    },
  };
}

export async function startHttp({ store, tokens, audit }) {
  const http = createHttp();
  await new Promise((ok) => http.listen(0, '127.0.0.1', ok)); // chỉ nghe trên máy này
  const url = new URL(`http://127.0.0.1:${http.address().port}/mcp`);

  const gate = requireBearerAuth({ verifier: tokens, expectedResource: url });
  const mcp = createMcpHandler(({ authInfo }) => createServer({ store, scopes: authInfo.scopes, caller: authInfo.clientId, audit }));
  const node = toNodeHandler({
    async fetch(request) {
      const auth = await gate(request);
      if (auth instanceof Response) {
        audit({ caller: null, result: `HTTP_${auth.status}` });
        return auth;
      }
      return mcp.fetch(request, { authInfo: auth });
    },
  });
  const dungHost = localhostHostValidation();
  const dungOrigin = localhostOriginValidation();
  http.on('request', (req, res) => {
    if (dungHost(req, res) && dungOrigin(req, res)) void node(req, res);
  });
  return { url, close: () => new Promise((ok) => { http.close(ok); http.closeAllConnections(); }) };
}
