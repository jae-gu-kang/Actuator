// 한국 공휴일 (관공서의 공휴일에 관한 규정 기준)
// 해마다 같은 규칙으로 계산하고, 음력 날(설·부처님오신날·추석)은 lunar.js 표로 바꿉니다.
// 선거일·임시공휴일은 그때그때 정해지므로 EXTRA 에 손으로 더해 주세요.
import { ymd, parse, addDays } from './dates.js';
import { fromLunar } from './lunar.js';

// 해마다 따로 정해지는 날 (선거일 · 임시공휴일)
export const EXTRA = {
  '2022-03-09': '대통령 선거', '2022-06-01': '지방선거', '2023-10-02': '임시공휴일',
  '2024-04-10': '국회의원 선거', '2024-10-01': '임시공휴일',
  '2025-01-27': '임시공휴일', '2025-06-03': '대통령 선거',
  '2026-06-03': '지방선거',
  '2028-04-12': '국회의원 선거',
};

// rule: 대체공휴일이 생기는 경우 — 'weekend' 토·일요일과 겹칠 때, 'sunday' 일요일과 겹칠 때(설·추석), null 없음
// since: 대체공휴일 규칙이 그 날에 적용되기 시작한 해
function fixedOf(y) {
  const d = md => `${y}-${md}`;
  return [
    { day: d('01-01'), name: '신정', rule: null },
    { day: d('03-01'), name: '삼일절', rule: 'weekend', since: 2021 },
    y <= 2005 && { day: d('04-05'), name: '식목일', rule: null },
    y >= 2026 && { day: d('05-01'), name: '노동절', rule: 'weekend', since: 2026 },
    { day: d('05-05'), name: '어린이날', rule: 'weekend', since: 2014 },
    { day: d('06-06'), name: '현충일', rule: null },
    (y <= 2007 || y >= 2026) && { day: d('07-17'), name: '제헌절', rule: 'weekend', since: 2026 },
    { day: d('08-15'), name: '광복절', rule: 'weekend', since: 2021 },
    { day: d('10-03'), name: '개천절', rule: 'weekend', since: 2021 },
    y >= 2013 && { day: d('10-09'), name: '한글날', rule: 'weekend', since: 2021 },
    { day: d('12-25'), name: '성탄절', rule: 'weekend', since: 2023 },
  ].filter(Boolean);
}

function lunarOf(y) {
  const out = [];
  const three = (center, name) => {
    if (!center) return;
    for (const k of [-1, 0, 1]) out.push({ day: ymd(addDays(parse(center), k)), name, rule: 'sunday', since: 2014 });
  };
  three(fromLunar(y, 1, 1), '설날');
  const buddha = fromLunar(y, 4, 8);
  if (buddha) out.push({ day: buddha, name: '부처님오신날', rule: 'weekend', since: 2023 });
  three(fromLunar(y, 8, 15), '추석');
  return out;
}

const cache = new Map();
// 그해 공휴일 { 'YYYY-MM-DD': '이름' } (같은 날 둘이면 '어린이날 · 부처님오신날')
export function holidaysOf(y) {
  if (cache.has(y)) return cache.get(y);
  const base = [...fixedOf(y), ...lunarOf(y)];
  const map = {};
  const add = (day, name) => { map[day] = map[day] ? `${map[day]} · ${name}` : name; };
  base.forEach(h => add(h.day, h.name));
  for (const [day, name] of Object.entries(EXTRA)) if (day.startsWith(y + '-')) add(day, name);

  // 대체공휴일: 겹친 날 다음의 첫 번째 평일(토·일·공휴일이 아닌 날)
  const byDay = new Map();
  base.forEach(h => byDay.set(h.day, [...(byDay.get(h.day) || []), h]));
  for (const day of [...byDay.keys()].sort()) {
    const hs = byDay.get(day), dow = parse(day).getDay();
    const ok = h => h.rule && y >= h.since;
    const hit = h => ok(h) && (dow === 0 || (h.rule === 'weekend' && dow === 6));
    let lost = hs.filter(hit).length;
    const rest = hs.filter(h => !hit(h));
    if (rest.length > 1 && rest.some(ok)) lost += rest.length - 1; // 평일에 공휴일끼리 겹침
    let t = parse(day);
    for (let i = 0; i < lost; i++) {
      do t = addDays(t, 1); while (t.getDay() === 0 || t.getDay() === 6 || map[ymd(t)]);
      add(ymd(t), '대체공휴일');
    }
  }
  cache.set(y, map);
  return map;
}

// 그날 공휴일 이름, 아니면 ''
export function holidayOn(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) return '';
  return holidaysOf(Number(day.slice(0, 4)))[day] || '';
}
