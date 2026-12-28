// 가져오기 링크: jaegukang.com/day/#add=… 로 여러 일정을 한꺼번에 넣음
// '#' 뒤는 서버로 가지 않으므로, 이름·날짜가 저장소나 서버 기록에 남지 않습니다.
// 열면 무엇을 넣을지 보여 주고, 누른 뒤에야 넣습니다.
import { REPEAT } from './repeat.js';
import { ymd, parse } from './dates.js';

const MAX = 100;
// 모양뿐 아니라 실제로 있는 날짜인지도 (2026-02-30 같은 것은 버림)
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(parse(s)) === s;

function toB64url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192)); // 한꺼번에 펼치면 길 때 넘침
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const fromB64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

// [{ title, start, end?, time?, repeat?, who?, memo? }] → 링크 꼬리
export function encodeItems(items) {
  return toB64url(new TextEncoder().encode(JSON.stringify(items)));
}

// '#add=…' → 저장할 모양의 일정 목록 (잘못된 것은 버림)
export function decodeItems(hash) {
  const m = /^#add=([A-Za-z0-9_-]+)$/.exec(hash || '');
  if (!m) return [];
  let list;
  try { list = JSON.parse(new TextDecoder().decode(fromB64url(m[1]))); } catch { return []; }
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const x of list) {
    if (out.length >= MAX) break;
    if (!x || typeof x.title !== 'string') continue;
    const title = x.title.trim();
    if (!title || title.length > 100 || !isDate(x.start)) continue;
    const end = isDate(x.end) && x.end >= x.start ? x.end : x.start;
    const time = typeof x.time === 'string' && /^\d{2}:\d{2}$/.test(x.time) ? x.time : '';
    const memo = typeof x.memo === 'string' ? x.memo.slice(0, 500) : '';
    out.push({ title, start: x.start, end, time, who: 'both', memo,
      repeat: REPEAT[x.repeat] ? x.repeat : '', until: '' });
  }
  return out;
}

// 이미 있는 것(같은 제목 · 첫날 · 반복)은 빼고
export function newItems(items, existing) {
  const key = e => `${e.title}\u0000${e.start}\u0000${e.repeat || ''}`;
  const have = new Set(existing.map(key));
  return items.filter(e => !have.has(key(e)));
}
