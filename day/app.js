import { createStore } from './store.js';
import { together, palette } from './config.js';
import { WEEK, ymd, parse, addDays, today, monthGrid, rangeLabel } from './dates.js';
import { REPEAT, expand, occurrences } from './repeat.js';
import { decodeItems, newItems } from './importer.js';
import { holidayOn } from './holidays.js';
import { lunarLabel, lunarFull, toLunar, fromLunar, LUNAR_RANGE } from './lunar.js';

// ── 작은 도우미 ─────────────────────────────────────────────────
const $ = s => document.querySelector(s);
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c); // 문자열은 글자 그대로(HTML 아님)
  return el;
}
let toastTimer;
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}
// 저장 실패 안내 — 서버 규칙에 막힌 것이면 무엇을 해야 하는지까지
const RULES_MSG = 'Firebase 보안 규칙이 예전 것이라 저장되지 않았습니다. 콘솔에서 새 규칙을 게시한 뒤 다시 해 주세요.';
function failToast(err, what = '저장하지 못했습니다') {
  console.error(err);
  if (err && err.code === 'permission-denied') toast(RULES_MSG, 8000);
  else toast(what);
}

// ── 상태 ────────────────────────────────────────────────────────
const S = {
  store: null, me: null, email: '',
  members: [], raw: [], events: [], grid: [], // raw: 저장된 그대로, events: 반복을 화면 범위로 펼친 것
  view: parse(today()), sel: today(),
  hidden: new Set(), editing: null, occ: null, maxChips: 3,
  offEv: null, offMb: null, denied: false, loaded: false,
};
// 칸에 보일 일정 막대 수 — 칸 높이에 맞춰 fitChips() 가 정함
const CHIP_H = 21, CELL_FIXED = 40;
const MONTH_EN = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

const whoOf = id => (id === 'both' ? { id, ...together }
  : S.members.find(m => m.id === id) || { id, name: '?', color: '#9a958d' });
const show = screen => { document.body.dataset.screen = screen; };

function eventsOn(day) {
  return S.events
    .filter(e => e.start <= day && e.end >= day && !S.hidden.has(e.who))
    .sort((a, b) => {
      const la = a.start !== a.end, lb = b.start !== b.end;
      if (la !== lb) return la ? -1 : 1;              // 여러 날 일정 먼저
      if (la && a.start !== b.start) return a.start < b.start ? -1 : 1;
      if ((a.time || '') !== (b.time || '')) return (a.time || '') < (b.time || '') ? -1 : 1; // 종일 → 이른 시간
      return a.title.localeCompare(b.title, 'ko');
    });
}

// ── 시작 ────────────────────────────────────────────────────────
async function boot() {
  try {
    S.store = await createStore();
  } catch (err) {
    console.error(err);
    $('#loading').innerHTML = '';
    $('#loading').append(h('p', {}, '달력을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.'));
    return;
  }
  document.body.dataset.mode = S.store.mode;
  wireStatic();
  S.store.onAuth(onAuth);
}

function onAuth(a) {
  if (S.offMb) S.offMb();
  if (S.offEv) S.offEv();
  S.offMb = S.offEv = null;
  if (a.status === 'out') { show('login'); return; }
  S.me = a.uid; S.email = a.email || ''; S.denied = false;
  show('app');
  S.offMb = S.store.watchMembers(ms => {
    S.members = ms;
    if (S.store.mode === 'firebase' && !S.denied && !ms.some(m => m.id === S.me) && !$('#pf-dialog').open) openProfile(true);
    render();
  }, onStoreError);
  watchMonth();
}

function onStoreError(err) {
  console.error(err);
  if (err && err.code === 'permission-denied') {
    S.denied = true; pfRequired = false;
    document.querySelectorAll('dialog[open]').forEach(d => d.close()); // 안내 화면을 가리지 않게
    $('#denied-email').textContent = S.email;
    show('denied');
  } else {
    toast('연결에 문제가 있습니다. 잠시 뒤 다시 시도해 주세요.');
  }
}

function watchMonth() {
  if (S.offEv) S.offEv();
  S.grid = monthGrid(S.view.getFullYear(), S.view.getMonth());
  S.raw = S.events = [];
  S.offEv = S.store.watchEvents(S.grid[0], S.grid[41], evs => {
    S.raw = evs; S.events = expand(evs, S.grid[0], S.grid[41]); render();
    if (!S.loaded) { S.loaded = true; checkImport(); } // 처음 받은 뒤에 (겹치는지 보려고)
  }, onStoreError);
  render();
}

function goMonth(delta, selectDay) {
  S.view = new Date(S.view.getFullYear(), S.view.getMonth() + delta, 1);
  const t = today(), ym = t.slice(0, 7);
  const viewYm = `${S.view.getFullYear()}-${String(S.view.getMonth() + 1).padStart(2, '0')}`;
  S.sel = selectDay || (ym === viewYm ? t : `${viewYm}-01`);
  watchMonth();
}

// ── 그리기 ──────────────────────────────────────────────────────
function render() {
  if (!S.grid.length) return;
  const y = S.view.getFullYear(), m = S.view.getMonth();
  $('#month-title').textContent = `${y}년 ${m + 1}월`;
  $('#month-idx').textContent = String(m + 1).padStart(2, '0');
  $('#month-en').textContent = `${MONTH_EN[m]} ${y}`;
  const ym = S.grid[15].slice(0, 7);
  const n = S.events.filter(e => e.start <= ym + '-31' && e.end >= ym + '-01' && !S.hidden.has(e.who)).length;
  $('#foot-count').textContent = `이번 달 일정 ${String(n).padStart(2, '0')}`;
  renderDemoWho();
  renderLegend();
  renderGrid();
  renderPanel();
  renderSoon();
  if ($('#an-dialog').open) renderAnnivs();
}

function renderDemoWho() {
  if (S.store.mode !== 'local') return;
  $('#demo-who').replaceChildren(h('span', { class: 'muted' }, '지금 보는 사람:'),
    ...S.members.map(m => h('button', {
      type: 'button', style: `--c:${m.color}`, 'aria-pressed': String(m.id === S.me),
      onclick: () => S.store.setDemoUser(m.id),
    }, h('span', { class: 'dot' }), m.name)));
}

function renderLegend() {
  const all = [...S.members, { id: 'both', ...together }];
  $('#legend').replaceChildren(...all.map(m => h('button', {
    type: 'button', style: `--c:${m.color}`, 'aria-pressed': String(!S.hidden.has(m.id)),
    title: S.hidden.has(m.id) ? '보이기' : '숨기기',
    onclick: () => { S.hidden.has(m.id) ? S.hidden.delete(m.id) : S.hidden.add(m.id); render(); },
  }, h('span', { class: 'dot' }), m.name + (m.id === S.me ? ' (나)' : ''))));
}

function renderGrid() {
  const t = today(), month = S.view.getMonth();
  const hadFocus = $('#grid').contains(document.activeElement); // 다시 그려도 키보드 위치 유지
  $('#grid').replaceChildren(...S.grid.map((day, i) => {
    const d = parse(day), evs = eventsOn(day), hol = holidayOn(day), lunar = lunarLabel(day);
    const cls = ['cell', d.getMonth() !== month && 'other', day === t && 'today', day === S.sel && 'sel',
      i % 7 === 0 && 'sun', i % 7 === 6 && 'sat', hol && 'hol'].filter(Boolean).join(' ');
    // 다 못 넣으면 한 줄은 '+n개' 몫
    const shown = evs.length > S.maxChips ? Math.max(0, S.maxChips - 1) : evs.length;
    const chips = evs.slice(0, shown).map(e => h('span', {
      class: 'chip' + (e.start !== e.end ? ' multi' : ''), style: `--c:${whoOf(e.who).color}`,
      title: e.title, onclick: ev => { ev.stopPropagation(); openEvent(e); },
    }, (e.time ? e.time + ' ' : '') + e.title));
    if (evs.length > shown) chips.push(h('span', { class: 'more' }, `+${evs.length - shown}개`));
    const label = `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일${hol ? ', ' + hol : ''}, 일정 ${evs.length}개`;
    return h('div', {
      class: cls, tabindex: day === S.sel ? '0' : '-1', 'aria-label': label,
      'aria-current': day === t ? 'date' : null, dataset: { day },
      onclick: () => pickDay(day),
      onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickDay(day); } },
    },
    h('span', { class: 'top' },
      h('span', { class: 'num' }, String(d.getDate())),
      hol ? h('span', { class: 'hol-name' }, hol) : null,
      lunar ? h('span', { class: 'lunar' }, lunar) : null),
    h('span', { class: 'chips' }, chips),
    h('span', { class: 'dots' }, evs.slice(0, 4).map(e => h('span', { class: 'dot', style: `--c:${whoOf(e.who).color}` }))));
  }));
  if (hadFocus) $('#grid .cell.sel')?.focus();
}

// 다른 달 날짜면 그 달로 넘어가서 고름
function selectDay(day) {
  const viewYm = S.grid[15].slice(0, 7);
  if (day.slice(0, 7) !== viewYm) { goMonth(day < S.grid[15] ? -1 : 1, day); return; }
  S.sel = day;
  render();
}

// 칸 높이가 바뀌면(창 크기·회전) 막대 수를 다시 셈
function fitChips() {
  const cell = $('#grid .cell');
  if (!cell) return;
  const n = Math.max(1, Math.floor((cell.clientHeight - CELL_FIXED) / CHIP_H));
  if (n !== S.maxChips) { S.maxChips = n; renderGrid(); }
}

function pickDay(day) {
  if (day === S.sel) { openEvent(null, day); return; } // 고른 날을 한 번 더 누르면 추가
  selectDay(day);
}

function renderPanel() {
  const evs = eventsOn(S.sel);
  const list = evs.length
    ? h('ul', {}, evs.map(e => {
      const w = whoOf(e.who);
      const when = [e.start !== e.end ? rangeLabel(e.start, e.end) : '', e.time || (e.start === e.end ? '종일' : ''),
        REPEAT[e.repeat] || ''].filter(Boolean).join(' · ');
      return h('li', {}, h('button', { type: 'button', class: 'item', style: `--c:${w.color}`, onclick: () => openEvent(e) },
        h('span', { class: 't' }, e.title),
        h('span', { class: 'm' }, `${when} · ${w.name}`),
        e.memo ? h('span', { class: 'memo' }, e.memo) : null));
    }))
    : h('p', { class: 'empty' }, '일정이 없습니다.');
  const hol = holidayOn(S.sel), sub = [hol, lunarFull(S.sel)].filter(Boolean).join(' · ');
  $('#panel').replaceChildren(
    h('div', { class: 'panel-head' },
      h('div', { class: 'ttl' },
        h('h2', {}, rangeLabel(S.sel, S.sel)),
        sub ? h('p', { class: 'sub' + (hol ? ' hol' : '') }, sub) : null),
      h('button', { type: 'button', class: 'btn small', onclick: () => openEvent(null, S.sel) }, '+ 추가')),
    h('div', { class: 'list' }, list));
}

// ── 일정 대화상자 ───────────────────────────────────────────────
const evForm = () => $('#ev-form').elements; // form.title·form.name 은 폼 자체 속성이라 elements 로
// 반복을 고르면 '반복 끝' 칸을, 매년(음력)이면 음력 월·일 칸도 보임
function syncRepeat() {
  const f = evForm();
  $('#until-wrap').hidden = !REPEAT[f.repeat.value];
  $('#lunar-wrap').hidden = f.repeat.value !== 'lunar';
  if (f.repeat.value === 'lunar') lunarFromStart();
}
// 날짜 칸(양력) → 음력 월·일 칸
function lunarFromStart() {
  const f = evForm(), l = toLunar(f.start.value);
  if (!l) { $('#lunar-hint').textContent = `음력은 ${LUNAR_RANGE[0].slice(0, 4)}~2049년 날짜만 바꿀 수 있습니다`; return; }
  f.lmonth.value = String(l.m); f.lday.value = String(l.d);
  $('#lunar-hint').textContent = `양력 ${f.start.value.slice(0, 4)}년 ${rangeLabel(f.start.value, f.start.value)}`
    + ` — 해마다 음력 ${l.m}월 ${l.d}일에 반복${l.leap ? ' (올해는 윤달)' : ''}`;
}
// 음력 월·일 칸 → 날짜 칸(그 음력 해의 양력 날짜, 30일이 없으면 29일)
function startFromLunar() {
  const f = evForm(), m = Number(f.lmonth.value), d = Number(f.lday.value);
  const ly = (toLunar(f.start.value) || { y: new Date().getFullYear() }).y;
  const s = fromLunar(ly, m, d) || (d === 30 ? fromLunar(ly, m, 29) : null);
  if (!s) { $('#lunar-hint').textContent = '그 해에는 없는 음력 날짜입니다'; return; }
  const len = f.end.value && f.end.value >= f.start.value ? dayDiff(f.start.value, f.end.value) : 0;
  f.start.value = s; f.end.value = ymd(addDays(parse(s), len));
  lunarFromStart();
}
let evWho = null;
function renderWhoPicker() {
  const opts = [...S.members, { id: 'both', ...together }];
  $('#ev-who').replaceChildren(...opts.map(m => h('button', {
    type: 'button', style: `--c:${m.color}`, 'aria-pressed': String(m.id === evWho),
    onclick: () => { evWho = m.id; renderWhoPicker(); },
  }, h('span', { class: 'dot' }), m.name)));
}

function openEvent(occ, day, preset = {}) {
  // 반복 일정의 한 날을 눌러도 고치는 건 저장된 원래 일정(반복 전체)
  const e = occ ? S.raw.find(x => x.id === occ.id) || occ : null;
  S.editing = e; S.occ = occ && e && REPEAT[e.repeat] ? occ.start : null;
  $('#ev-form').reset();
  const f = evForm();
  f.title.value = e ? e.title : '';
  f.start.value = e ? e.start : day;
  f.end.value = e ? e.end : day;
  f.time.value = e ? e.time || '' : '';
  f.memo.value = e ? e.memo || '' : '';
  f.repeat.value = e && REPEAT[e.repeat] ? e.repeat : preset.repeat || '';
  f.until.value = e ? e.until || '' : '';
  syncRepeat();
  evWho = e ? e.who : S.me;
  renderWhoPicker();
  $('#ev-heading').textContent = e ? '일정 고치기' : '일정 추가';
  const by = e && e.by ? S.members.find(m => m.id === e.by) : null;
  const series = !!S.occ;
  $('#ev-meta').replaceChildren(...[
    series ? `${REPEAT[e.repeat]} 반복 일정 · 처음 ${rangeLabel(e.start, e.start)} · 고치면 반복 전체가 바뀝니다` : '',
    by ? `마지막으로 고친 사람: ${by.name}` : '',
  ].filter(Boolean).map(t => h('span', {}, t)));
  const del = $('#ev-delete');
  del.hidden = !e; del.textContent = series ? '반복 전체 삭제' : '삭제'; delete del.dataset.armed;
  const skip = $('#ev-skip');
  skip.hidden = !series; skip.textContent = series ? `이 날만 삭제 (${rangeLabel(S.occ, S.occ)})` : '';
  $('#ev-dialog').showModal();
  if (!e) f.title.focus();
}

function saveEvent(ev) {
  ev.preventDefault();
  const f = evForm();
  const data = {
    title: f.title.value.trim(), start: f.start.value, end: f.end.value || f.start.value,
    time: f.time.value || '', who: evWho, memo: f.memo.value.trim(),
  };
  if (!data.title) { f.title.focus(); return; }
  if (data.end < data.start) data.end = data.start;
  const editing = !!S.editing;
  if (f.repeat.value === 'lunar' && !toLunar(data.start)) {
    // 음력 표 밖이면 반복이 안 되므로 저장하지 않음 (생일은 태어난 해 말고 올해 날짜로)
    toast(`음력 반복은 ${LUNAR_RANGE[0].slice(0, 4)}~2049년 날짜로 넣어 주세요 (올해 양력 날짜로)`);
    f.start.focus();
    return;
  }
  if (REPEAT[f.repeat.value]) {
    data.repeat = f.repeat.value;
    data.until = f.until.value && f.until.value < data.start ? data.start : f.until.value || '';
  } else if (editing && S.editing.repeat) {
    Object.assign(data, { repeat: '', until: '', skip: [] }); // 반복을 끔
  }
  // 기다리지 않음: 화면엔 바로 반영되고, 오프라인이면 서버 확인은 다시 연결될 때 옴
  (editing ? S.store.update(S.editing.id, data) : S.store.add(data))
    .catch(err => failToast(err));
  $('#ev-dialog').close();
  const ym = S.grid[15].slice(0, 7);
  if (!expand([data], ym + '-01', ym + '-31').length) {
    // 이 달에 하루도 안 보이는 일정이면 그 날이 있는 달로 이동 (반복이면 오늘 뒤로 처음 돌아오는 날)
    const go = (REPEAT[data.repeat] && occurrences(data, today(), ymd(addDays(parse(today()), ANNIV_HORIZON)))[0]?.start) || data.start;
    const d = parse(go);
    goMonth((d.getFullYear() - S.view.getFullYear()) * 12 + d.getMonth() - S.view.getMonth(), go);
  } else if (!editing) { S.sel = data.start < ym + '-01' ? ym + '-01' : data.start; render(); } // 고른 날은 이 달 안으로
  toast(editing ? '고쳤습니다' : '추가했습니다');
}

// 반복 일정에서 이 날만 빼기 (원래 일정의 skip 목록에 더함)
function skipOccurrence() {
  const e = S.editing;
  S.store.update(e.id, { skip: [...new Set([...(e.skip || []), S.occ])].sort() })
    .catch(err => { console.error(err); toast('삭제하지 못했습니다'); });
  $('#ev-dialog').close();
  toast('이 날만 삭제했습니다');
}

function deleteEvent() {
  const del = $('#ev-delete');
  if (!del.dataset.armed) { del.dataset.armed = '1'; del.textContent = S.occ ? '정말 전체 삭제' : '정말 삭제'; return; } // 두 번 눌러야 삭제
  S.store.remove(S.editing.id).catch(err => { console.error(err); toast('삭제하지 못했습니다'); });
  $('#ev-dialog').close();
  toast('삭제했습니다');
}

// ── 기념일 · 생일 모아보기 ───────────────────────────────────────
const dayDiff = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const ANNIV_HORIZON = 1500; // 2월 29일 기념일도 잡히게 4년 남짓 앞까지 봄
function annivRow(e, next, onclick) {
  const n = next ? dayDiff(today(), next.start) : null;
  const kind = e.repeat === 'lunar' ? lunarFull(e.start) : REPEAT[e.repeat] || '한 번';
  const when = rangeLabel((next || e).start, (next || e).start);
  const kids = [
    h('span', { class: 'dday' + (n != null && n <= 0 ? ' today' : '') }, n == null ? '' : n <= 0 ? '오늘' : `D-${n}`),
    h('span', { class: 't' }, e.title),
    h('span', { class: 'm' }, `${when} · ${kind} · ${whoOf(e.who).name}`),
  ];
  return h('li', {}, onclick ? h('button', { type: 'button', onclick }, kids) : h('div', {}, kids));
}
// 매년 · 매년(음력) 반복을 오늘 뒤로 처음 돌아오는 날 순서로 [{ e, next }]
function upcomingAnnivs(days = ANNIV_HORIZON) {
  const t = today(), horizon = ymd(addDays(parse(t), days));
  return S.raw.filter(e => e.repeat === 'yearly' || e.repeat === 'lunar')
    .map(e => ({ e, next: occurrences(e, t, horizon)[0] })).filter(x => x.next)
    .sort((a, b) => (a.next.start < b.next.start ? -1 : a.next.start > b.next.start ? 1 : a.e.title.localeCompare(b.e.title, 'ko')));
}

// 맨 위 띠: 7일 안에 돌아오는 기념일 (닫으면 이 기기에서 오늘 하루 숨김)
const SOON_DAYS = 7, K_SOON = 'day.soonHidden';
function renderSoon() {
  const rows = upcomingAnnivs(SOON_DAYS);
  let hiddenOn = null;
  try { hiddenOn = localStorage.getItem(K_SOON); } catch { /* 사생활 모드 등 */ }
  $('#soon').hidden = !rows.length || hiddenOn === today();
  $('#soon-list').replaceChildren(...rows.map(({ e, next }) => {
    const n = dayDiff(today(), next.start);
    return h('button', { type: 'button', class: 'soon-item', title: rangeLabel(next.start, next.start), onclick: () => openEvent(next) },
      h('span', { class: 'dday' }, n <= 0 ? '오늘' : `D-${n}`),
      h('span', { class: 't' }, e.title),
      h('span', { class: 'm' }, rangeLabel(next.start, next.start)));
  }));
}

function renderAnnivs() {
  const rows = upcomingAnnivs();
  $('#an-list').replaceChildren(...(rows.length
    ? rows.map(({ e, next }) => annivRow(e, next, () => { $('#an-dialog').close(); openEvent(next); }))
    : [h('li', {}, h('span', { class: 'empty' }, '아직 없습니다. 일정을 넣을 때 반복을 「매년」이나 「매년(음력)」으로 고르면 여기에 모입니다.'))]));
}
function openAnnivs() { renderAnnivs(); $('#an-dialog').showModal(); }

// ── 가져오기 링크 (#add=…) ───────────────────────────────────────
let importing = [];
function checkImport() {
  if (!location.hash.startsWith('#add=') || !S.loaded || S.denied || document.body.dataset.screen !== 'app') return;
  const open = document.querySelector('dialog[open]');
  if (open) { open.addEventListener('close', checkImport, { once: true }); return; } // 처음 이름 정하기 등이 끝난 뒤
  const items = decodeItems(location.hash);
  history.replaceState(null, '', location.pathname + location.search); // 주소에서 지움
  if (!items.length) { toast('가져올 일정을 읽지 못했습니다'); return; }
  importing = newItems(items, S.raw);
  if (!importing.length) { toast('이미 모두 들어 있습니다'); return; }
  const dup = items.length - importing.length;
  $('#im-intro').textContent = `${importing.length}개를 「${together.name}」 일정으로 넣습니다.` + (dup ? ` 이미 있는 ${dup}개는 뺐습니다.` : '');
  $('#im-list').replaceChildren(...importing.map(e => annivRow(e, occurrences(e, today(), ymd(addDays(parse(today()), ANNIV_HORIZON)))[0])));
  $('#im-dialog').showModal();
}
async function doImport() {
  const list = importing;
  importing = [];
  $('#im-dialog').close();
  toast(`${list.length}개를 넣는 중…`, 60000);
  // 다 끝난 뒤에 결과를 알림 (서버가 거절하면 화면에 잠깐 보였다가 사라지므로)
  const res = await Promise.allSettled(list.map(({ repeat, until, ...rest }) =>
    S.store.add(repeat ? { ...rest, repeat, until } : rest)));
  const bad = res.filter(r => r.status === 'rejected');
  if (!bad.length) { toast(`${list.length}개를 넣었습니다`); return; }
  const denied = bad.find(r => r.reason && r.reason.code === 'permission-denied');
  if (denied) { failToast(denied.reason); return; }
  failToast(bad[0].reason, `${list.length}개 중 ${bad.length}개를 넣지 못했습니다`);
}

// ── 내 정보 대화상자 ─────────────────────────────────────────────
let pfColor = null, pfRequired = false;
function renderSwatches() {
  $('#pf-colors').replaceChildren(...palette.map(c => h('button', {
    type: 'button', style: `--c:${c}`, 'aria-label': c, 'aria-pressed': String(c === pfColor),
    onclick: () => { pfColor = c; renderSwatches(); },
  })));
}
function openProfile(required = false) {
  pfRequired = required;
  const mine = S.members.find(m => m.id === S.me);
  const taken = S.members.filter(m => m.id !== S.me).map(m => m.color);
  pfColor = mine ? mine.color : palette.find(c => !taken.includes(c)) || palette[0];
  $('#pf-form').elements.name.value = mine ? mine.name : '';
  $('#pf-intro').textContent = required ? '처음 오셨네요. 달력에 보일 이름과 색을 정해 주세요.' : '';
  $('#pf-cancel').hidden = required;
  renderSwatches();
  $('#pf-dialog').showModal();
}
function saveProfile(ev) {
  ev.preventDefault();
  const name = $('#pf-form').elements.name.value.trim();
  if (!name) return;
  const isNew = !S.members.some(m => m.id === S.me);
  S.store.saveMe({ name, color: pfColor }, isNew).catch(err => { console.error(err); toast('저장하지 못했습니다'); });
  pfRequired = false;
  $('#pf-dialog').close();
}

// ── 고정 배선 ───────────────────────────────────────────────────
function wireStatic() {
  $('#weekdays').replaceChildren(...WEEK.map(w => h('div', {}, w)));
  $('#prev').onclick = () => goMonth(-1);
  $('#next').onclick = () => goMonth(1);
  $('#go-today').onclick = () => { S.view = parse(today()); goMonth(0, today()); };
  $('#add-top').onclick = () => openEvent(null, S.sel);
  $('#open-profile').onclick = () => openProfile(false);
  $('#open-annivs').onclick = openAnnivs;
  $('#soon-close').onclick = () => {
    try { localStorage.setItem(K_SOON, today()); } catch { /* 저장 못 해도 지금은 숨김 */ }
    $('#soon').hidden = true;
    fitChips();
  };
  $('#an-close').onclick = () => $('#an-dialog').close();
  $('#an-add').onclick = () => { $('#an-dialog').close(); openEvent(null, S.sel, { repeat: 'yearly' }); };
  $('#im-ok').onclick = doImport;
  $('#im-cancel').onclick = () => { importing = []; $('#im-dialog').close(); };
  window.addEventListener('hashchange', checkImport);
  $('#signin').onclick = () => S.store.signIn().catch(err => {
    if (err && err.code !== 'auth/popup-closed-by-user') { console.error(err); toast('로그인하지 못했습니다'); }
  });
  $('#signout').onclick = $('#signout2').onclick = () => S.store.signOut().catch(err => {
    console.error(err);
    toast(err && err.code === 'day/pending-writes'
      ? '아직 서버에 보내지 못한 일정이 있어요. 인터넷에 연결된 뒤 다시 로그아웃해 주세요.'
      : '로그아웃하지 못했습니다');
  });

  $('#ev-form').addEventListener('submit', saveEvent);
  const f = evForm();
  f.start.addEventListener('change', () => {
    if (!f.end.value || f.end.value < f.start.value) f.end.value = f.start.value;
    if (f.repeat.value === 'lunar') lunarFromStart();
  });
  f.lmonth.replaceChildren(...Array.from({ length: 12 }, (_, i) => h('option', { value: i + 1 }, `${i + 1}월`)));
  f.lday.replaceChildren(...Array.from({ length: 30 }, (_, i) => h('option', { value: i + 1 }, `${i + 1}일`)));
  f.lmonth.addEventListener('change', startFromLunar);
  f.lday.addEventListener('change', startFromLunar);
  $('#ev-cancel').onclick = () => $('#ev-dialog').close();
  $('#ev-delete').onclick = deleteEvent;
  $('#ev-skip').onclick = skipOccurrence;
  f.repeat.addEventListener('change', syncRepeat);

  $('#pf-form').addEventListener('submit', saveProfile);
  $('#pf-cancel').onclick = () => $('#pf-dialog').close();
  $('#pf-dialog').addEventListener('cancel', e => { if (pfRequired) e.preventDefault(); });

  // 키보드: 달력 칸에서는 화살표로 날짜 이동, 그 밖에서는 ← → 로 달 넘기기
  $('#grid').addEventListener('keydown', e => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step || !e.target.closest('.cell')) return;
    e.preventDefault(); e.stopPropagation();
    selectDay(ymd(addDays(parse(S.sel), step)));
    $('#grid .cell.sel')?.focus();
  });
  document.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') goMonth(-1);
    if (e.key === 'ArrowRight') goMonth(1);
  });
  new ResizeObserver(fitChips).observe($('#grid'));
  // 휴대폰: 좌우로 밀어 달 넘기기
  let x0 = null, y0 = null;
  const grid = $('#grid');
  grid.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  grid.addEventListener('touchend', e => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 50) goMonth(dx < 0 ? 1 : -1);
  });
}

// 자정을 넘겨 다시 볼 때 '오늘' 표시가 맞게
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.grid.length) render(); });

boot();
