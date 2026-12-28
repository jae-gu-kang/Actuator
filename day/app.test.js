// 화면 시험: 체험 모드에서 크롬 탭 두 개로 두 사람을 흉내 냄 — 실행: node --test day/
// puppeteer-core(저장소 루트 node_modules)와 맥용 크롬이 필요합니다.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const SHOTS = process.env.DAY_SHOTS; // 지정하면 화면 사진을 그 폴더에 저장

let puppeteer;
try { puppeteer = (await import('puppeteer-core')).default; } catch { /* 없으면 건너뜀 */ }
const skip = !puppeteer || !existsSync(CHROME) ? 'puppeteer-core 또는 크롬 없음' : false;

let server, browser, base, A, B;
const errors = [];

before(async () => {
  if (skip) return;
  server = http.createServer(async (req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(DIR, p.endsWith('/') ? p + 'index.html' : p);
    if (!file.startsWith(DIR)) { res.writeHead(403).end(); return; }
    try {
      let body = await readFile(file);
      // 실제 Firebase 설정이 들어 있어도 이 테스트는 체험 모드로만 돌린다(실제 데이터를 건드리지 않게)
      if (p === '/config.js') body = String(body).replace(/export const firebaseConfig = \{[\s\S]*?\};/, 'export const firebaseConfig = null;');
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404).end(); }
  }).listen(0);
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] }); // 뒤 탭(B)도 멈추지 않게
  const open = async () => {
    const p = await browser.newPage();
    p.setDefaultTimeout(8000);
    // 헤드리스 크롬은 가려진 탭에서 클릭·입력이 멈추므로, 누르기 전에 앞으로 가져옴
    for (const m of ['click', 'type']) {
      const orig = p[m].bind(p);
      p[m] = async (...a) => { await p.bringToFront(); return orig(...a); };
    }
    await p.setViewport({ width: 1280, height: 900 });
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const FONT = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/'; // 강의 장표와 같은 글꼴만 허용
    p.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !u.startsWith('data:') && !u.startsWith(FONT)) errors.push('외부 요청: ' + u); });
    await p.goto(base, { waitUntil: 'networkidle0' });
    await p.waitForSelector('body[data-screen="app"] .cell');
    return p;
  };
  A = await open();
  B = await open();
});
after(async () => { await browser?.close(); server?.close(); });

const count = (p, sel) => p.$$eval(sel, els => els.length);
const texts = (p, sel) => p.$$eval(sel, els => els.map(e => e.textContent));
const todayOf = p => p.evaluate(() => {
  const d = new Date(), z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
});
async function addEvent(p, { title, start, end, time = '', whoIndex }) {
  await p.click('#add-top');
  await p.waitForSelector('#ev-dialog[open]');
  await p.type('#ev-form [name=title]', title);
  await p.evaluate((s, e, t) => {
    const f = document.querySelector('#ev-form');
    if (s) f.start.value = s;
    if (e) f.end.value = e;
    f.time.value = t;
  }, start, end, time);
  if (whoIndex != null) await p.click(`#ev-who button:nth-child(${whoIndex + 1})`);
  await p.click('#ev-save');
  await p.waitForSelector('#ev-dialog:not([open])');
}
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name), fullPage: true }); };

test('처음 열면 이번 달 42칸, 오늘 표시, 체험 모드 안내', { skip }, async () => {
  const t = await todayOf(A);
  assert.equal(await count(A, '#grid .cell'), 42);
  assert.equal(await A.$eval('.cell.today', el => el.dataset.day), t);
  assert.equal(await A.$eval('.cell.sel', el => el.dataset.day), t);
  const [y, m] = t.split('-').map(Number);
  assert.equal(await A.$eval('#month-title', el => el.textContent), `${y}년 ${m}월`);
  assert.equal(await A.$eval('#month-idx', el => el.textContent), String(m).padStart(2, '0'));
  assert.match(await A.$eval('#month-en', el => el.textContent), new RegExp(`^[A-Z]+ ${y}$`));
  assert.ok(await A.$eval('.demo-bar', el => el.offsetParent !== null));
  assert.equal(await A.$eval('#signout', el => el.offsetParent), null); // 체험 모드엔 로그아웃 없음
});

test('B 탭으로 바꾸고, A가 넣은 일정이 B에게 바로 보인다', { skip }, async () => {
  await B.click('#demo-who button:nth-of-type(2)');
  assert.deepEqual(await texts(B, '#demo-who button[aria-pressed=true]'), ['B']);
  await addEvent(A, { title: '장보기', time: '18:30' });
  const t = await todayOf(A);
  assert.deepEqual(await texts(A, `.cell[data-day="${t}"] .chip`), ['18:30 장보기']);
  await B.waitForFunction(d => document.querySelector(`.cell[data-day="${d}"] .chip`), {}, t);
  assert.deepEqual(await texts(B, `.cell[data-day="${t}"] .chip`), ['18:30 장보기']);
  assert.match(await B.$eval('#panel', el => el.textContent), /장보기.*18:30 · A/);
});

test('B가 고치면 A에게 반영되고, 고친 사람이 B로 남는다', { skip }, async () => {
  const t = await todayOf(B);
  await B.click(`.cell[data-day="${t}"] .chip`);
  await B.waitForSelector('#ev-dialog[open]');
  assert.equal(await B.$eval('#ev-heading', el => el.textContent), '일정 고치기');
  await B.$eval('#ev-form [name=title]', el => { el.value = ''; });
  await B.type('#ev-form [name=title]', '마트 장보기');
  await B.click('#ev-save');
  await A.waitForFunction(d => document.querySelector(`.cell[data-day="${d}"] .chip`)?.textContent.includes('마트'), {}, t);
  await A.click(`.cell[data-day="${t}"] .chip`);
  assert.equal(await A.$eval('#ev-meta', el => el.textContent), '마지막으로 고친 사람: B');
  await A.click('#ev-cancel');
});

test('여러 날 일정은 걸친 칸마다 보이고, 함께 색으로 칠해진다', { skip }, async () => {
  const days = await A.$$eval('.cell:not(.other)', els => els.map(e => e.dataset.day));
  const [s, e] = [days[9], days[11]];
  await addEvent(A, { title: '여행', start: s, end: e, whoIndex: 2 }); // 0:A 1:B 2:함께
  for (const d of [days[9], days[10], days[11]])
    assert.ok((await texts(A, `.cell[data-day="${d}"] .chip.multi`)).includes('여행'), d);
  assert.equal((await texts(A, `.cell[data-day="${days[12]}"] .chip`)).includes('여행'), false);
  const color = await A.$eval(`.cell[data-day="${s}"] .chip.multi`, el => getComputedStyle(el).getPropertyValue('--c').trim());
  assert.equal(color, '#111111');
});

test('범례를 누르면 그 사람 일정만 숨겨진다', { skip }, async () => {
  const before = await count(A, '#grid .chip');
  await A.click('#legend button:nth-child(3)'); // 함께
  assert.equal(await count(A, '#grid .chip'), before - 3);
  await A.click('#legend button:nth-child(3)');
  assert.equal(await count(A, '#grid .chip'), before);
});

test('하루 일정이 칸에 다 안 들어가면 들어가는 만큼만 보이고 나머지는 +n개', { skip }, async () => {
  const days = await A.$$eval('.cell:not(.other)', els => els.map(e => e.dataset.day));
  const d = days[20];
  for (const n of ['하나', '둘', '셋', '넷', '다섯']) await addEvent(A, { title: n, start: d, end: d });
  const shown = await count(A, `.cell[data-day="${d}"] .chip`);
  const [more] = await texts(A, `.cell[data-day="${d}"] .more`);
  assert.ok(shown >= 1 && more, `막대 ${shown}개, 더보기 ${more}`);
  assert.equal(shown + Number(more.match(/\d+/)[0]), 5);
  // 막대와 '+n개' 가 칸 밖으로 넘치지 않음
  const fits = await A.$eval(`.cell[data-day="${d}"]`, c => [...c.querySelectorAll('.chip, .more')].every(x => x.getBoundingClientRect().bottom <= c.getBoundingClientRect().bottom + 1));
  assert.ok(fits);
  assert.equal(await A.$eval('.cell.sel', el => el.dataset.day), d); // 넣은 날이 골라져 있고, 목록에는 모두
  assert.equal(await count(A, '#panel .item'), 5);
});

test('끝 날을 시작보다 앞으로 넣으면 하루 일정으로 고쳐 저장', { skip }, async () => {
  const days = await A.$$eval('.cell:not(.other)', els => els.map(e => e.dataset.day));
  await addEvent(A, { title: '거꾸로', start: days[5], end: days[2] });
  assert.ok((await texts(A, `.cell[data-day="${days[5]}"] .chip`)).includes('거꾸로'));
  assert.equal((await texts(A, `.cell[data-day="${days[3]}"] .chip`)).includes('거꾸로'), false);
});

test('삭제는 두 번 눌러야 되고, 상대 탭에서도 사라진다', { skip }, async () => {
  const t = await todayOf(A);
  await A.click(`.cell[data-day="${t}"] .chip`);
  await A.click('#ev-delete');
  assert.equal(await A.$eval('#ev-dialog', el => el.open), true);
  assert.equal(await A.$eval('#ev-delete', el => el.textContent), '정말 삭제');
  await A.click('#ev-delete');
  await A.waitForSelector('#ev-dialog:not([open])');
  await B.waitForFunction(d => !document.querySelector(`.cell[data-day="${d}"] .chip`), {}, t);
});

test('제목은 HTML 로 해석되지 않는다', { skip }, async () => {
  const t = await todayOf(A);
  await addEvent(A, { title: '<img src=x onerror=window.__x=1>', start: t, end: t });
  assert.equal(await A.evaluate(() => window.__x), undefined);
  assert.equal(await count(A, '#grid img'), 0);
  assert.ok((await texts(A, `.cell[data-day="${t}"] .chip`)).includes('<img src=x onerror=window.__x=1>'));
});

test('달 넘기기: 다음 달·이전 달·오늘, 다른 달 칸을 누르면 그 달로', { skip }, async () => {
  const title = () => A.$eval('#month-title', el => el.textContent);
  const now = await title();
  await A.click('#next');
  assert.notEqual(await title(), now);
  await A.click('#go-today');
  assert.equal(await title(), now);
  const prevDay = await A.$eval('.cell.other', el => el.dataset.day); // 첫 줄의 지난달 칸
  await A.click(`.cell[data-day="${prevDay}"]`);
  assert.equal(await A.$eval('.cell.sel', el => el.dataset.day), prevDay);
  assert.notEqual(await title(), now);
  await A.bringToFront();
  await A.evaluate(() => document.activeElement.blur()); // 칸 밖에서 → 는 달 넘기기 (칸 안에선 날짜 이동)
  await A.keyboard.press('ArrowRight');
  assert.equal(await title(), now);
});

test('내 정보에서 이름·색을 바꾸면 범례와 상대 탭에 반영', { skip }, async () => {
  await A.click('#open-profile');
  await A.$eval('#pf-form [name=name]', el => { el.value = ''; });
  await A.type('#pf-form [name=name]', '하늘');
  await A.click('#pf-colors button:nth-child(3)');
  await A.click('#pf-form button[type=submit]');
  assert.ok((await texts(A, '#legend button')).includes('하늘 (나)'));
  await B.waitForFunction(() => [...document.querySelectorAll('#legend button')].some(b => b.textContent === '하늘'));
  await shot(A, 'desktop.png');
});

test('키보드: 칸에서 화살표로 날짜 이동, 포커스 유지, 달 경계 넘기', { skip }, async () => {
  await A.bringToFront();
  const sel = () => A.$eval('.cell.sel', el => el.dataset.day);
  const focused = () => A.evaluate(() => document.activeElement?.dataset?.day);
  await A.focus('.cell.sel');
  const d0 = await sel();
  await A.keyboard.press('ArrowRight');
  const d1 = await sel();
  assert.notEqual(d1, d0);
  assert.equal(await focused(), d1);
  await A.keyboard.press('ArrowDown');
  const d2 = await sel();
  assert.equal(new Date(d2) - new Date(d1), 7 * 864e5);
  assert.equal(await focused(), d2);
  const title = await A.$eval('#month-title', el => el.textContent);
  for (let i = 0; i < 6; i++) await A.keyboard.press('ArrowDown'); // 6주 → 반드시 다음 달
  assert.notEqual(await A.$eval('#month-title', el => el.textContent), title);
  assert.equal(await focused(), await sel());
  await A.click('#go-today');
});

test('지난달에 시작하는 여러 날 일정을 넣어도 고른 날은 이 달 안에 남는다', { skip }, async () => {
  const grid = await A.$$eval('.cell', els => els.map(e => e.dataset.day));
  const first = await A.$eval('.cell:not(.other)', el => el.dataset.day);
  if (grid[0] === first) return; // 1일이 일요일이면 앞달 칸이 없음
  const [y, m] = first.split('-').map(Number);
  const before = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, '0')}-01`; // 화면 밖 지난달 1일
  await addEvent(A, { title: '앞달부터', start: before, end: first });
  assert.equal(await A.$eval('.cell.sel', el => el.dataset.day), first);
  assert.equal(await A.$eval('.cell.sel', el => el.tabIndex), 0);
  assert.match(await A.$eval('#foot-count', el => el.textContent), /^이번 달 일정 \d\d$/);
});

test('지난달에 시작한 여러 날 일정을 이번 달에서 고쳐도 달이 바뀌지 않는다', { skip }, async () => {
  const grid = await A.$$eval('.cell', els => els.map(e => e.dataset.day));
  const first = await A.$eval('.cell:not(.other)', el => el.dataset.day);
  const title = await A.$eval('#month-title', el => el.textContent);
  if (grid[0] === first) return; // 1일이 일요일이면 앞달 칸이 없음
  await addEvent(A, { title: '걸친 일정', start: grid[0], end: first });
  await A.click('#go-today');
  await A.click(`.cell[data-day="${first}"] .num`); // 칸 가운데는 일정 막대일 수 있어 날짜 숫자를 누름
  const item = (await A.$$('#panel .item')).length;
  assert.ok(item >= 1);
  await A.evaluate(() => [...document.querySelectorAll('#panel .item')].find(b => b.textContent.includes('걸친 일정')).click());
  await A.click('#ev-save');
  assert.equal(await A.$eval('#month-title', el => el.textContent), title);
});

test('컴퓨터 화면: 스크롤 없이 한 화면에 모두 보인다', { skip }, async () => {
  for (const [w, hgt] of [[1280, 900], [1440, 760], [1024, 700]]) {
    await A.setViewport({ width: w, height: hgt });
    await A.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const r = await A.evaluate(() => ({
      sh: document.documentElement.scrollHeight, ih: innerHeight,
      sw: document.documentElement.scrollWidth, iw: innerWidth,
      foot: document.querySelector('.foot').getBoundingClientRect().bottom,
      grid: document.querySelector('.grid').getBoundingClientRect().bottom,
    }));
    assert.ok(r.sh <= r.ih && r.sw <= r.iw, `${w}×${hgt}: 문서 ${r.sw}×${r.sh}`);
    assert.ok(r.foot <= r.ih && r.grid <= r.ih, `${w}×${hgt}: 아래 줄 ${r.foot}, 달력 ${r.grid}`);
  }
  await A.setViewport({ width: 1280, height: 900 });
});

test('휴대폰 폭에서는 칸에 점, 목록은 달력 아래', { skip }, async () => {
  await A.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true }); // isMobile 바꾸면 다시 읽힘
  await A.reload({ waitUntil: 'networkidle0' });
  await A.waitForSelector('body[data-screen="app"] .cell');
  const days = await A.$$eval('.cell:not(.other)', els => els.map(e => e.dataset.day));
  await A.click(`.cell[data-day="${days[9]}"]`);
  assert.equal(await A.$eval('.chips', el => getComputedStyle(el).display), 'none');
  assert.ok(await count(A, `.cell[data-day="${days[9]}"] .dots .dot`) >= 1);
  const [cal, panel] = await A.$$eval('.cal, .panel', els => els.map(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }));
  assert.ok(panel.top >= cal.bottom);
  const overflow = await A.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 0, `가로 넘침 ${overflow}px`);
  await shot(A, 'mobile.png');
  // 여러 폰 크기에서 세로 스크롤 없이 달력·목록 머리가 모두 화면 안
  for (const [w, hgt] of [[390, 844], [375, 667], [360, 740], [430, 932]]) {
    await A.setViewport({ width: w, height: hgt, isMobile: true, hasTouch: true });
    await A.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const r = await A.evaluate(() => ({
      sh: document.documentElement.scrollHeight, ih: innerHeight,
      grid: document.querySelector('.grid').getBoundingClientRect().bottom,
      head: document.querySelector('.panel-head').getBoundingClientRect().bottom,
      panel: document.querySelector('.panel').getBoundingClientRect().bottom,
      cell: document.querySelector('.cell').getBoundingClientRect().height,
    }));
    assert.ok(r.sh <= r.ih, `${w}×${hgt}: 문서 높이 ${r.sh}`);
    assert.ok(r.grid <= r.ih && r.head <= r.ih && r.panel <= r.ih + 1, `${w}×${hgt}: ${JSON.stringify(r)}`);
    assert.ok(r.cell >= 36, `${w}×${hgt}: 칸이 너무 작음 ${r.cell}px`);
  }
  await A.setViewport({ width: 375, height: 667, isMobile: true, hasTouch: true });
  await shot(A, 'mobile-se.png');
});

test('콘솔 오류·외부 요청 없음', { skip }, () => {
  assert.deepEqual(errors, []);
});
