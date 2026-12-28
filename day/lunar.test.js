// 음력 변환 단위 테스트 — 실행: node --test day/
// 기대값은 한국천문연구원 자료를 담은 korean-lunar-calendar(MIT)로 뽑은 것
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toLunar, fromLunar, lunarLabel, LUNAR_RANGE } from './lunar.js';

const SAMPLES = [
['2000-03-01', 2000, 1, 26, false],
['2001-04-02', 2001, 3, 9, false],
['2002-05-04', 2002, 3, 22, false],
['2003-06-05', 2003, 5, 6, false],
['2004-07-06', 2004, 5, 19, false],
['2005-08-07', 2005, 7, 3, false],
['2006-09-08', 2006, 7, 16, true],
['2007-10-10', 2007, 8, 30, false],
['2008-11-10', 2008, 10, 13, false],
['2009-12-12', 2009, 10, 26, false],
['2011-01-13', 2010, 12, 10, false],
['2012-02-14', 2012, 1, 23, false],
['2013-03-17', 2013, 2, 6, false],
['2014-04-18', 2014, 3, 19, false],
['2015-05-20', 2015, 4, 3, false],
['2016-06-20', 2016, 5, 16, false],
['2017-07-22', 2017, 5, 29, true],
['2018-08-23', 2018, 7, 13, false],
['2019-09-24', 2019, 8, 26, false],
['2020-10-25', 2020, 9, 9, false],
['2021-11-26', 2021, 10, 22, false],
['2022-12-28', 2022, 12, 6, false],
['2024-01-29', 2023, 12, 19, false],
['2025-03-01', 2025, 2, 2, false],
['2026-04-02', 2026, 2, 15, false],
['2027-05-04', 2027, 3, 28, false],
['2028-06-04', 2028, 5, 12, false],
['2029-07-06', 2029, 5, 25, false],
['2030-08-07', 2030, 7, 9, false],
['2031-09-08', 2031, 7, 22, false],
['2032-10-09', 2032, 9, 6, false],
['2033-11-10', 2033, 10, 19, false],
['2034-12-12', 2034, 11, 2, false],
['2036-01-13', 2035, 12, 16, false],
['2037-02-13', 2036, 12, 29, false],
['2038-03-17', 2038, 2, 12, false],
['2039-04-18', 2039, 3, 25, false],
['2040-05-19', 2040, 4, 9, false],
['2041-06-20', 2041, 5, 22, false],
['2042-07-22', 2042, 6, 6, false],
['2043-08-23', 2043, 7, 19, false],
['2044-09-23', 2044, 8, 3, false],
['2045-10-25', 2045, 9, 16, false],
['2046-11-26', 2046, 10, 29, false],
['2047-12-28', 2047, 11, 12, false],
['2049-01-28', 2048, 12, 25, false],
['2023-03-22', 2023, 2, 1, true],
['2023-04-19', 2023, 2, 29, true],
['2033-12-22', 2033, 11, 1, true],
['2034-01-19', 2033, 11, 29, true],
['2034-01-20', 2033, 12, 1, false],
['2026-12-29', 2026, 11, 21, false],
['2025-07-25', 2025, 6, 1, true],
['2025-08-23', 2025, 7, 1, false]
];

test('양력 → 음력: 표본 날짜가 천문연 자료와 같다 (윤달·2033년 포함)', () => {
  for (const [day, y, m, d, leap] of SAMPLES)
    assert.deepEqual((({ y, m, d, leap }) => ({ y, m, d, leap }))(toLunar(day)), { y, m, d, leap }, day);
});

test('음력 → 양력: 설날·부처님오신날·추석', () => {
  assert.equal(fromLunar(2026, 1, 1), '2026-02-17');
  assert.equal(fromLunar(2027, 1, 1), '2027-02-07');
  assert.equal(fromLunar(2026, 4, 8), '2026-05-24');
  assert.equal(fromLunar(2026, 8, 15), '2026-09-25');
  assert.equal(fromLunar(2028, 8, 15), '2028-10-03');
  assert.equal(fromLunar(2025, 6, 1, true), '2025-07-25'); // 윤6월 1일
});

test('없는 음력 날짜는 null (29일까지인 달의 30일, 없는 윤달)', () => {
  const short = [...Array(12)].map((_, i) => i + 1).find(m => !fromLunar(2026, m, 30));
  assert.ok(short, '2026년에도 29일짜리 달이 있다');
  assert.equal(fromLunar(2026, 3, 1, true), null);
  assert.equal(fromLunar(2026, 13, 1), null);
});

test('왕복: 범위 안 모든 날이 음력으로 갔다가 같은 양력으로 돌아온다', () => {
  const [from, to] = LUNAR_RANGE;
  let n = 0;
  for (let t = new Date(from + 'T00:00'); ; t.setDate(t.getDate() + 1)) {
    const day = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    if (day > to) break;
    const l = toLunar(day);
    assert.equal(fromLunar(l.y, l.m, l.d, l.leap), day);
    n++;
  }
  assert.ok(n > 365 * 49, `${n}일`);
});

test('범위 밖이면 null', () => {
  assert.equal(toLunar('1999-12-31'), null);
  assert.equal(toLunar('2060-01-01'), null);
});

test('표시: 음력 1일·15일·말일만 글자를 돌려준다', () => {
  assert.equal(lunarLabel('2026-02-17'), '음 1.1');
  assert.equal(lunarLabel('2026-03-03'), '음 1.15');
  assert.equal(lunarLabel('2026-12-29'), '');          // 음 11.21
  assert.equal(lunarLabel('2025-07-25'), '음 윤6.1');
  // 말일: 30일까지인 달은 30일, 29일까지인 달은 29일에 표시
  for (let m = 1; m <= 12; m++) {
    const has30 = !!fromLunar(2026, m, 30);
    assert.equal(lunarLabel(fromLunar(2026, m, 29)), has30 ? '' : `음 ${m}.29`, `${m}월 29일`);
    if (has30) assert.equal(lunarLabel(fromLunar(2026, m, 30)), `음 ${m}.30`);
  }
});
