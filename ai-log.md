# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào và quyết gì |
|---|---|---|---|
| 1 | Đọc `server/index.js` và `tests/booking-basics.test.js`, liệt kê các hành vi của các đường API chưa được bộ test hiện tại canh. Chưa sửa code. | Liệt kê 6 nhóm hành vi chưa có test: lọc `GET /api/bookings?owner=...`, đặt lặp với `skipConflicts: true`, kiểm `weeks` ngoài 2–12 & trùng tất cả tuần, hủy `scope: 'following'`, `GET /api/rooms?date=...`, đặt lại khung giờ sau khi hủy. | Tự đối chiếu từng nhánh `if` trong `server/index.js` và thử làm hỏng nhánh lọc `owner` thấy 9 test cũ vẫn xanh → xác nhận danh sách đúng và quyết **Giữ**. |
| 2 | Viết thêm tệp test `tests/bookings-characterization.test.js` giữ hành vi cho 4 nhánh API bookings chưa có test (`owner` filter, `skipConflicts: true`, `weeks` không hợp lệ & trùng hết tuần, hủy `scope: 'following'`). Chưa tách code, chạy `npm test` rồi dừng. | Tạo `tests/bookings-characterization.test.js` với 4 test mới; chạy `npm test` đạt `13/13` pass. | Thử làm hỏng từng chỗ (4 lần) đều thấy đúng test tương ứng chuyển đỏ (`12 pass, 1 fail`), khôi phục về xanh `13/13` → quyết **Giữ** và commit riêng tệp test (`50ee85a`). |
| 3 | Tách toàn bộ phần xử lý lịch đặt (`GET /api/bookings`, `POST /api/bookings`, `PATCH/POST /api/bookings/:id/cancel`) từ `server/index.js` sang `server/bookings.js` mà không đổi mã trạng thái, dữ liệu trả về hay dữ liệu lưu. Không sửa bất kỳ tệp nào trong `tests/`. Chạy `npm test` rồi dừng. | Tạo `server/bookings.js` và rút gọn `server/index.js` gọi `handleBookingRequest`; chạy `npm test` đạt `13/13` pass. | Tự chạy `npm test` (`13/13` pass), kiểm `git status --short` chỉ có `server/bookings.js` + `server/index.js` và `git diff --stat -- tests` trống → quyết **Giữ** và commit (`0ca9798`). |

## 2. Kết quả test

| Mốc | Lệnh | Dòng tổng kết (tests, pass, fail) | Dòng lỗi chính | Commit |
|---|---|---|---|---|
| Trước khi làm | `npm test` | `tests 9, pass 9, fail 0` | Không có | `d92ff5d` |
| Bổ sung test giữ hành vi (trước khi tách) | `npm test` | `tests 13, pass 13, fail 0` | Không có (4 lần làm hỏng từng chỗ đều đỏ đúng 1 test) | `50ee85a` |
| Sau khi tách `server/bookings.js` | `npm test` | `tests 13, pass 13, fail 0` | Không có (`git diff --stat -- tests` trống) | `0ca9798` |

## 3. Thử làm hỏng

| Làm hỏng chỗ nào | Test đỏ hay xanh | Mình làm gì tiếp |
|---|---|---|
| (Trước khi viết test mới) Bỏ lọc `owner` ở `GET /api/bookings`: `WHERE 1 = 1 OR b.owner = ?` | **Xanh** (`tests 9, pass 9, fail 0`) | Khôi phục bằng `git restore server/index.js`, xác nhận đây là lỗ hổng cần bổ sung test trước khi tách code. |
| (Sau khi viết 4 test mới) Bỏ lọc `owner` (`WHERE 1 = 1 OR b.owner = ?`) | **Đỏ** (`tests 13, pass 12, fail 1` — trượt test lọc `owner`) | Khôi phục bằng `git restore server/index.js`, chạy lại xanh `13/13`. |
| (Sau khi viết 4 test mới) Bỏ `!skipConflicts` trong điều kiện trả 409 | **Đỏ** (`tests 13, pass 12, fail 1` — trượt test `skipConflicts: true`) | Khôi phục bằng `git restore server/index.js`, chạy lại xanh `13/13`. |
| (Sau khi viết 4 test mới) Đổi `weeks < 2` thành `weeks < 1` | **Đỏ** (`tests 13, pass 12, fail 1` — trượt test `weeks` ngoài 2–12) | Khôi phục bằng `git restore server/index.js`, chạy lại xanh `13/13`. |
| (Sau khi viết 4 test mới) Đổi `date >= ?` thành `date > ?` ở nhánh `scope: 'following'` | **Đỏ** (`tests 13, pass 12, fail 1` — trượt test `scope: 'following'`) | Khôi phục bằng `git restore server/index.js`, chạy lại xanh `13/13`. |

## 4. Một chỗ agent làm lệch hoặc làm thiếu

- Không phát hiện chỗ lệch hành vi trong lúc tách `server/bookings.js`.
- Đã kiểm chứng kỹ bằng: (1) chạy lại đủ 13 test (9 test gốc + 4 test giữ hành vi mới), tất cả qua `13/13`; (2) kiểm `git status --short` và `git diff --stat -- tests` thấy hoàn toàn không sửa tệp test; (3) đọc diff đối chiếu từng mã trạng thái HTTP (`200`, `201`, `400`, `404`, `409`), chuỗi thông báo tiếng Việt và giao dịch `BEGIN`/`COMMIT`/`ROLLBACK` giữa bản cũ và `server/bookings.js`; (4) mở ứng dụng web trên `http://localhost:5191` đi qua đủ 3 màn hình (`Đặt phòng`, `Phòng họp`, `Lịch của tôi`) đều hiển thị đúng dữ liệu và 0 lỗi console.

## 5. Giải thích bằng lời của mình

- **Test nào canh quy tắc, nó gửi gì và mong gì?**
  - Test 1 (`GET /api/bookings?owner=...`): tạo 2 lịch cho `Linh` (khác ngày) và 1 lịch cho `Nam`, gọi `GET /api/bookings?owner=Linh`, mong mã `200`, chỉ trả 2 lịch của `Linh` xếp tăng dần theo ngày giờ và có sẵn `roomName`.
  - Test 2 (`skipConflicts: true`): đặt 1 lịch chắn tuần thứ 2 rồi gọi `POST /api/bookings` lặp 3 tuần kèm `skipConflicts: true`, mong mã `201`, `createdCount === 2`, có `seriesId` và `dates` chỉ gồm tuần 1 và tuần 3.
  - Test 3 (`weeks` không hợp lệ & trùng hết tuần): gọi `POST /api/bookings` với `weeks: 1` mong `400` kèm thông báo đúng; đặt chắn cả 2 tuần rồi gọi lặp 2 tuần mong `409` với thông báo trùng toàn bộ.
  - Test 4 (`scope: 'following'`): đặt chuỗi 3 tuần tương lai rồi gọi `PATCH /api/bookings/:id/cancel` trên buổi thứ 2 với `{scope: 'following'}`, mong mã `200`, `cancelledIds` gồm buổi 2 và 3, còn buổi 1 giữ nguyên `'booked'`.
- **Bộ test còn chưa canh điều gì?**
  - Chưa canh API `GET /api/rooms?date=YYYY-MM-DD` (trả `bookedSlots` bỏ qua lịch đã hủy) và API trả `404` cho đường dẫn `/api/...` không tồn tại.
  - Chưa canh trường hợp gửi JSON sai cú pháp lên `POST /api/bookings` hoặc gọi `PATCH /api/bookings/:id/cancel` với `scope: 'following'` khi mọi buổi trong chuỗi đều đã bắt đầu/đã qua (`409`).
