import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {startTestServer} from './support/app-server.js';

let app;
before(async () => { app = await startTestServer(); });
after(async () => { await app.stop(); });

test('GET /api/bookings?owner=... chỉ trả về lịch của đúng người đặt theo thứ tự ngày giờ', async () => {
  assert.equal((await app.book({owner: 'Linh', date: '2099-07-02', title: 'Lịch Linh 2', startTime: '14:00', endTime: '15:00'})).status, 201);
  assert.equal((await app.book({owner: 'Linh', date: '2099-07-01', title: 'Lịch Linh 1', startTime: '08:00', endTime: '09:00'})).status, 201);
  assert.equal((await app.book({owner: 'Nam', date: '2099-07-01', title: 'Lịch Nam khác', startTime: '10:00', endTime: '11:00'})).status, 201);

  const response = await app.api('/api/bookings?owner=Linh');
  assert.equal(response.status, 200);
  assert.deepEqual(
    response.body.map((item) => ({owner: item.owner, title: item.title})),
    [
      {owner: 'Linh', title: 'Lịch Linh 1'},
      {owner: 'Linh', title: 'Lịch Linh 2'},
    ],
  );
  assert.ok(response.body.every((item) => typeof item.roomName === 'string' && item.roomName.length > 0));
});

test('đặt lặp với skipConflicts: true bỏ qua tuần trùng và chỉ lưu các tuần còn trống', async () => {
  assert.equal((await app.book({date: '2099-08-10', title: 'Lịch chắn giữa', startTime: '09:00', endTime: '10:00'})).status, 201);
  const response = await app.book({
    date: '2099-08-03',
    title: 'Chuỗi bỏ qua trùng',
    startTime: '09:00',
    endTime: '10:00',
    repeatWeekly: true,
    weeks: 3,
    skipConflicts: true,
  });
  assert.equal(response.status, 201);
  assert.equal(response.body.createdCount, 2);
  assert.ok(typeof response.body.seriesId === 'string' && response.body.seriesId.length > 0);
  assert.deepEqual(response.body.dates, ['2099-08-03', '2099-08-17']);
  const saved = (await app.listBookings()).filter((item) => item.title === 'Chuỗi bỏ qua trùng');
  assert.deepEqual(saved.map((item) => item.date), ['2099-08-03', '2099-08-17']);
});

test('đặt lặp sai số tuần trả 400 và tất cả các tuần đều trùng trả 409', async () => {
  const badWeeks = await app.book({date: '2099-09-01', title: 'Sai số tuần', repeatWeekly: true, weeks: 1});
  assert.equal(badWeeks.status, 400);
  assert.equal(badWeeks.body.error, 'Số tuần lặp phải là số nguyên từ 2 đến 12');

  assert.equal((await app.book({date: '2099-09-07', title: 'Chắn tuần 1', startTime: '15:00', endTime: '16:00'})).status, 201);
  assert.equal((await app.book({date: '2099-09-14', title: 'Chắn tuần 2', startTime: '15:00', endTime: '16:00'})).status, 201);
  const allConflict = await app.book({
    date: '2099-09-07',
    title: 'Trùng hết',
    startTime: '15:00',
    endTime: '16:00',
    repeatWeekly: true,
    weeks: 2,
    skipConflicts: true,
  });
  assert.equal(allConflict.status, 409);
  assert.equal(allConflict.body.error, 'Tất cả các tuần được chọn đều đã có lịch đặt');
});

test('hủy theo scope following chỉ hủy từ buổi chọn trở về sau trong cùng chuỗi', async () => {
  const created = await app.book({
    date: '2099-10-05',
    title: 'Chuỗi hủy sau',
    startTime: '11:00',
    endTime: '12:00',
    repeatWeekly: true,
    weeks: 3,
  });
  assert.equal(created.status, 201);
  const items = (await app.listBookings()).filter((item) => item.title === 'Chuỗi hủy sau');
  assert.equal(items.length, 3);
  const [week1, week2, week3] = items;

  const response = await app.api(`/api/bookings/${week2.id}/cancel`, 'PATCH', {scope: 'following'});
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.cancelledIds, [week2.id, week3.id]);

  const afterItems = (await app.listBookings()).filter((item) => item.title === 'Chuỗi hủy sau');
  assert.equal(afterItems.find((item) => item.id === week1.id).status, 'booked');
  assert.equal(afterItems.find((item) => item.id === week2.id).status, 'cancelled');
  assert.equal(afterItems.find((item) => item.id === week3.id).status, 'cancelled');
});
