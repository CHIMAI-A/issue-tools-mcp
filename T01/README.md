# T01 · Tool schemas

Tool chính của bài là `get_issue_status`, định nghĩa ở [src/tools.js](../src/tools.js).

## Năm phần nối với nhau thế nào

1. **Tool Definition:** tên, mô tả và JSON Schema. Đây là tất cả những gì model biết về tool.
2. **LLM:** đọc định nghĩa, rồi *đề xuất* tên tool và tham số (`tool_use`). Model không tự chạy gì cả.
3. **Input Validation:** host kiểm tham số theo schema. Sai thì không chạy tool.
4. **Tool Execution:** code của mình chạy và lấy dữ liệu.
5. **Tool Result:** kết quả gửi lại cho model, mang đúng id của lần gọi. Lỗi thì có `is_error: true` để model tự sửa.

## Kết quả luôn có một dạng

```json
{ "is_error": false, "data": { "issue_id": "SHOP-101", "status": "open" } }
{ "is_error": true, "error": { "code": "ISSUE_NOT_FOUND", "message": "...", "next_step": "...", "retryable": false } }
```

`next_step` nói model nên làm gì tiếp. `retryable` cho biết có nên thử lại không.

## Đối chiếu đề bài

| Yêu cầu | Đáp ứng |
|---|---|
| Schema theo Function Calling | `forOpenAI()` cho định dạng trong link của đề, `forClaude()` cho Claude. Cả hai lấy từ một schema |
| `issue_id`, `repository` bắt buộc | Có, kèm mẫu định dạng và ví dụ |
| Kiểm input trước khi chạy | Ajv, trong `runTool()` |
| JSON thống nhất, `is_error: true` khi lỗi | Có |
| Chạy một ca đúng, một ca lỗi | 4 kịch bản trong [log.txt](log.txt): gọi đúng, thiếu trường rồi sửa, issue không tồn tại, gọi song song |

## Cách thiết kế tool

- Mỗi tool ứng với một ý định của người dùng. Kết nối chỉ đọc thì chỉ thấy 2 tool.
- `search_issues` trả tối đa 3 kết quả kèm `next_cursor`.
- `add_comment` cần `idempotency_key`, gọi lại không tạo bình luận trùng. `delete_issue` không có khoá này: xoá lần hai chỉ nhận lỗi `ISSUE_NOT_FOUND`.
- `tool_choice` là `auto`, tool đặt `strict: true`. Claude Opus 5.6 trả lỗi 400 nếu ép gọi tool ([Define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools), đọc 31/12/2026).
- Schema chỉ dùng từ khoá mà strict mode hỗ trợ ([Schema rules](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules), đọc 31/12/2026).

## Đo độ chính xác khi chọn tool

20 câu có đáp án chốt trước ([cau-hoi.json](eval/cau-hoi.json)): 13 câu cần gọi tool, 7 câu không nên gọi. Model là claude-opus-5-6, chạy 2 lượt.

| Lượt | Chọn đúng tool | Đúng cả tham số chính | Lệnh gọi hợp lệ theo schema |
|---|---|---|---|
| 1 | 20/20 | 20/20 | 14/14 |
| 2 | 20/20 | 20/20 | 14/14 |

Chấm lại: `node T01/eval/cham.js`

## Giới hạn

- Trong `demo.js`, phần "model" là kịch bản viết sẵn. Chưa gửi yêu cầu tới API thật, nên `strict` và `tool_choice` chưa được thử với API.
- Phần đo chọn tool dùng model thật, nhưng tool được đưa vào dưới dạng văn bản, 20 câu nằm chung một lượt. Câu hỏi do Claude soạn và khá dễ.
