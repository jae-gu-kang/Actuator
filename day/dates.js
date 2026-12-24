// 날짜는 모두 현지 시간 기준 'YYYY-MM-DD' 문자열로 다룹니다.
// (toISOString 은 UTC 라 한국 시간 자정 무렵 하루가 밀리므로 쓰지 않음)
export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const pad = n => String(n).padStart(2, '0');

export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const today = () => ymd(new Date());

// 그 달을 덮는 일요일 시작 6주(42칸)
export function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const start = addDays(first, -first.getDay());
  return Array.from({ length: 42 }, (_, i) => ymd(addDays(start, i)));
}

const wd = s => WEEK[parse(s).getDay()];
export function rangeLabel(start, end) {
  const a = parse(start), b = parse(end);
  if (start === end) return `${a.getMonth() + 1}월 ${a.getDate()}일 (${wd(start)})`;
  if (a.getFullYear() === b.getFullYear())
    return `${a.getMonth() + 1}/${a.getDate()} (${wd(start)}) – ${b.getMonth() + 1}/${b.getDate()} (${wd(end)})`;
  return `${a.getFullYear()}/${a.getMonth() + 1}/${a.getDate()} – ${b.getFullYear()}/${b.getMonth() + 1}/${b.getDate()}`;
}
