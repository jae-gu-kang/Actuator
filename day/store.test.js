// 체험 모드 저장소 단위 테스트 — 실행: node --test day/
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// 브라우저 저장소 흉내
function memStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
    clear: () => m.clear(),
  };
}
globalThis.localStorage = memStorage();
globalThis.sessionStorage = memStorage();
const winListeners = {};
globalThis.window = { addEventListener: (t, f) => ((winListeners[t] ||= []).push(f)) };

const { createStore } = await import('./store.js');

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

const ev = (o = {}) => ({ title: '저녁', start: '2026-12-24', end: '2026-12-24', time: '', who: 'both', memo: '', ...o });

test('설정을 null 로 주면 체험 모드', async () => {
  const s = await createStore(null);
  assert.equal(s.mode, 'local');
});

test('기본 두 사람이 있고, 처음 보는 사람은 a', async () => {
  const s = await createStore(null);
  let members, auth;
  s.watchMembers(m => (members = m));
  s.onAuth(a => (auth = a));
  assert.deepEqual(members.map(m => m.id), ['a', 'b']);
  assert.deepEqual(auth, { status: 'in', uid: 'a' });
});

test('추가·수정·삭제가 구독자에게 바로 전달되고 작성자가 기록된다', async () => {
  const s = await createStore(null);
  let got = [];
  s.watchEvents('2026-11-29', '2027-01-09', e => (got = e));
  await s.add(ev());
  assert.equal(got.length, 1);
  assert.equal(got[0].title, '저녁');
  assert.equal(got[0].by, 'a');
  assert.ok(got[0].id);

  s.setDemoUser('b');
  await s.update(got[0].id, { title: '외식' });
  assert.equal(got[0].title, '외식');
  assert.equal(got[0].by, 'b');

  await s.remove(got[0].id);
  assert.equal(got.length, 0);
});

test('화면 범위와 겹치는 일정만 받는다 (여러 날 일정 포함)', async () => {
  const s = await createStore(null);
  await s.add(ev({ title: '이전', start: '2026-11-01', end: '2026-11-02' }));
  await s.add(ev({ title: '걸침', start: '2026-11-27', end: '2026-12-02' }));
  await s.add(ev({ title: '안', start: '2026-12-10', end: '2026-12-10' }));
  await s.add(ev({ title: '이후', start: '2027-02-01', end: '2027-02-01' }));
  let got = [];
  s.watchEvents('2026-11-29', '2027-01-09', e => (got = e));
  assert.deepEqual(got.map(e => e.title).sort(), ['걸침', '안']);
});

test('반복 일정은 범위 밖에서 시작했어도 받는다 (펼치기는 화면이 함)', async () => {
  const s = await createStore(null);
  await s.add(ev({ title: '매주', start: '2026-01-06', end: '2026-01-06', repeat: 'weekly' }));
  await s.add(ev({ title: '그냥', start: '2026-01-06', end: '2026-01-06' }));
  let got = [];
  s.watchEvents('2026-11-29', '2027-01-09', e => (got = e));
  assert.deepEqual(got.map(e => e.title), ['매주']);
  assert.equal(got[0].start, '2026-01-06');
});

test('이 날만 빼기: update 로 skip 목록만 바꿔도 나머지는 그대로', async () => {
  const s = await createStore(null);
  await s.add(ev({ repeat: 'weekly' }));
  let got = [];
  s.watchEvents('2026-11-29', '2027-01-09', e => (got = e));
  await s.update(got[0].id, { skip: ['2026-12-31'] });
  assert.deepEqual(got[0].skip, ['2026-12-31']);
  assert.equal(got[0].repeat, 'weekly');
  assert.equal(got[0].title, '저녁');
});

test('구독을 끊으면 더는 전달되지 않는다', async () => {
  const s = await createStore(null);
  let calls = 0;
  const off = s.watchEvents('2026-12-01', '2026-12-31', () => calls++);
  off();
  await s.add(ev());
  assert.equal(calls, 1);
});

test('내 이름·색 저장은 지금 보는 사람에게만 적용', async () => {
  const s = await createStore(null);
  let members;
  s.watchMembers(m => (members = m));
  s.setDemoUser('b');
  await s.saveMe({ name: '민', color: '#2e9d6b' });
  assert.equal(members.find(m => m.id === 'b').name, '민');
  assert.equal(members.find(m => m.id === 'a').name, 'A');
});

test('다른 탭에서 바뀌면(storage 이벤트) 다시 읽는다', async () => {
  const s = await createStore(null);
  let got = [];
  s.watchEvents('2026-12-01', '2026-12-31', e => (got = e));
  localStorage.setItem('day.events', JSON.stringify([{ id: 'x', ...ev() }]));
  winListeners.storage.forEach(f => f({ key: 'day.events' }));
  assert.equal(got.length, 1);
});
