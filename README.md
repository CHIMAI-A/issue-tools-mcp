# issue-tools-mcp

Bài tập T01, T02, T03 của MaiLTC1: tool schema, MCP server và phân quyền cho một agent quản lý issue.
Dữ liệu là giả lập. Code và tài liệu có Claude hỗ trợ viết.

| Bài | Xem ở đâu | Bằng chứng |
|---|---|---|
| T01 Tool schemas | [T01/README.md](T01/README.md), [src/tools.js](src/tools.js) | [T01/log.txt](T01/log.txt), [T01/eval/ket-qua.txt](T01/eval/ket-qua.txt) |
| T02 MCP architecture | [T02/README.md](T02/README.md), [src/server.js](src/server.js) | [T02/log.txt](T02/log.txt), 2 ảnh trong [T02](T02) |
| T03 MCP permissions | [T03/README.md](T03/README.md), [T03/policy.json](T03/policy.json) | [T03/log.txt](T03/log.txt) |

## Chạy thử

Cần Node.js 20 trở lên.

```bash
npm ci
npm test
npm run t01
npm run t02
npm run t03
```

## Các file chính

- `src/issues.js`: kho issue giả lập.
- `src/tools.js`: định nghĩa 4 tool, kiểm tra input, chạy tool.
- `src/host.js`: nhận `tool_use` của model, trả `tool_result`.
- `src/server.js`: MCP server, dùng chung cho stdio và HTTP.
- `issue-tools.test.js`: 8 test tự động.
