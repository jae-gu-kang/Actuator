// 반복 일정 펼치기 — 저장은 한 번, 달력에는 범위 안의 날마다 펼쳐 보여 줌
// 일정 필드: repeat('weekly' | 'monthly' | 'yearly' | 'lunar'), until(반복 끝 'YYYY-MM-DD', 비우면 계속),
//           skip(이 날만 지운 반복 날짜 목록)
import { ymd, parse, addDays } from './dates.js';
import { toLunar, fromLunar } from './lunar.js';

export const REPEAT = { weekly: '매주', monthly: '매월', yearly: '매년', lunar: '매년(음력)' };

const diff = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const monthsBetween = (a, b) => (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();

// 일정 하나를 [from, to] 와 겹치는 날들로 펼침. 반복이 아니면 겹칠 때 그대로 하나.
export function occurrences(e, from, to) {
  if (!REPEAT[e.repeat]) return e.start <= to && e.end >= from ? [e] : [];
  const len = diff(e.start, e.end);
  const lo = ymd(addDays(parse(from), -len));          // 이 날 이후에 시작해야 범위에 걸침
  const hi = e.until && e.until < to ? e.until : to;   // 이 날까지 시작한 것만
  const skip = new Set(e.skip || []);
  const out = [];
  const push = s => {
    if (s < e.start || s < lo || s > hi || skip.has(s)) return;
    out.push({ ...e, start: s, end: ymd(addDays(parse(s), len)), base: e.start });
  };
  const b = parse(e.start);

  if (e.repeat === 'weekly') {
    for (let k = Math.max(0, Math.ceil(diff(e.start, lo) / 7)); ; k++) {
      const s = ymd(addDays(b, 7 * k));
      if (s > hi) break;
      push(s);
    }
  } else if (e.repeat === 'monthly' || e.repeat === 'yearly') {
    const step = e.repeat === 'monthly' ? 1 : 12;
    for (let k = Math.max(0, Math.floor(monthsBetween(b, parse(lo)) / step)); ; k++) {
      const m = b.getMonth() + step * k;
      if (ymd(new Date(b.getFullYear(), m, 1)) > hi) break;
      const d = new Date(b.getFullYear(), m, b.getDate());
      if (d.getDate() === b.getDate()) push(ymd(d));    // 31일·2월 29일이 없는 달은 건너뜀
    }
  } else if (e.repeat === 'lunar') {
    const l = toLunar(e.start);
    if (!l) { push(e.start); return out; }             // 음력 표 밖이면 첫날만
    for (let y = Math.max(l.y, Number(lo.slice(0, 4)) - 1); y <= Number(hi.slice(0, 4)); y++) {
      // 첫해는 넣은 날 그대로(윤달일 수 있음), 다음 해부터는 평달 같은 날 — 30일이 없는 해엔 29일
      const s = y === l.y ? e.start : fromLunar(y, l.m, l.d) || (l.d === 30 ? fromLunar(y, l.m, 29) : null);
      if (s) push(s);
    }
  }
  return out;
}

export const expand = (evs, from, to) => evs.flatMap(e => occurrences(e, from, to));
