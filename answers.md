# Trả lời Bài 09: Dọn máy chủ mà không đổi hành vi (`server/bookings.js`)

## 1. Các hành vi API chưa được bộ 9 test ban đầu canh

Đối chiếu `server/index.js` với `tests/booking-basics.test.js` (9 test ban đầu), các hành vi sau chưa có test bao phủ:

| STT | Đường API | Hành vi chưa được test canh |
|---|---|---|
| 1 | `GET /api/bookings?owner=...` | Lọc lịch theo đúng chủ sở hữu (`owner`), sắp xếp theo `date ASC, start_time ASC, id ASC` và trả kèm `roomName`. |
| 2 | `POST /api/bookings` (`repeatWeekly: true, skipConflicts: true`) | Bỏ qua tuần bị trùng, chỉ lưu các tuần còn trống (`201`, trả `createdCount`, `seriesId`, `dates`). |
| 3 | `POST /api/bookings` (`repeatWeekly: true`) | Kiểm tra `weeks` ngoài khoảng số nguyên 2–12 trả `400` (`Số tuần lặp phải là số nguyên từ 2 đến 12`) và trường hợp tất cả các tuần đều trùng trả `409` (`Tất cả các tuần được chọn đều đã có lịch đặt`). |
| 4 | `PATCH /api/bookings/:id/cancel` (`scope: 'following'`) | Hủy từ buổi được chọn trở về sau chưa bắt đầu trong cùng `series_id`, giữ nguyên buổi đứng trước trong cùng chuỗi và giữ nguyên buổi đã qua. |
| 5 | `GET /api/rooms?date=YYYY-MM-DD` | Trả danh sách phòng kèm `bookedSlots` chỉ tính các lịch `status = 'booked'` (không tính lịch `cancelled`). |
| 6 | `POST /api/bookings` sau khi hủy | Khung giờ của lịch đã `cancelled` được mở lại cho phép đặt mới (`201`). |

### Kiểm chứng điểm mù trước khi viết thêm test
- Thử làm hỏng nhánh lọc `owner` trong `GET /api/bookings` (`WHERE b.owner = ?` → `WHERE 1 = 1 OR b.owner = ?`).
- Chạy `npm test`: kết quả vẫn **xanh hoàn toàn** (`tests 9, pass 9, fail 0`) dù API lọc sai chủ sở hữu → chứng minh bộ test ban đầu chưa canh hành vi này. Đã khôi phục ngay bằng `git restore server/index.js`.

## 2. Bổ sung 4 test giữ hành vi trước khi tách tệp và thử làm hỏng từng chỗ

Tệp test mới: `tests/bookings-characterization.test.js` (commit riêng: `50ee85a`).
Kết quả trước khi tách (`evidence/test-before-refactor.txt`): `tests 13, pass 13, fail 0`.

Vì 4 test mới xanh ngay trên code đang chạy, đã thử làm hỏng lần lượt từng chỗ để xác nhận cả 4 test đều bắt lỗi được thật:

| STT | Chỗ làm hỏng tạm trong `server/index.js` | Kết quả `npm test` | Test bị đỏ | Sau khi khôi phục |
|---|---|---|---|---|
| 1 | `WHERE b.owner = ?` → `WHERE 1 = 1 OR b.owner = ?` | **Đỏ** (`13 tests, 12 pass, 1 fail`) | `GET /api/bookings?owner=... chỉ trả về lịch của đúng người đặt theo thứ tự ngày giờ` | `git restore` → xanh `13/13` |
| 2 | `if (conflictDates.length > 0 && !skipConflicts)` → `if (conflictDates.length > 0)` | **Đỏ** (`13 tests, 12 pass, 1 fail`) | `đặt lặp với skipConflicts: true bỏ qua tuần trùng và chỉ lưu các tuần còn trống` | `git restore` → xanh `13/13` |
| 3 | `weeks < 2 \|\| weeks > 12` → `weeks < 1 \|\| weeks > 12` | **Đỏ** (`13 tests, 12 pass, 1 fail`) | `đặt lặp sai số tuần trả 400 và tất cả các tuần đều trùng trả 409` | `git restore` → xanh `13/13` |
| 4 | `WHERE series_id = ? AND date >= ?` → `WHERE series_id = ? AND date > ?` | **Đỏ** (`13 tests, 12 pass, 1 fail`) | `hủy theo scope following chỉ hủy từ buổi chọn trở về sau trong cùng chuỗi` | `git restore` → xanh `13/13` |

## 3. Tách phần xử lý lịch đặt sang `server/bookings.js`

- Tách toàn bộ hàm xử lý lịch đặt (`listBookings`, `createBooking`, `cancelBooking`, `handleBookingRequest`) và hàm kiểm thời gian bắt đầu sang `server/bookings.js`, rút gọn `server/index.js` chỉ còn định tuyến, `/api/health`, `/api/rooms` và phục vụ giao diện tĩnh.
- Chạy `npm test` sau khi tách (`evidence/test-after-refactor.txt`): `tests 13, pass 13, fail 0`.
- Kiểm tra Git trước khi commit (`0ca9798`):
  - `git status --short`: chỉ thay đổi `server/index.js` và thêm `server/bookings.js`.
  - `git diff --stat -- tests`: **trống** (không sửa bất kỳ tệp test nào trong lúc tách).

## 4. Kiểm tra thực tế qua cả 3 màn hình trên web

Mở `http://localhost:5191` sau khi tách `server/bookings.js`, đi qua đủ 3 màn hình (0 lỗi console, 0 lỗi hiển thị):

1. **Đặt phòng** (`evidence/screen-booking-form.png`): nạp đủ 3 phòng (`Phòng Sen`, `Phòng Trúc`, `Phòng Mai`), biểu mẫu đặt phòng và lặp hằng tuần hoạt động bình thường.
2. **Phòng họp** (`evidence/screen-rooms.png`): hiển thị đủ 3 thẻ phòng kèm khung giờ đã đặt (`Phòng Sen`: `09:00–10:00 đã đặt`, `Phòng Trúc`: `13:30–14:30 đã đặt`, `Phòng Mai`: `Còn trống cả ngày`) và nút `Đặt phòng này`.
3. **Lịch của tôi** (`evidence/screen-my-bookings.png`): hiển thị đúng 2 lịch của `Nam` (`Họp nhóm tuần`, `Demo cho khách`) với định dạng ngày `DD/MM/YYYY`, trạng thái `Đã đặt` và nút `Hủy lịch`.
