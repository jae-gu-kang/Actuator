// 날짜 도우미 단위 테스트 — 실행: node --test day/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ymd, parse, addDays, monthGrid, rangeLabel } from './dates.js';

test('ymd 는 현지 날짜 그대로 (UTC 로 밀리지 않음)', () => {
  assert.equal(ymd(new Date(2026, 0, 1, 0, 30)), '2026-01-01');
  assert.equal(ymd(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
});

test('parse ↔ ymd 왕복', () => {
  assert.equal(ymd(parse('2028-02-29')), '2028-02-29');
});

test('addDays 는 달·해를 넘긴다', () => {
  assert.equal(ymd(addDays(parse('2026-12-31'), 1)), '2027-01-01');
  assert.equal(ymd(addDays(parse('2026-03-01'), -1)), '2026-02-28');
});

test('monthGrid: 일요일 시작 6주 42칸', () => {
  const g = monthGrid(2026, 11); // 2026년 12월, 1일은 화요일
  assert.equal(g.length, 42);
  assert.equal(g[0], '2026-11-29');
  assert.equal(g[2], '2026-12-01');
  assert.equal(g[41], '2027-01-09');
});

test('monthGrid: 1일이 일요일이면 첫 칸이 1일', () => {
  const g = monthGrid(2026, 1); // 2026년 2월 1일 = 일요일
  assert.equal(g[0], '2026-02-01');
});

test('rangeLabel', () => {
  assert.equal(rangeLabel('2026-12-24', '2026-12-24'), '12월 24일 (목)');
  assert.equal(rangeLabel('2026-12-24', '2026-12-26'), '12/24 (목) – 12/26 (토)');
  assert.equal(rangeLabel('2026-12-31', '2027-01-02'), '2026/12/31 – 2027/1/2');
});
