// 반복 일정 펼치기 단위 테스트 — 실행: node --test day/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { occurrences, expand, REPEAT } from './repeat.js';
import { fromLunar } from './lunar.js';

const ev = (o = {}) => ({ id: 'x', title: 't', start: '2026-12-01', end: '2026-12-01', who: 'a', ...o });
const starts = (e, from, to) => occurrences(e, from, to).map(o => o.start);

test('반복 없는 일정은 범위와 겹칠 때만 그대로', () => {
  const e = ev({ start: '2026-12-30', end: '2027-01-02' });
  assert.deepEqual(occurrences(e, '2027-01-01', '2027-01-31'), [e]);
  assert.deepEqual(occurrences(e, '2027-02-01', '2027-02-28'), []);
});

test('매주: 같은 요일마다, 시작 전에는 없음', () => {
  const e = ev({ repeat: 'weekly' }); // 2026-12-01 화요일
  assert.deepEqual(starts(e, '2027-01-01', '2027-01-31'), ['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26']);
  assert.deepEqual(starts(e, '2026-11-01', '2026-12-08'), ['2026-12-01', '2026-12-08']);
});

test('여러 날 반복은 범위 앞에서 시작해 걸친 것도 포함하고 길이를 지킨다', () => {
  const e = ev({ start: '2026-12-27', end: '2026-12-28', repeat: 'weekly' }); // 일~월
  const o = occurrences(e, '2027-01-04', '2027-01-10');
  assert.deepEqual(o.map(x => [x.start, x.end]), [['2027-01-03', '2027-01-04'], ['2027-01-10', '2027-01-11']]);
});

test('매월 31일: 31일이 없는 달은 건너뜀', () => {
  const e = ev({ start: '2027-01-31', end: '2027-01-31', repeat: 'monthly' });
  assert.deepEqual(starts(e, '2027-01-01', '2027-06-30'), ['2027-01-31', '2027-03-31', '2027-05-31']);
});

test('매년 2월 29일: 윤년에만', () => {
  const e = ev({ start: '2028-02-29', end: '2028-02-29', repeat: 'yearly' });
  assert.deepEqual(starts(e, '2028-01-01', '2033-12-31'), ['2028-02-29', '2032-02-29']);
});

test('매년: 오래전에 시작한 기념일도 그해 날짜로', () => {
  const e = ev({ start: '2015-05-23', end: '2015-05-23', repeat: 'yearly' });
  assert.deepEqual(starts(e, '2027-05-01', '2027-05-31'), ['2027-05-23']);
});

test('매년(음력): 해마다 같은 음력 날짜의 양력으로', () => {
  // 2026-09-25 = 음력 8월 15일 → 2027-09-15, 2028-10-03
  const e = ev({ start: '2026-09-25', end: '2026-09-25', repeat: 'lunar' });
  assert.deepEqual(starts(e, '2026-01-01', '2028-12-31'), ['2026-09-25', '2027-09-15', '2028-10-03']);
});

test('매년(음력) 30일: 그해 그 달이 29일까지면 29일에', () => {
  const m = [...Array(12)].map((_, i) => i + 1).find(m => fromLunar(2026, m, 30) && !fromLunar(2027, m, 30));
  assert.ok(m, '2026년엔 30일, 2027년엔 29일까지인 달');
  const s = fromLunar(2026, m, 30);
  const e = ev({ start: s, end: s, repeat: 'lunar' });
  assert.deepEqual(starts(e, '2027-01-01', '2027-12-31'), [fromLunar(2027, m, 29)]);
});

test('매년(음력): 윤달에 시작하면 첫날은 그대로, 다음 해부터는 평달', () => {
  const e = ev({ start: '2025-08-03', end: '2025-08-03', repeat: 'lunar' }); // 윤6월 10일
  assert.deepEqual(starts(e, '2025-01-01', '2027-12-31'), ['2025-08-03', '2026-07-23', '2027-07-13']);
});

test('반복 끝 날짜까지만, 빠진 날(skip)은 제외', () => {
  const e = ev({ repeat: 'weekly', until: '2026-12-22', skip: ['2026-12-08'] });
  assert.deepEqual(starts(e, '2026-12-01', '2027-01-31'), ['2026-12-01', '2026-12-15', '2026-12-22']);
});

test('펼친 일정은 원래 id 와 반복 첫날(base)을 가진다', () => {
  const [o] = occurrences(ev({ repeat: 'weekly' }), '2026-12-15', '2026-12-15');
  assert.equal(o.id, 'x');
  assert.equal(o.base, '2026-12-01');
  assert.equal(o.start, '2026-12-15');
});

test('오래된 매주 반복도 빠르게 (처음부터 세지 않음)', () => {
  const e = ev({ start: '2001-01-02', end: '2001-01-02', repeat: 'weekly' });
  const t = performance.now();
  for (let i = 0; i < 200; i++) occurrences(e, '2049-01-01', '2049-02-11');
  assert.ok(performance.now() - t < 200);
  assert.equal(starts(e, '2049-01-01', '2049-01-31').length, 4);
});

test('expand 는 여러 일정을 한꺼번에 펼치고, 모르는 반복 값은 반복 없음으로', () => {
  const out = expand([ev({ repeat: 'weekly' }), ev({ id: 'y', repeat: 'hourly' })], '2026-12-01', '2026-12-14');
  assert.deepEqual(out.map(o => `${o.id} ${o.start}`), ['x 2026-12-01', 'x 2026-12-08', 'y 2026-12-01']);
  assert.deepEqual(Object.keys(REPEAT), ['weekly', 'monthly', 'yearly', 'lunar']);
});
