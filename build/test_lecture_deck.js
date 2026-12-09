#!/usr/bin/env node
/* Verification of lecture/index.html (「비행제어 개론」 신입사원 교육 장표)
 *
 * 발표 중에 실제로 일어나는 조작을 재현한다: → 로 단계 · 장 넘기기, ← 로 되돌리기,
 * 키 자동 반복, 대본(N), 폰 대본(?script), 슬라이더 · 버튼 조작, 인쇄 · 모션감소.
 *
 *   node build/test_lecture_deck.js [경로]
 *
 * 종료 코드: 0 = 통과, 1 = 장표에 결함, 2 = 테스트 자체가 깨짐 */
const puppeteer = require('puppeteer-core');
const path = require('path');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FILE = 'file://' + path.resolve(process.argv[2] ||
  path.join(__dirname, '..', 'lecture', 'index.html'));
const SLIDES = 60;   /* 퀴즈 간지 6장 포함 */
const PAGES = 54;    /* 쪽 번호 = 퀴즈 간지 제외 */
const PLAN = 120 * 60;                 /* 강의 120분 (휴식 3분 × 2 · 질의응답 포함) */

const results = [];
function rec(name, pass, detail){
  results.push({ name, pass, detail: detail || '' });
  console.log((pass ? '  \x1b[32mPASS\x1b[0m ' : '  \x1b[31mFAIL\x1b[0m ') + name + (detail ? ('  — ' + detail) : ''));
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* [장, 클릭] — 클릭 = data-keys 로 정한 → 횟수. 원래 단계(자동 포함)는 __deck.sub() */
const pos = page => page.evaluate(() => [window.__deck.cur(), window.__deck.step()]);
const sub = page => page.evaluate(() => window.__deck.sub());
/* 외부 글꼴 · QR 라이브러리를 못 받는 환경의 잡음은 장표 결함이 아니다 */
const netNoise = /net::ERR_|Failed to load resource/i;

/* 등장 모션이 끝날 때까지 기다린다 (무한 반복 모션은 제외) */
async function settle(page, i){
  await page.waitForFunction(n => {
    const sl = document.querySelectorAll('.slide')[n];
    return [...sl.getAnimations({ subtree: true })].every(a =>
      a.playState !== 'running' || a.effect.getTiming().iterations === Infinity);
  }, { timeout: 15000 }, i);
  await sleep(80);
}

/* 한 장씩 마지막 단계까지 열고 잰다:
 * (1) 무대(1920×1080) 밖으로 나간 요소
 * (2) 다 나온 뒤에도 투명한 [data-a] · [data-step] 요소 (기하 검사는 opacity 를 못 본다)
 *     — data-until 로 일부러 거둔 요소, display:none 인 시나리오 묶음은 제외 */
async function sweep(page, tag){
  let hidMax = 0, hidWhere = '', seenAll = 0, overWorst = 0, overWhere = '';
  for(let i = 0; i < SLIDES; i++){
    await page.evaluate(n => window.__deck.goTo(n, true), i);
    await settle(page, i);
    const r = await page.evaluate(n => {
      const sl = document.querySelectorAll('.slide')[n], box = sl.getBoundingClientRect();
      let worst = 0, who = '', hid = 0, seen = 0, hidWho = '';
      sl.querySelectorAll('[data-a],[data-step]').forEach(el => {
        if(el.closest('[data-until].off') || el.closest('aside.note')) return;
        const cs = getComputedStyle(el);
        if(cs.display === 'none' || el.closest('[style*="display: none"]')) return;
        seen++;
        /* 조상까지 곱한 실제 불투명도 */
        let op = 1; for(let e = el; e && e !== sl; e = e.parentElement) op *= parseFloat(getComputedStyle(e).opacity);
        if(op < .5 && !el.closest('.faded')){ hid++; hidWho = el.tagName + '.' + (el.getAttribute('class') || '') + '[' + (el.getAttribute('data-step') || '') + ']'; }
      });
      sl.querySelectorAll('*').forEach(el => {
        if(el.closest('svg') && el.tagName.toLowerCase() !== 'svg') return;
        if(el.closest('aside.note') || el.closest('.marquee .track')) return;
        const b = el.getBoundingClientRect();
        if(!b.width && !b.height) return;
        const d = Math.max(b.bottom - box.bottom, b.right - box.right, box.top - b.top, box.left - b.left);
        if(d > worst){ worst = d; who = el.tagName + '.' + (el.getAttribute('class') || '').slice(0, 30); }
      });
      return { worst: Math.round(worst), who, hid, seen, hidWho };
    }, i);
    if(r.worst > overWorst){ overWorst = r.worst; overWhere = (i + 1) + '장 ' + r.who; }
    seenAll += r.seen;
    if(r.hid > hidMax){ hidMax = r.hid; hidWhere = (i + 1) + '장 ' + r.hidWho; }
  }
  rec(tag + ' 모든 장이 무대 안에 배치', overWorst <= 2, overWorst > 2 ? ('+' + overWorst + 'px @' + overWhere) : '');
  rec(tag + ' 마지막 단계에서 모든 요소가 보임', hidMax === 0 && seenAll > 400,
      hidMax ? (hidMax + '개 안 보임 @' + hidWhere) : (seenAll + '개 요소 확인'));
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
    args: ['--allow-file-access-from-files', '--force-device-scale-factor=1'] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    const errs = [];
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    page.on('console', m => { if(m.type() === 'error' && !netNoise.test(m.text())) errs.push('console: ' + m.text()); });
    await page.goto(FILE + '?nointro', { waitUntil: 'networkidle2' });
    await sleep(500);

    const total = await page.$$eval('.slide', n => n.length);
    rec('슬라이드 ' + SLIDES + '장', total === SLIDES, 'found ' + total);
    if(total !== SLIDES){ console.error('\nSLIDES 상수를 맞추세요.'); process.exitCode = 1; return; }
    rec('표지: 120분 · 페이지 수 = 퀴즈 간지를 뺀 장 수', await page.$eval('.s-title .kicker', (e, n) => e.textContent.includes('120분') && e.textContent.includes(n + '페이지'), PAGES));
    rec('시작 시 활성 1장 · 0단계', (await page.$$eval('.slide.active', n => n.length)) === 1 && (await pos(page)).join() === '0,0');

    /* ── 교안과 1:1: P01–P44 가 순서대로 한 번씩 ── */
    const idx = await page.$$eval('.slide .sec-head .idx', n => n.map(e => e.textContent));
    const pages = idx.filter(s => /^P\d\d$/.test(s));
    const want = [...Array(44)].map((_, i) => 'P' + String(i + 1).padStart(2, '0')).filter(p => p !== 'P01');
    rec('교안 페이지 P02–P44 순서대로 (P01 = 표지)', JSON.stringify(pages) === JSON.stringify(want), pages.length + '개');

    /* ── 계획 시간 = 120분 · 모든 장에 대본 ── */
    const plan = await page.evaluate(() => window.__deck.planTotal);
    rec('대본 계획 시간 합계 120분', plan === PLAN, (plan / 60) + '분');
    const noNote = await page.$$eval('.slide', ss => ss.map((s, i) => s.querySelector('aside.note p') ? -1 : i + 1).filter(i => i > 0));
    rec('모든 장에 대본이 있음', noNote.length === 0, noNote.join(','));
    /* 단계마다 대본 문단: data-at 의 최댓값이 그 장의 단계 수를 넘지 않는다 */
    const atBad = await page.evaluate(() => [...document.querySelectorAll('.slide')].map((s, i) => {
      const mx = window.__deck.maxSub(i), ats = [...s.querySelectorAll('aside.note p[data-at]')].map(p => +p.getAttribute('data-at'));
      return ats.some(a => a > mx) ? i + 1 : 0; }).filter(Boolean));
    rec('대본 단계 표시가 실제 단계 안에 있음', atBad.length === 0, atBad.join(','));
    /* 클릭 단계: 번호 목록 · 분류 카드가 있는 장 = 항목이 처음 강조되는 단계마다 (세 질문은 여는 화면으로 옮김),
       번호 목록이 없는 장 = 1–2번. 클릭마다 그 순간 읽을 대본 문단이 있어야 한다 */
    const keyBad = await page.evaluate(() => [...document.querySelectorAll('.slide')].map((s, i) => {
      const ks = (s.getAttribute('data-keys') || '').split(',').filter(Boolean).map(Number);
      const ats = [...s.querySelectorAll('aside.note p[data-at]')].map(p => +p.getAttribute('data-at'));
      const isNum = c => /^(Q?\d{1,2})$/.test(c.textContent.trim()) && (c.tagName === 'I' || c.classList.contains('n'));
      /* 번호 항목 + 분류 카드(.card[data-hot], 예: P03 항법 · 유도 · 제어) */
      const items = [...s.querySelectorAll('[data-hot],[data-step]')].filter(e => !e.closest('aside') && ([...e.children].some(isNum) || (e.classList.contains('card') && e.hasAttribute('data-hot'))));
      const first = [...new Set(items.map(e => e.hasAttribute('data-hot') ? Math.min(...e.getAttribute('data-hot').split(',').map(Number)) : +e.getAttribute('data-step')))].sort((a, b) => a - b);
      const okN = (s.hasAttribute('data-once') || s.hasAttribute('data-auto-ms')) ? ks.length === 0 : first.length ? ks.join() === first.join() : ks.length <= 2;
      return (!okN || ks.some(k => ats.indexOf(k) < 0) || (window.__deck.maxSub(i) && !s.hasAttribute('data-keys'))) ? i + 1 + ':' + ks + '/' + first : 0; }).filter(Boolean));
    rec('클릭 단계: 번호 항목마다 · 그 밖의 장은 1–2번 · 클릭마다 대본 문단', keyBad.length === 0, keyBad.join(' '));

    /* ── → 로 끝까지: 단계를 다 보인 뒤에만 다음 장 ── */
    const steps = await page.evaluate(() => [...document.querySelectorAll('.slide')].map((_, i) => window.__deck.maxStep(i)));
    const presses = steps.reduce((a, b) => a + b + 1, 0) - 1;
    let ok = true, prev = [0, 0], bad = '', ms0;
    for(let k = 0; k < presses; k++){
      await page.keyboard.press('ArrowRight'); await sleep(12);
      const p = await pos(page);
      const exp = prev[1] < steps[prev[0]] ? [prev[0], prev[1] + 1] : [prev[0] + 1, 0];
      if(p.join() !== exp.join()){ ok = false; bad = 'press ' + k + ' got ' + p + ' want ' + exp; break; }
      prev = p;
    }
    rec('→ ' + presses + '번 = 모든 클릭 후 다음 장 (클릭 ' + steps.reduce((a, b) => a + b, 0) + '번)', ok && prev[0] === SLIDES - 1, bad || ('끝 ' + prev));
    await page.keyboard.press('ArrowRight'); await sleep(40);
    rec('마지막에서 더 안 넘어감', (await pos(page)).join() === [SLIDES - 1, steps[SLIDES - 1]].join());

    /* ── ← : 단계를 하나씩 거두고, 0단계에서 ← 는 이전 장의 마지막 단계로 ── */
    await page.evaluate(() => window.__deck.goTo(9)); await sleep(60);
    await page.keyboard.press('ArrowLeft'); await sleep(60);
    rec('0단계에서 ← = 이전 장의 마지막 클릭', (await pos(page)).join() === [8, steps[8]].join() && (await sub(page)) === await page.evaluate(() => window.__deck.maxSub(8)), String(await pos(page)));
    await page.keyboard.press('ArrowLeft'); await sleep(60);
    const back = await page.evaluate(() => { const s = document.querySelectorAll('.slide')[8], ks = s.getAttribute('data-keys').split(',').map(Number);
      return { v: window.__deck.step(), st: window.__deck.sub(), want: ks[ks.length - 1] - 1,
        hid: [...s.querySelectorAll('[data-step]')].filter(e => +e.getAttribute('data-step') > ks[ks.length - 1] - 1).every(e => !e.classList.contains('on')) }; });
    rec('← = 클릭 하나 거둠 (그 클릭 앞 단계까지 그대로)', back.v === steps[8] - 1 && back.st === back.want, JSON.stringify(back));
    rec('거둔 단계의 요소는 다시 숨음', back.hid);

    /* 쪽 번호(P번호)로 장 위치 찾기 — 퀴즈 간지가 끼어 있어 위치 ≠ 쪽 번호 */
    const ip = P => page.evaluate(P => [...document.querySelectorAll('.slide')].findIndex(s => { const e = s.querySelector('.sec-head .idx'); return e && e.textContent === P; }), P);
    /* ── 클릭 사이 단계는 저절로 이어서 나온다 (P41: 클릭 2 · 3 → 1 은 자동) ── */
    await page.evaluate(n => window.__deck.goTo(n), await ip('P41')); await sleep(60);
    const a0 = await sub(page); await sleep(700 + 400);
    const a1 = await sub(page), v1 = (await pos(page))[1];
    await page.keyboard.press('ArrowRight'); await sleep(60);
    const a2 = await sub(page);
    rec('자동 진행: 들어오면 1 단계가 저절로, → 는 클릭 단계 2', a0 === 0 && a1 === 1 && v1 === 0 && a2 === 2, [a0, a1, v1, a2].join());

    /* ── 순환 강조: 그림이 다 나오면 단계 강조가 다음 클릭 전까지 돈다 · 떠나면 멈춤 ── */
    const loopIdx = await page.evaluate(() => [...document.querySelectorAll('.slide')].map((s, i) => s.hasAttribute('data-loop') ? i : -1).filter(i => i >= 0));
    let loopBad = [];
    for(const li of loopIdx){
      await page.evaluate(n => window.__deck.goTo(n, true), li); await sleep(50);
      const seen = new Set(), ms = await page.evaluate(n => +document.querySelectorAll('.slide')[n].getAttribute('data-loop-ms'), li);
      const n = await page.evaluate(n => Math.max(...[...document.querySelectorAll('.slide')[n].querySelectorAll('[data-cs]')].flatMap(e => e.getAttribute('data-cs').split(' ').map(Number))), li);
      for(let k = 0; k < n + 1; k++){
        seen.add(await page.evaluate(n => [...document.querySelectorAll('.slide')[n].querySelectorAll('.cy')].map(e => e.getAttribute('data-cs')).join('|'), li));
        await sleep(ms);
      }
      const one = await page.evaluate(n => document.querySelectorAll('.slide')[n].querySelectorAll('.cy').length > 0, li);
      if(seen.size < n || !one) loopBad.push((li + 1) + ':' + seen.size + '/' + n);
    }
    const lastLoop = loopIdx[loopIdx.length - 1];
    await page.evaluate(n => window.__deck.goTo(n + 1), lastLoop); await sleep(ms0 = 1300);
    const stopped = await page.evaluate(() => document.querySelectorAll('.cy').length === 0);
    rec('순환 강조: ' + loopIdx.length + '장에서 단계가 차례로 돌고, 장을 떠나면 멈춤', loopIdx.length >= 10 && loopBad.length === 0 && stopped, loopBad.join(' ') + (stopped ? '' : ' 떠난 뒤에도 .cy'));
    const lateIdx = await page.evaluate(() => [...document.querySelectorAll('.slide')].findIndex(s => +s.getAttribute('data-loop') > 1));
    await page.evaluate(n => window.__deck.goTo(n), lateIdx); await sleep(60);
    const preLoop = await page.evaluate(() => document.querySelectorAll('.slide.active .cy').length === 0);
    /* data-loop="0" (P03 아래 GNC 고리) 은 들어오자마자 돌고, 위 카드는 클릭으로만 강조 */
    await page.evaluate(() => window.__deck.goTo(2)); await sleep(80);
    const p03 = await page.evaluate(() => { const s = document.querySelectorAll('.slide')[2];
      return { cy: s.querySelectorAll('.cy').length, cardCy: s.querySelectorAll('.card.cy').length, hot: s.querySelectorAll('.card.hot').length }; });
    await page.keyboard.press('ArrowRight'); await sleep(80);
    const p03b = await page.evaluate(() => [...document.querySelectorAll('.slide')[2].querySelectorAll('.card.hot .no')].map(e => e.textContent).join());
    rec('순환 강조: 그림이 다 나오기 전에는 돌지 않음 · P03 고리는 처음부터 · 카드는 클릭', preLoop && p03.cy > 0 && p03.cardCy === 0 && p03.hot === 0 && /NAVIGATION/.test(p03b), JSON.stringify(p03) + p03b);
    const s21 = await ip('P24');   /* P24: 클릭 1 · 2 → 단계 2 · 3, 4 는 자동 */
    await page.evaluate(n => window.__deck.goTo(n), s21); await sleep(60);
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await sleep(60);
    const b0 = await sub(page); await sleep(1100 + 400);
    const b1 = await sub(page);
    rec('자동 진행: 마지막 클릭 뒤 남은 단계가 이어서 (30장 P24 클릭 2 → 3 · 4)', b0 === 3 && b1 === 4, b0 + ' → ' + b1);

    /* ── 클릭 없는 장(data-keys=""): 모든 단계가 저절로 나오고, → 한 번이면 다음 장 ── */
    await page.evaluate(() => window.__deck.goTo(6)); await sleep(700 + 1100 * 4 + 400);
    const z0 = await sub(page), zk = await page.evaluate(() => window.__deck.maxStep(6));
    await page.keyboard.press('ArrowRight'); await sleep(60);
    rec('클릭 없는 장: 자동으로 끝까지, → 는 다음 장 (P04)', zk === 0 && z0 === 5 && (await pos(page)).join() === '7,0', zk + ' · ' + z0 + ' · ' + (await pos(page)));

    /* ── 한 번에 나오는 장(data-once): 들어오자마자 모든 단계, → 는 다음 장 (13장 P10) ── */
    const i10 = await ip('P10');
    await page.evaluate(n => window.__deck.goTo(n), i10); await sleep(80);
    const o0 = await page.evaluate(n => [window.__deck.sub(), window.__deck.maxSub(n), window.__deck.maxStep(n), document.querySelectorAll('.slide').length && [...document.querySelectorAll('.slide[data-once]')].length], i10);
    await page.keyboard.press('ArrowRight'); await sleep(60);
    rec('한 번에 나오는 장: 들어오자마자 끝 단계, 클릭 0, → 는 다음 장 (P10 · 16장)', o0[0] === o0[1] && o0[1] > 0 && o0[2] === 0 && o0[3] === 16 && (await pos(page)).join() === (i10 + 1) + ',0', o0.join() + ' · ' + (await pos(page)));

    /* ── 오른쪽 위 탭: 누르면 그 부분의 첫 장으로 (다음 · 이전 장 넘김은 일어나지 않음) ── */
    {
      const want = await page.evaluate(() => {
        const sl = [...document.querySelectorAll('section.slide')];
        return [0, 1, 2, 3, 4].map(k => sl.findIndex(s => s.getAttribute('data-sec') === String(k)));
      });
      const got = [];
      await page.evaluate(() => window.__deck.goTo(12)); await sleep(300);
      for(const k of [3, 1, 4, 0, 2]){
        const box = await page.evaluate(k => {
          const li = document.querySelectorAll('section.slide')[window.__deck.cur()].querySelector('.rail li[data-sec-go="' + k + '"]');
          const r = li.getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2};
        }, k);
        await page.mouse.click(box.x, box.y); await sleep(250);
        got[k] = await page.evaluate(() => window.__deck.cur());
      }
      rec('오른쪽 위 탭: 도입 · 시스템 · 제어법칙 · 검증 · 정리의 첫 장으로', JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) + ' / ' + JSON.stringify(want));
    }

    /* ── 키를 누르고 있어도 한 단계만 ── */
    await page.evaluate(() => window.__deck.goTo(8)); await sleep(60);
    await page.keyboard.down('ArrowRight'); await sleep(40);
    for(let i = 0; i < 5; i++){ await page.keyboard.down('ArrowRight', { autoRepeat: true }); await sleep(25); }
    await page.keyboard.up('ArrowRight'); await sleep(60);
    rec('키를 누르고 있어도 클릭 하나만', (await pos(page)).join() === '8,1', String(await pos(page)));
    for(const k of ['Space', 'PageDown', 'Enter']){
      await page.evaluate(() => window.__deck.goTo(8)); await sleep(40);
      await page.keyboard.press(k); await sleep(40);
      rec(k + ' 도 클릭 하나 전진', (await pos(page)).join() === '8,1');
    }

    /* ── 리모컨 · 화면 가리기 ── */
    await page.keyboard.press('KeyB'); await sleep(60);
    await page.keyboard.press('PageDown'); await sleep(60);
    rec('화면 가리기(B): 넘기기 키는 화면만 되돌림', await page.evaluate(() => getComputedStyle(document.getElementById('blackout')).display === 'none') && (await pos(page)).join() === '8,1');
    const f5 = await page.evaluate(() => { const e = new KeyboardEvent('keydown', { key: 'F5', bubbles: true, cancelable: true }); document.dispatchEvent(e); return e.defaultPrevented; });
    rec('F5: 새로 고침 대신 전체 화면', f5);

    /* ── 쪽 번호 · 단계 점 ── */
    const foots = await page.$$eval('.slide', (ss, P) => { let k = 0; return ss.map(s => { const q = s.classList.contains('quiz'), r = s.querySelector('.foot .r'); if(!q) k++;
      return !r || r.textContent === (q ? 'QUIZ ' + s.getAttribute('data-quiz') + ' / 6' : String(k).padStart(2, '0') + ' / ' + P); }); }, PAGES);
    rec('쪽 번호가 실제 순서와 일치 (퀴즈 간지는 QUIZ n / 6, 번호에서 빠짐)', foots.every(Boolean));
    const pips = await page.evaluate(() => [...document.querySelectorAll('.slide')].every((s, i) => { const p = s.querySelector('.foot .pips'); return !p || p.children.length === window.__deck.maxStep(i); }));
    rec('바닥줄 점 수 = 클릭 수', pips);

    /* ── 대본(N): 지금 단계 문단을 밝힌다 ── */
    await page.evaluate(() => window.__deck.goTo(1)); await sleep(60);
    await page.keyboard.press('KeyN'); await sleep(80);
    await page.keyboard.press('ArrowRight'); await sleep(80);
    const nt = await page.evaluate(() => ({ on: getComputedStyle(document.getElementById('notes')).display === 'block',
      now: [...document.querySelectorAll('#notes .txt p.now')].map(p => p.getAttribute('data-at')), top: document.querySelector('#notes .top').textContent }));
    const ck = await page.$$eval('#notes .txt p.now .ck', n => n.map(e => e.textContent));
    rec('대본(N): 지금 단계 문단 · 클릭 표시 · 계획 시간', nt.on && nt.now.join() === '1' && ck.join() === '클릭 1' && /클릭 1 \/ 3/.test(nt.top) && /120:00/.test(nt.top), JSON.stringify(nt) + ck);
    await page.keyboard.press('KeyN'); await sleep(40);

    /* ── 인터랙티브: 슬라이더 · 버튼이 계산을 다시 한다 ── */
    const slideOf = id => page.evaluate(id => [...document.querySelectorAll('.slide')].indexOf(document.querySelector(id).closest('.slide')), id);
    async function slide(id, value){
      await page.evaluate((id, v) => { const i = document.querySelector(id); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, id, value);
      await sleep(60);
    }
    let s = await slideOf('#p24-kp'); await page.evaluate(n => window.__deck.goTo(n, true), s); await sleep(200);
    const d0 = await page.$eval('#p24-svg g[data-step="4"] path', p => p.getAttribute('d'));
    await slide('#p24-ki', 0);
    const pid = await page.evaluate(() => ({ d: document.querySelector('#p24-svg g[data-step="4"] path').getAttribute('d'), rd: document.querySelector('#p24-rd').textContent }));
    rec('P24 PID: Ki=0 이면 곡선이 바뀌고 정상상태 오차가 남음', pid.d !== d0 && /정상상태 오차\s*3\d%/.test(pid.rd), pid.rd);

    s = await slideOf('#p32-t'); await page.evaluate(n => window.__deck.goTo(n, true), s); await sleep(200);
    const pmOf = () => page.$eval('#p32-svg', svg => { const m = svg.textContent.match(/PM (-?\d+)°/); return m ? +m[1] : null; });
    const pmA = await pmOf(); await slide('#p32-t', .6); const pmB = await pmOf();
    rec('P32 Bode: 지연을 늘리면 위상여유가 준다', pmA !== null && pmB !== null && pmB < pmA, pmA + '° → ' + pmB + '°');
    await slide('#p32-t', .1);

    s = await slideOf('#p11-w'); await page.evaluate(n => window.__deck.goTo(n, true), s); await sleep(150);
    await slide('#p11-w', 15);
    rec('P11 바람: 뒷바람 15 → 지상속도 115', (await page.$eval('#p11-r2', e => e.textContent)) === '115 m/s');

    s = await slideOf('#p35-seg'); await page.evaluate(n => window.__deck.goTo(n), s); await sleep(150);
    /* P35: 클릭 없이 2.6초 간격으로 천천히 한 단계씩 (잡음 → … → 갱신주기 → 작동기 · 환경 · 충실도) */
    const au = [];
    for(const ms of [300, 1500, 2600, 2600, 2600, 2600, 2600]){ await sleep(ms); au.push(await page.evaluate(() => [window.__deck.sub(), document.querySelectorAll('#p35-seg button.on').length].join(':'))); }
    rec('P35: 클릭 없이 천천히 차례로 끝까지 (센서 효과 하나씩 → 나머지 항목)', au.join() === '0:0,1:1,2:2,3:3,4:4,5:5,6:5', au.join());
    await page.evaluate(n => window.__deck.goTo(n), s - 1); await page.evaluate(n => window.__deck.goTo(n, true), s); await sleep(150);
    const sen0 = await page.$eval('#p35-svg path.pl-y', p => p.getAttribute('d'));
    await page.click('#p35-seg button[data-k="hold"]'); await sleep(80);
    const sen1 = await page.$eval('#p35-svg path.pl-y', p => p.getAttribute('d'));
    rec('P35 센서 모델 버튼: 갱신주기를 켜면 출력이 바뀜', sen0 !== sen1);
    await page.keyboard.press('ArrowRight'); await sleep(60);
    rec('버튼을 누른 뒤에도 → 는 장표 넘기기', (await pos(page)).join() === (s + 1) + ',0', String(await pos(page)));

    s = await slideOf('#p41-seg'); await page.evaluate(n => window.__deck.goTo(n), s); await sleep(100);
    for(let k = 0; k < 2; k++){ await page.keyboard.press('ArrowRight'); await sleep(40); }
    const fl = await page.$eval('#p41-svg', svg => svg.textContent);
    rec('P41 비정상 단계: 고도값 멈춤 → 자세 유지 전환 표시', /유효성 상실 판정/.test(fl) && /PITCH/.test(fl));

    /* 휴식 타이머: 1단계에서 시작 · 장을 떠나면 초기화 */
    s = await slideOf('#brk-timer'); await page.evaluate(n => window.__deck.goTo(n), s); await sleep(100);
    await page.keyboard.press('ArrowRight'); await sleep(1300);
    const tm = await page.$eval('#brk-timer', e => e.textContent);
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await sleep(100);
    const tmBack = await page.$eval('#brk-timer', e => e.textContent);
    rec('휴식 타이머: 시작하면 줄어들고 떠나면 3:00', (tm === '2:59' || tm === '2:58') && tmBack === '3:00', tm + ' → ' + tmBack);
    /* 휴식 1 (Part 1 → Part 2): 3분 타이머 · 답 그래프 */
    const bk1 = await page.evaluate(() => { const sl = [...document.querySelectorAll('section.slide.brk')]; return {n: sl.length, i: [...document.querySelectorAll('section.slide')].indexOf(sl[0]), sec: sl[0].getAttribute('data-sec'), next: sl[0].nextElementSibling && sl[0].nextElementSibling.classList.contains('part')}; });
    await page.evaluate(n => window.__deck.goTo(n), bk1.i); await sleep(100);
    await page.keyboard.press('ArrowRight'); await sleep(1300);
    const tm1 = await page.evaluate(i => document.querySelectorAll('section.slide')[i].querySelector('.timer').textContent, bk1.i);
    await page.keyboard.press('ArrowRight'); await sleep(1800);
    const rp = await page.evaluate(i => document.querySelectorAll('section.slide')[i].querySelectorAll('.brk-resp path.pl-y').length, bk1.i);
    /* 배경 음악: 휴식 장에 들어오면 자동으로 켜지고, 답 단계 · 장을 떠나면 꺼짐 · 단추 · 설명 문구 없음 */
    await page.evaluate(n => window.__deck.goTo(n - 1), bk1.i); await sleep(100);
    const m0 = await page.evaluate(() => window.__bgm.on());
    await page.evaluate(n => window.__deck.goTo(n), bk1.i); await sleep(200);
    const m1 = await page.evaluate(() => window.__bgm.on());
    const m2 = await page.evaluate(i => { const s = document.querySelectorAll('section.slide')[i]; return !s.querySelector('button') && !/저작권|배경 음악/.test(s.querySelector('.split').textContent); }, bk1.i);
    await page.keyboard.press('ArrowRight'); await sleep(200);
    const m3 = await page.evaluate(() => window.__bgm.on());
    await page.keyboard.press('ArrowRight'); await sleep(200);
    const m4 = await page.evaluate(() => window.__bgm.on());
    await page.keyboard.press('ArrowRight'); await sleep(200);
    const m5 = await page.evaluate(() => [window.__bgm.on(), window.__deck.cur()]);
    rec('휴식 배경 음악: 들어오면 자동 재생 · 단추 · 설명 없음 · 답 단계와 다음 장에서 꺼짐', !m0 && m1 && m2 && m3 && !m4 && !m5[0] && m5[1] === bk1.i + 1, [m0, m1, m2, m3, m4, m5].join(' · '));
    /* 맺음 장: 들어오자마자 웅장한 음악, 떠나면 꺼짐 */
    await page.evaluate(n => window.__deck.goTo(n - 2), SLIDES); await sleep(150);
    const e0 = await page.evaluate(() => [window.__epic.on(), window.__bgm.on()]);
    await page.evaluate(n => window.__deck.goTo(n - 3), SLIDES); await sleep(150);
    const e1 = await page.evaluate(() => window.__epic.on());
    await page.evaluate(n => window.__deck.goTo(n - 3, true), SLIDES); await sleep(150);
    const e2 = await page.evaluate(() => window.__epic.on());
    await page.keyboard.press('ArrowLeft'); await sleep(150);
    const e3 = await page.evaluate(() => window.__epic.on());
    await page.keyboard.press('ArrowRight'); await sleep(150); await page.keyboard.press('ArrowRight'); await sleep(150);
    const e4 = await page.evaluate(() => [window.__epic.on(), document.querySelectorAll('section.slide')[window.__deck.cur()].classList.contains('s-end')]);
    const qa = await page.evaluate(n => /Q\s*&\s*A/.test(document.querySelectorAll('section.slide')[n - 3].querySelector('[data-step="5"]').textContent), SLIDES);
    rec('맺음 장 음악: P44 마지막 문장부터 시작 → 맺음 장까지 이어짐 · 앞 단계 · 다른 장에서는 꺼짐, 그 문장 안 Q&A 없음', e0[0] && !e0[1] && !e1 && e2 && !e3 && e4[0] && e4[1] && !qa, [e0, e1, e2, e3, e4, qa].join(' · '));
    /* 맺음 장: 「감사합니다」 없음 · 이름 왼쪽 · 동그란 심화 단추 → 부록 */
    await page.evaluate(n => window.__deck.goTo(n - 2, true), SLIDES); await sleep(400);
    const en = await page.evaluate(() => { const s = document.querySelector('section.slide.s-end'), th = s.querySelector('.e-thx'), b = s.querySelector('.e-deep'), r = b.getBoundingClientRect();
      return {thx: /감사합니다/.test(th.textContent), left: th.getBoundingClientRect().left < innerWidth / 3, round: getComputedStyle(b).borderRadius === '50%', br: r.right > innerWidth * .8 && r.bottom > innerHeight * .75}; });
    await page.click('section.slide.s-end .e-deep'); await sleep(200);
    const enGo = await page.evaluate(() => document.querySelectorAll('section.slide')[window.__deck.cur()].classList.contains('s-app'));
    rec('맺음 장: 감사합니다 없음 · 이름 왼쪽 · 오른쪽 아래 동그란 심화 단추 → 부록', !en.thx && en.left && en.round && en.br && enGo, JSON.stringify(en) + ' ' + enGo);
    {   /* 맺음 장 음원(media/bgm) — 장표가 가리키는 파일이 모두 있는지 */
      const fs = require('fs'), html = fs.readFileSync(path.resolve(__dirname, '../lecture/index.html'), 'utf8');
      const names = [...new Set([...html.matchAll(/"([a-z]+_[A-Za-z0-9-]+\.mp3)"/g)].map(m => m[1]))];
      const miss = names.filter(n => !fs.existsSync(path.resolve(__dirname, '../lecture/media/bgm/' + n)));
      rec('맺음 장 음원 파일: 모두 있음', names.length > 30 && miss.length === 0, names.length + '개' + (miss.length ? ' 없음: ' + miss.join(',') : ''));
    }
    /* 부록: 심화 자료 전체 목록 · 누르면 심화 겹창 */
    const ap = await page.evaluate(n => { const s = document.querySelectorAll('section.slide')[n - 1]; return {n: s.querySelectorAll('.app-i[data-deep-go]').length, all: window.DEEP_TOPICS.length, idx: s.querySelector('.idx').textContent}; }, SLIDES);
    rec('부록: 맨 끝 장에 개념 심화 자료 전체 목록', ap.n === ap.all && ap.all > 30 && ap.idx === '부록', JSON.stringify(ap));
    {   /* 퀴즈 간지 6장: 관련 내용 바로 뒤 · 들어오면 질문, 클릭 하나에 답 · 쪽 번호 대신 QUIZ n / 6 */
      const qz = await page.evaluate(() => { const sl = [...document.querySelectorAll('section.slide')];
        return sl.map((s, i) => s.classList.contains('quiz') ? [s.getAttribute('data-quiz'), (sl[i - 1].querySelector('.sec-head .idx') || {}).textContent, s.getAttribute('data-keys'), s.querySelector('.foot .r').textContent] : null).filter(Boolean); });
      const qi = await page.evaluate(() => [...document.querySelectorAll('section.slide')].findIndex(s => s.getAttribute('data-quiz') === '1'));
      await page.evaluate(n => window.__deck.goTo(n), qi); await sleep(300);
      const ans0 = await page.evaluate(n => document.querySelectorAll('section.slide')[n].querySelector('.qz-a').classList.contains('on'), qi);
      await page.keyboard.press('ArrowRight'); await sleep(200);
      const ans1 = await page.evaluate(n => [document.querySelectorAll('section.slide')[n].querySelector('.qz-a').classList.contains('on'), window.__deck.cur()], qi);
      rec('퀴즈 간지 6장: P09 · P18-1 · P23 · P32 · P33 · P38 뒤, 질문 → 클릭하면 답, QUIZ n / 6',
        qz.map(q => q[0] + '@' + q[1]).join() === '1@P09,2@P18-1,3@P23,4@P32,5@P33,6@P38' && qz.every(q => q[2] === '1' && q[3] === 'QUIZ ' + q[0] + ' / 6') && !ans0 && ans1[0] && ans1[1] === qi,
        JSON.stringify(qz) + ' ' + ans0 + ' ' + ans1);
    }
    rec('휴식 두 번: Part 1 뒤 3분 휴식 · 타이머 줄어듦 · 답 그래프', bk1.n === 2 && bk1.sec === '1' && bk1.next && (tm1 === '2:59' || tm1 === '2:58') && rp === 1, JSON.stringify(bk1) + ' ' + tm1 + ' ' + rp);

    /* ── 주소 #번호로 바로 열기 ── */
    await page.goto(FILE + '#30', { waitUntil: 'networkidle2' }); await sleep(300);
    rec('주소 #30 → 30장', (await pos(page))[0] === 29);

    /* ── 전체 훑기 (마지막 단계) ── */
    await sweep(page, '[기본]');

    rec('페이지 오류 없음', errs.length === 0, errs.slice(0, 3).join(' | '));

    /* ── 모션감소 ── */
    const p2 = await browser.newPage();
    await p2.setViewport({ width: 1920, height: 1080 });
    await p2.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await p2.goto(FILE + '?nointro', { waitUntil: 'networkidle2' }); await sleep(300);
    await sweep(p2, '[모션감소]');
    await p2.close();

    /* ── 인쇄: 모든 단계가 보이고 조절판은 숨김 ── */
    await page.emulateMediaType('print'); await sleep(200);
    const pr = await page.evaluate(() => {
      const hid = [...document.querySelectorAll('[data-step]')].filter(e => !e.closest('[data-until]') && parseFloat(getComputedStyle(e).opacity) < .5).length;
      const ctl = [...document.querySelectorAll('.ctl')].every(c => getComputedStyle(c).display === 'none');
      const vis = [...document.querySelectorAll('.slide')].every(s => getComputedStyle(s).visibility === 'visible');
      return { hid, ctl, vis };
    });
    rec('인쇄: 모든 장 · 모든 단계 표시, 조절판 숨김', pr.hid === 0 && pr.ctl && pr.vis, JSON.stringify(pr));
    await page.emulateMediaType('screen');

    /* ── 여는 영상: 첫 화면에서 클릭 대기 → 영상 → (건너뛰기) 세 질문 → 표지 ── */
    {
      const p4 = await browser.newPage();
      await p4.setViewport({ width: 1280, height: 720 });
      const e4 = [];
      p4.on('pageerror', e => e4.push(e.message));
      await p4.goto(FILE, { waitUntil: 'networkidle2' }); await sleep(300);
      const st = () => p4.evaluate(() => [document.getElementById('intro').getAttribute('data-st'), document.getElementById('intro').classList.contains('on'), window.__deck.cur()].join());
      const a0 = await st();
      await p4.keyboard.press('ArrowRight'); await sleep(400);
      const c1 = await st();
      /* 카운트다운: 5:00 에서 줄어듦 · ↑ 는 1분 더 · 군집 캔버스 · 마지막 10초 큰 숫자 · 0 이 되면 영상 */
      const cdA = await p4.evaluate(() => [document.querySelector('#intro .cd-time b').textContent, document.querySelector('#intro .i-sw').width > 0, window.__cdm.on()]);
      await p4.keyboard.press('ArrowUp'); await sleep(250);
      const cdB = await p4.evaluate(() => window.__cd.left());
      const sk0 = await p4.evaluate(() => window.__cd.left());
      await p4.keyboard.press('ArrowLeft'); await sleep(150);
      const sk1 = await p4.evaluate(() => window.__cd.left());
      await p4.keyboard.press('ArrowRight'); await p4.keyboard.press('ArrowRight'); await sleep(150);
      const sk2 = await p4.evaluate(() => [window.__cd.left(), document.getElementById('intro').getAttribute('data-st')]);
      rec('카운트다운: ← 10초 되감기 · → 10초 빨리감기 (→ 로 넘어가지 않음)', sk1 - sk0 >= 9 && sk1 - sk0 <= 11 && sk1 - sk2[0] >= 19 && sk1 - sk2[0] <= 21 && sk2[1] === 'cd', [sk0, sk1, sk2].join(' · '));
      await p4.evaluate(() => window.__cd.set(9)); await sleep(600);
      const cdC = await p4.evaluate(() => [document.querySelector('#intro .i-cd').classList.contains('last'), document.querySelector('#intro .cd-big').textContent, getComputedStyle(document.querySelector('#intro .cd-time')).opacity]);
      await p4.evaluate(() => window.__cd.set(1)); await sleep(1600);
      const a1 = await st();
      rec('카운트다운: 클릭 → 5분 · 군집 · 음악, ↑ 1분 더, 마지막 10초 큰 숫자, 0 이 되면 영상 자동',
        c1 === 'cd,true,-1' && /^(5:00|4:59)$/.test(cdA[0]) && cdA[1] && cdA[2] && cdB > 340 && cdC[0] && /^[89]$/.test(cdC[1]) && a1 === 'video,true,-1',
        [c1, cdA.join('/'), cdB, cdC.join('/'), a1].join(' · '));
      const vd = await p4.evaluate(async () => { const v = document.querySelector('#intro video'); for(let i = 0; i < 30 && !(v.duration > 25); i++) await new Promise(r => setTimeout(r, 100)); v.pause(); v.currentTime = 5; await new Promise(r => setTimeout(r, 150)); return v.duration; });
      await p4.keyboard.press('ArrowRight'); await sleep(200);
      const vt1 = await p4.evaluate(() => document.querySelector('#intro video').currentTime);
      await p4.keyboard.press('ArrowLeft'); await sleep(200);
      const vt2 = await p4.evaluate(() => [document.querySelector('#intro video').currentTime, document.getElementById('intro').getAttribute('data-st')]);
      rec('여는 영상: → 10초 빨리감기 · ← 10초 되감기', vd > 25 && Math.abs(vt1 - 15) < 1 && Math.abs(vt2[0] - 5) < 1 && vt2[1] === 'video', [vd, vt1, vt2].join(' · '));
      await p4.keyboard.press('PageDown'); await sleep(400);
      const a2 = await st();
      const qtx = await p4.evaluate(() => [...document.querySelectorAll('#intro .i-q')].map(e => e.textContent).join('/'));
      await p4.keyboard.press('PageDown'); await sleep(900);
      const a3 = await st();
      await p4.keyboard.press('ArrowRight'); await sleep(100);
      const a4 = await p4.evaluate(() => [window.__deck.cur(), window.__deck.step()].join());
      rec('여는 영상: 클릭 대기 → 카운트다운 → 영상 → 세 질문 → 표지, 표지에서 → 는 다음 장',
        a0 === 'ready,true,-1' && a1 === 'video,true,-1' && a2 === 'qs,true,-1' && qtx === '무엇으로 제어하는가?/어떻게 제어하는가?/제대로 제어하는지 어떻게 확인하는가?' && a3 === ',false,0' && a4 === '1,0' && !e4.length,
        [a0, a1, a2, qtx, a3, a4, e4.join('|')].join(' · '));
      /* 영상이 끝나면(ended) 클릭 없이 세 질문 */
      await p4.evaluate(() => document.getElementById('intro').classList.remove('on'));
      await p4.keyboard.press('KeyI'); await sleep(200);
      await p4.keyboard.press('ArrowRight'); await sleep(300);
      await p4.click('#intro .i-skip'); await sleep(300);
      const b1 = await st();
      await p4.evaluate(() => { const v = document.querySelector('#intro video'); v.dispatchEvent(new Event('ended')); }); await sleep(400);
      const b2 = await st();
      await p4.mouse.click(640, 360); await sleep(900);
      const b3 = await st();
      rec('여는 영상: 카운트다운 건너뛰기 → 영상, 영상이 끝나면 클릭 없이 세 질문 → 클릭하면 표지', b1.startsWith('video,true') && b2.startsWith('qs,true') && b3 === ',false,0', [b1, b2, b3].join(' · '));
      await p4.evaluate(() => document.getElementById('intro').classList.remove('on'));
      await p4.keyboard.press('KeyI'); await sleep(200);
      await p4.keyboard.press('ArrowRight'); await sleep(300);
      await p4.click('#intro .i-skip'); await sleep(300);
      await p4.click('#intro .i-skip'); await sleep(300);
      const k1 = await st();
      await p4.keyboard.press('Enter'); await sleep(900);
      rec('여는 영상: 영상 중 건너뛰기 단추 → 세 질문 → Enter 로 표지', k1.startsWith('qs,true') && (await st()) === ',false,0', [k1, await st()].join(' · '));
      await p4.keyboard.press('Escape'); await sleep(800);
      await p4.goto(FILE + '#12', { waitUntil: 'networkidle2' }); await sleep(200);
      rec('여는 영상: #번호로 열면 나오지 않음', await p4.evaluate(() => !document.getElementById('intro').classList.contains('on') && window.__deck.cur() === 11));
      await p4.close();
    }

    /* 자동 재생이 막혀도(소리 · 전체) 카운트다운 뒤 영상을 건너뛰지 않고, 클릭하면 소리 · 재생 */
    for (const mode of ['sound', 'all']) {
      const p5 = await browser.newPage();
      await p5.setViewport({ width: 1280, height: 720 });
      await p5.evaluateOnNewDocument((m) => { const o = HTMLMediaElement.prototype.play; window.__blk = true;
        HTMLMediaElement.prototype.play = function(){ if(window.__blk && (m === 'all' || !this.muted)) return Promise.reject(new DOMException('blocked', 'NotAllowedError')); return o.call(this); }; }, mode);
      await p5.goto(FILE, { waitUntil: 'networkidle2' }); await sleep(300);
      await p5.keyboard.press('ArrowRight'); await sleep(300);
      await p5.evaluate(() => window.__cd.set(1)); await sleep(2200);
      const s5 = () => p5.evaluate(() => { const it = document.getElementById('intro'), v = it.querySelector('video');
        return [it.getAttribute('data-st'), it.classList.contains('i-muted') ? 'muted' : it.classList.contains('i-wait') ? 'wait' : '-', v.muted, v.paused, v.volume]; });
      const x1 = await s5();
      await p5.evaluate(() => window.__blk = false);
      await p5.mouse.click(640, 360); await sleep(500);
      const x2 = await s5();
      rec('여는 영상: 자동 재생이 막혀도(' + mode + ') 영상 단계 유지 → 클릭하면 소리 켜고 재생 · 볼륨 45%',
        x1[0] === 'video' && x1[1] === (mode === 'sound' ? 'muted' : 'wait') && x2[0] === 'video' && x2[1] === '-' && x2[2] === false && x2[3] === false && Math.abs(x2[4] - .45) < .01,
        JSON.stringify([x1, x2]));
      await p5.close();
    }

    /* ── 폰 대본(?script) ── */
    const p3 = await browser.newPage();
    await p3.setViewport({ width: 390, height: 844, isMobile: true });
    await p3.goto(FILE + '?script', { waitUntil: 'networkidle2' }); await sleep(300);
    const sc = await p3.evaluate(() => ({ n: document.querySelectorAll('#scr .s-list li').length, stage: getComputedStyle(document.getElementById('stage')).display,
      first: document.querySelector('#scr .s-list li .c-h b').textContent, step: document.querySelectorAll('#scr .c-b .ck').length,
      keys: [...document.querySelectorAll('.slide')].reduce((a, s) => a + (s.getAttribute('data-keys') || '').split(',').filter(Boolean).length, 0) }));
    rec('폰 대본: ' + SLIDES + '장 목록 · 장표 숨김 · 클릭 표시', sc.n === SLIDES && sc.stage === 'none' && sc.step === sc.keys && sc.keys > 50, JSON.stringify(sc));
    await p3.close();
  } catch(e){
    console.error(e); process.exitCode = 2; return;
  } finally {
    await browser.close();
  }
  const fail = results.filter(r => !r.pass).length;
  console.log('\n' + (results.length - fail) + ' / ' + results.length + ' 통과');
  process.exitCode = fail ? 1 : 0;
})();
