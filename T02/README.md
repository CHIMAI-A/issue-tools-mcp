# T02 · MCP architecture

MCP server quản lý issue: [src/server.js](../src/server.js), chạy qua [stdio.js](stdio.js).

## Bằng chứng client gọi được server

- **MCP Inspector 2.21.0**, client chính thức của MCP: [gọi đúng](inspector-goi-dung.jpg), [báo lỗi](inspector-bao-loi.jpg).
- **Client tự viết** ([client.js](client.js)): log ở [log.txt](log.txt).

![Inspector gọi get_issue_status](inspector-goi-dung.jpg)

## Host, client, server

| Vai trò | Làm gì | Trong bài |
|---|---|---|
| Host | Ứng dụng chứa model, quyết định có cho chạy hay không | Claude Code, VS Code. Bài T03 mô phỏng phần này |
| Client | Nằm trong host, giữ một kết nối tới một server | `client.js`, Inspector |
| Server | Đưa ra khả năng và thực thi | `src/server.js` |

Client và server nói chuyện bằng JSON-RPC 2.0. Client hỏi server có gì (`tools/list`), rồi mới gọi (`tools/call`).

## Tools, resources, prompts

| | Ai chủ động dùng | Trong bài |
|---|---|---|
| Tools | Model, để làm một việc | `get_issue_status`, `search_issues` |
| Resources | Ứng dụng, để đưa dữ liệu chỉ đọc vào ngữ cảnh | `issues://repositories`, `issues://demo/blog/BLOG-7` |
| Prompts | Người dùng, chọn một mẫu câu có sẵn | `bao-cao-issue` |

## Khi nào dùng stdio, khi nào dùng Streamable HTTP

| | stdio | Streamable HTTP |
|---|---|---|
| Server chạy ở đâu | Cùng máy, do host mở lên | Máy khác, hoặc nhiều người dùng chung |
| Số client | Thường là một | Nhiều |
| Xác thực | Dựa vào quyền của máy, cấu hình qua biến môi trường | Cần token ở mỗi yêu cầu, MCP khuyên dùng OAuth |
| Lưu ý | `stdout` chỉ dành cho JSON-RPC, log ra `stderr` | Kiểm `Origin` và `Host`, chạy trên máy thì chỉ nghe 127.0.0.1 |

Bài này dùng cả hai: T02 qua stdio, T03 qua HTTP, cùng một file `src/server.js`.

## Điểm khác so với tài liệu khoá học

Tài liệu khoá học nhắc tới bước khởi tạo (initialisation), sampling và roots. Bản đặc tả 2026-07-28 đã bỏ bước `initialize`, đồng thời ngưng khuyến nghị sampling và roots. Server này phục vụ được cả hai đời: `client.js` dùng 2026-07-28, Inspector dùng 2025-11-25.

Nguồn, đọc 31/12/2026: [Architecture](https://modelcontextprotocol.io/docs/learn/architecture), [Key Changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog), [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http).

## Giới hạn

- Chưa cắm vào một host có model thật như Claude Code.
- Dữ liệu nằm trong bộ nhớ, chạy lại là mất.
