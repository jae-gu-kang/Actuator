// 가져오기 링크(#add=…) 단위 테스트 — 실행: node --test day/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeItems, decodeItems, newItems } from './importer.js';

const items = [
  { title: '갑 생일', start: '2026-03-04', repeat: 'yearly' },
  { title: '을 생일', start: '2026-09-25', repeat: 'lunar' },
];

test('한글 제목도 링크로 갔다가 그대로 돌아온다', () => {
  const hash = '#add=' + encodeItems(items);
  assert.match(hash, /^#add=[A-Za-z0-9_-]+$/);              // 주소에 그대로 쓸 수 있는 글자만
  assert.deepEqual(decodeItems(hash).map(e => [e.title, e.start, e.repeat]), items.map(e => [e.title, e.start, e.repeat]));
});

test('돌아온 일정은 저장 모양을 다 갖춘다 (종일 · 함께 · 메모 없음)', () => {
  const [e] = decodeItems('#add=' + encodeItems(items));
  assert.deepEqual(e, { title: '갑 생일', start: '2026-03-04', end: '2026-03-04', time: '', who: 'both', memo: '', repeat: 'yearly', until: '' });
});

test('잘못된 항목은 버리고, 망가진 링크는 빈 목록', () => {
  const bad = encodeItems([{ title: '', start: '2026-01-01' }, { title: 'x', start: '26-1-1' },
    { title: 'y'.repeat(101), start: '2026-01-01' }, { title: '좋음', start: '2026-01-01', repeat: 'hourly' },
    { title: '<b>', start: '2026-01-01', who: 'someone' }]);
  assert.deepEqual(decodeItems('#add=' + bad).map(e => [e.title, e.repeat, e.who]), [['좋음', '', 'both'], ['<b>', '', 'both']]);
  assert.deepEqual(decodeItems('#add=%%%'), []);
  assert.deepEqual(decodeItems('#add='), []);
  assert.deepEqual(decodeItems('#other=1'), []);
  assert.deepEqual(decodeItems(''), []);
});

test('없는 날짜(2월 30일 · 13월)는 버림', () => {
  const got = decodeItems('#add=' + encodeItems([{ title: 'a', start: '2026-02-30' }, { title: 'b', start: '2026-13-01' },
    { title: 'c', start: '2026-02-28', end: '2026-02-31' }]));
  assert.deepEqual(got.map(e => [e.title, e.end]), [['c', '2026-02-28']]);
});

test('긴 링크도 만들 수 있다 (한글 메모 100개)', () => {
  const big = Array.from({ length: 100 }, (_, i) => ({ title: '생일 ' + i, start: '2026-01-01', memo: '가'.repeat(500) }));
  assert.equal(decodeItems('#add=' + encodeItems(big)).length, 100);
});

test('한 번에 최대 100개', () => {
  const many = Array.from({ length: 150 }, (_, i) => ({ title: 't' + i, start: '2026-01-01' }));
  assert.equal(decodeItems('#add=' + encodeItems(many)).length, 100);
});

test('이미 있는 일정(같은 제목·첫날·반복)은 다시 넣지 않는다', () => {
  const got = decodeItems('#add=' + encodeItems(items));
  const existing = [{ id: '1', title: '갑 생일', start: '2026-03-04', end: '2026-03-04', repeat: 'yearly' }];
  assert.deepEqual(newItems(got, existing).map(e => e.title), ['을 생일']);
  assert.deepEqual(newItems(got, []).length, 2);
});
