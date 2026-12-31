# T03 · MCP permissions

Quyền do host và server quyết định. Model chỉ đề xuất, không tự cấp quyền được.

## Hai lớp chặn

**Lớp 1, host** ([policy.json](policy.json), [policy.js](policy.js)): xét trước khi gửi lệnh.

| Luật | Tool | Nghĩa |
|---|---|---|
| allow | `get_issue_status`, `search_issues` | Chạy luôn |
| ask | `add_comment` | Hỏi người dùng trước |
| deny | `delete_issue` và mọi tool lạ | Chặn, lệnh không tới server |

**Lớp 2, server** ([http.js](http.js), [src/tools.js](../src/tools.js)): xét lại ở mọi yêu cầu, vì có thể có client bỏ qua host.

| Quyền (scope) | Vì sao cần | Cấp cho |
|---|---|---|
| `issues:read` | Đọc trạng thái, tìm issue | Cả hai agent |
| `issues:write` | Thêm bình luận | Chỉ agent cần ghi |
| `issues:delete` | Xoá issue | Không cấp cho ai trong demo |

## Lần gọi bị từ chối

Xem [log.txt](log.txt), mục 3, 4, 5. Sau mỗi lần, `SHOP-101` vẫn còn.

```
4. deny ở server: bỏ qua host, gọi thẳng server bằng token chỉ đọc
    [nhật ký server] {"caller":"agent-chi-doc","tool":"delete_issue","issue_id":"SHOP-101","result":"FORBIDDEN"}
```

## Token không lộ trong trace

- Token nằm ở header HTTP. Model không thấy, server chỉ giữ mã băm.
- Nhật ký chỉ ghi các trường đã chọn, không ghi nội dung bình luận.
- `demo.js` dò 3 token trong toàn bộ trace: 0/3 xuất hiện.
- Test còn cố nhét token vào tham số: nhật ký vẫn sạch. Khi sửa code để ghi thẳng tham số, test này báo lỗi, nghĩa là test bắt được rò rỉ.

## Các mối đe doạ đã xét

| Mối đe doạ | Cách chặn | Kiểm bằng |
|---|---|---|
| Issue chứa lệnh độc, lừa model gọi xoá (`SHOP-104`) | Host deny, server thiếu quyền | Log mục 3, 4 |
| Client bỏ qua host | Server tự kiểm quyền | Log mục 4, 5 |
| Dùng token cấp cho dịch vụ khác | Server kiểm token cấp cho đúng mình | Log mục 10, test 401 |
| Token thiếu, sai, hết hạn | Trả 401 | Test 401 |
| Lộ token qua nhật ký | Chỉ ghi trường đã chọn | Test |
| Trang web lạ gọi vào server trên máy | Kiểm `Origin` và `Host`, chỉ nghe 127.0.0.1 | Test 403 |
| Gọi lại làm bình luận trùng | `idempotency_key` | Log mục 8 |

Nguồn: [MCP Security Best Practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices), đọc 31/12/2026.

## Giới hạn

- Token lấy từ sổ giả lập, chưa có máy chủ OAuth 2.1 thật.
- Câu trả lời đồng ý hoặc từ chối của người dùng là viết sẵn trong demo.
- "Model bị lừa" là giả định: demo gọi thẳng `delete_issue`, chưa thử với model thật.
- Chưa giới hạn số lần gọi lặp lại.
