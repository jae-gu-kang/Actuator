import { createStore } from './store.js';
import { together, palette } from './config.js';
import { WEEK, ymd, parse, addDays, today, monthGrid, rangeLabel } from './dates.js';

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
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
}

// ── 상태 ────────────────────────────────────────────────────────
const S = {
  store: null, me: null, email: '',
  members: [], events: [], grid: [],
  view: parse(today()), sel: today(),
  hidden: new Set(), editing: null, maxChips: 3,
  offEv: null, offMb: null, denied: false,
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
  S.events = [];
  S.offEv = S.store.watchEvents(S.grid[0], S.grid[41], evs => { S.events = evs; render(); }, onStoreError);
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
    const d = parse(day), evs = eventsOn(day);
    const cls = ['cell', d.getMonth() !== month && 'other', day === t && 'today', day === S.sel && 'sel',
      i % 7 === 0 && 'sun', i % 7 === 6 && 'sat'].filter(Boolean).join(' ');
    // 다 못 넣으면 한 줄은 '+n개' 몫
    const shown = evs.length > S.maxChips ? Math.max(0, S.maxChips - 1) : evs.length;
    const chips = evs.slice(0, shown).map(e => h('span', {
      class: 'chip' + (e.start !== e.end ? ' multi' : ''), style: `--c:${whoOf(e.who).color}`,
      title: e.title, onclick: ev => { ev.stopPropagation(); openEvent(e); },
    }, (e.time ? e.time + ' ' : '') + e.title));
    if (evs.length > shown) chips.push(h('span', { class: 'more' }, `+${evs.length - shown}개`));
    const label = `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일, 일정 ${evs.length}개`;
    return h('div', {
      class: cls, tabindex: day === S.sel ? '0' : '-1', 'aria-label': label,
      'aria-current': day === t ? 'date' : null, dataset: { day },
      onclick: () => pickDay(day),
      onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickDay(day); } },
    },
    h('span', { class: 'num' }, String(d.getDate())),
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
      const when = [e.start !== e.end ? rangeLabel(e.start, e.end) : '', e.time || (e.start === e.end ? '종일' : '')]
        .filter(Boolean).join(' · ');
      return h('li', {}, h('button', { type: 'button', class: 'item', style: `--c:${w.color}`, onclick: () => openEvent(e) },
        h('span', { class: 't' }, e.title),
        h('span', { class: 'm' }, `${when} · ${w.name}`),
        e.memo ? h('span', { class: 'memo' }, e.memo) : null));
    }))
    : h('p', { class: 'empty' }, '일정이 없습니다.');
  $('#panel').replaceChildren(
    h('div', { class: 'panel-head' },
      h('h2', {}, rangeLabel(S.sel, S.sel)),
      h('button', { type: 'button', class: 'btn small', onclick: () => openEvent(null, S.sel) }, '+ 추가')),
    h('div', { class: 'list' }, list));
}

// ── 일정 대화상자 ───────────────────────────────────────────────
const evForm = () => $('#ev-form').elements; // form.title·form.name 은 폼 자체 속성이라 elements 로
let evWho = null;
function renderWhoPicker() {
  const opts = [...S.members, { id: 'both', ...together }];
  $('#ev-who').replaceChildren(...opts.map(m => h('button', {
    type: 'button', style: `--c:${m.color}`, 'aria-pressed': String(m.id === evWho),
    onclick: () => { evWho = m.id; renderWhoPicker(); },
  }, h('span', { class: 'dot' }), m.name)));
}

function openEvent(e, day) {
  S.editing = e;
  $('#ev-form').reset();
  const f = evForm();
  f.title.value = e ? e.title : '';
  f.start.value = e ? e.start : day;
  f.end.value = e ? e.end : day;
  f.time.value = e ? e.time || '' : '';
  f.memo.value = e ? e.memo || '' : '';
  evWho = e ? e.who : S.me;
  renderWhoPicker();
  $('#ev-heading').textContent = e ? '일정 고치기' : '일정 추가';
  const by = e && e.by ? S.members.find(m => m.id === e.by) : null;
  $('#ev-meta').textContent = by ? `마지막으로 고친 사람: ${by.name}` : '';
  const del = $('#ev-delete');
  del.hidden = !e; del.textContent = '삭제'; delete del.dataset.armed;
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
  // 기다리지 않음: 화면엔 바로 반영되고, 오프라인이면 서버 확인은 다시 연결될 때 옴
  (editing ? S.store.update(S.editing.id, data) : S.store.add(data))
    .catch(err => { console.error(err); toast('저장하지 못했습니다'); });
  $('#ev-dialog').close();
  const ym = S.grid[15].slice(0, 7);
  if (data.end < ym + '-01' || data.start > ym + '-31') {
    // 이 달과 겹치지 않는 날로 넣었으면 그 달로 이동
    const d = parse(data.start);
    goMonth((d.getFullYear() - S.view.getFullYear()) * 12 + d.getMonth() - S.view.getMonth(), data.start);
  } else if (!editing) { S.sel = data.start < ym + '-01' ? ym + '-01' : data.start; render(); } // 고른 날은 이 달 안으로
  toast(editing ? '고쳤습니다' : '추가했습니다');
}

function deleteEvent() {
  const del = $('#ev-delete');
  if (!del.dataset.armed) { del.dataset.armed = '1'; del.textContent = '정말 삭제'; return; } // 두 번 눌러야 삭제
  S.store.remove(S.editing.id).catch(err => { console.error(err); toast('삭제하지 못했습니다'); });
  $('#ev-dialog').close();
  toast('삭제했습니다');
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
  f.start.addEventListener('change', () => { if (!f.end.value || f.end.value < f.start.value) f.end.value = f.start.value; });
  $('#ev-cancel').onclick = () => $('#ev-dialog').close();
  $('#ev-delete').onclick = deleteEvent;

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
