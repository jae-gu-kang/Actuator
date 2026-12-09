#!/usr/bin/env node
/* 심화 자료(lecture/deep) 동작 검사 — node lecture/deep/deep.test.js
   · registry 의 모든 주제 파일이 있고, 콘솔 오류 없이 열리며, 목차 · 돌아가기 · 교육용 표식이 있는가
   · 돌아가기: 장표를 거치지 않으면 첫 P번호로, 장표에서 왔으면 그 장 번호로
   · Esc 로 돌아가면 장표가 그 장 · 그 클릭 단계 · 강의 시계를 되살리는가
   · 장표 바닥줄의 「심화」 링크가 registry 와 맞고, 누르면 돌아올 곳을 기억하는가
   · 단계 그림(stepper) · 움직이는 그림(anim) 버튼
   · PC 는 장표 모드(1280×720 장으로 자동 분할 · 화면 오른쪽 클릭 = 다음 장 통째로, 왼쪽 = 이전), 폰과 ?read 는 읽기 모드
   · 장표 모드 왼쪽 목차(절 · 소제목 · 예상 질문)는 늘 보이고, 누르면 그 장으로 */
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.resolve(__dirname, '..', '..');
const puppeteer = require(path.join(ROOT, 'node_modules', 'puppeteer-core'));
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DEEP = path.join(ROOT, 'lecture', 'deep');

function loadRegistry(){
  const sb = {window: {}};
  new Function('window', fs.readFileSync(path.join(DEEP, 'registry.js'), 'utf8'))(sb.window);
  return sb.window.DEEP_TOPICS;
}
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml'};
function serve(){
  return new Promise(res => {
    const srv = http.createServer((q, r) => {
      let u = decodeURIComponent(q.url.split('?')[0].split('#')[0]), f = path.join(ROOT, u);
      if(!f.startsWith(ROOT)){ r.writeHead(403); return r.end(); }
      if(fs.existsSync(f) && fs.statSync(f).isDirectory()){
        if(!u.endsWith('/')){ r.writeHead(301, {Location: u + '/'}); return r.end(); }
        f = path.join(f, 'index.html');
      }
      if(!fs.existsSync(f)){ r.writeHead(404); return r.end('nf'); }
      r.writeHead(200, {'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream'});
      r.end(fs.readFileSync(f));
    }).listen(0, '127.0.0.1', () => res(srv));
  });
}

let pass = 0, fail = 0;
function ok(cond, name, info){
  if(cond){ pass++; console.log('  \x1b[32mPASS\x1b[0m ' + name + (info !== undefined ? '  — ' + JSON.stringify(info) : '')); }
  else { fail++; console.log('  \x1b[31mFAIL\x1b[0m ' + name + (info !== undefined ? '  — ' + JSON.stringify(info) : '')); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const topics = loadRegistry();
  ok(Array.isArray(topics) && topics.length >= 30, 'registry: 주제 30개 이상', topics.length);
  const ids = topics.map(t => t.id);
  ok(new Set(ids).size === ids.length, 'registry: id 중복 없음');
  const missing = ids.filter(id => !fs.existsSync(path.join(DEEP, id + '.html')));
  ok(missing.length === 0, 'registry: 모든 주제 파일 있음', missing);

  const srv = await serve();
  const BASE = 'http://127.0.0.1:' + srv.address().port + '/lecture/';
  const browser = await puppeteer.launch({executablePath: CHROME, headless: 'new', args: ['--no-sandbox']});
  try {
    const p = await browser.newPage();
    await p.setViewport({width: 1440, height: 900});
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    /* 「Failed to load resource」 콘솔 문구는 주소가 없으므로 응답 코드로 따로 잡는다 — 브라우저가 알아서 찾는 favicon 은 제외 */
    p.on('console', m => { if(m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errs.push(m.text()); });
    p.on('response', rs => { if(rs.status() >= 400 && !/favicon\.ico$/.test(rs.url())) errs.push(rs.status() + ' ' + rs.url()); });
    p.on('requestfailed', rq => { if(rq.url().startsWith(BASE) && !/favicon\.ico$/.test(rq.url())) errs.push('req ' + rq.url()); });

    /* 1. 모든 심화 페이지 — 열림 · 오류 없음 · 기본 구성 */
    const bad = [];
    for(const t of topics){
      if(missing.includes(t.id)) continue;
      errs.length = 0;
      await p.goto(BASE + 'deep/' + t.id + '.html?read', {waitUntil: 'load'});
      await sleep(250);
      const r = await p.evaluate(() => ({
        topic: document.body.getAttribute('data-topic'),
        back: document.querySelector('.dp-back') && document.querySelector('.dp-back').getAttribute('href'),
        toc: document.querySelectorAll('.dp-toc li').length,
        h1: !!document.querySelector('.dp-hero h1'),
        secs: document.querySelectorAll('main.dp > section').length,
        figs: document.querySelectorAll('main.dp figure.fig').length,
        qa: document.querySelectorAll('main.dp .qa details').length,
        words: (document.querySelector('main.dp') || {}).innerText.length,
        hscroll: document.documentElement.scrollWidth > window.innerWidth + 1
      }));
      const why = [];
      if(r.topic !== t.id) why.push('data-topic ' + r.topic);
      if(r.back !== '../#' + t.slides[0]) why.push('back ' + r.back);
      if(!r.h1) why.push('h1');
      if(r.secs < 4 || r.toc !== r.secs) why.push('sections ' + r.secs + '/' + r.toc);
      if(r.figs < 2) why.push('figs ' + r.figs);
      if(r.qa < 3) why.push('qa ' + r.qa);
      if(r.words < 5000) why.push('text ' + r.words);
      if(r.hscroll) why.push('가로 넘침');
      if(errs.length) why.push('errors ' + errs.slice(0, 3).join(' | '));
      if(why.length) bad.push(t.id + ': ' + why.join(', '));
    }
    ok(bad.length === 0, '심화 페이지: 오류 없음 · 절 4개 이상 · 그림 2개 이상 · 예상 질문 3개 이상 · 본문 5000자 이상', bad);

    /* 2. 폰 폭에서도 가로로 넘치지 않음 */
    await p.setViewport({width: 390, height: 844, isMobile: true});
    const wide = [];
    for(const t of topics){
      if(missing.includes(t.id)) continue;
      await p.goto(BASE + 'deep/' + t.id + '.html', {waitUntil: 'load'});
      await sleep(120);
      const w = await p.evaluate(() => [document.documentElement.scrollWidth, document.body.classList.contains('dk')]);
      if(w[0] > 391 || w[1]) wide.push(t.id + ':' + w.join('/'));
    }
    ok(wide.length === 0, '폰 폭 390px: 읽기 모드 · 가로 넘침 없음', wide);
    await p.setViewport({width: 1440, height: 900});

    /* 3. PC 장표 모드 — 모든 주제: 장으로 나뉘고, 장 안이 넘치지 않고, 본문이 남김없이 옮겨지고, 절마다 첫 장이 있다 */
    const deckBad = [], deckInfo = [];
    for(const t of topics){
      if(missing.includes(t.id)) continue;
      errs.length = 0;
      await p.goto(BASE + 'deep/' + t.id + '.html', {waitUntil: 'load'});
      try { await p.waitForFunction(() => document.body.classList.contains('dk-ready'), {timeout: 15000}); }
      catch(e){ deckBad.push(t.id + ': 장표 안 만들어짐'); continue; }
      const r = await p.evaluate(() => {
        const sl = [...document.querySelectorAll('.dk-slide')];
        const over = [], wide = [];
        sl.forEach((s, i) => {
          s.classList.add('measure');
          const b = s.querySelector('.dk-body');
          if(b.scrollHeight > b.clientHeight + 2) over.push(i + 1);
          if(b.scrollWidth > b.clientWidth + 2) wide.push(i + 1);
          s.classList.remove('measure');
        });
        const src = document.querySelector('.dp-wrap main.dp');
        const secs = [...src.querySelectorAll(':scope > section')];
        const cl = src.cloneNode(true); cl.querySelectorAll(':scope > section > h2').forEach(h => h.remove());
        return {n: sl.length, over, wide, left: cl.textContent.trim().length,
          noSec: secs.filter(x => !document.querySelector('.dk-slide[data-sec="' + x.id + '"]')).map(x => x.id),
          on: document.querySelectorAll('.dk-slide.on').length, cur: window.DP.deck.cur(),
          zoom: Math.min(1, ...[...document.querySelectorAll('.dk-body > *')].map(e => +e.style.zoom || 1)),
          toc: (() => { const t = document.querySelector('.dk-toc'); if(!t) return 'none';
            const r = t.getBoundingClientRect(), items = [...t.querySelectorAll('[data-go]')];
            const bad = items.filter(a => !(+a.getAttribute('data-go') >= 0 && +a.getAttribute('data-go') < sl.length)).length;
            return {vis: r.width > 150 && r.height > 300 && getComputedStyle(t).display !== 'none', secs: t.querySelectorAll('.dk-toc-sec').length,
              qa: t.querySelectorAll('.dk-toc-q').length, bad}; })(),
          qaN: document.querySelectorAll('.dk-deck .qa details').length};
      });
      const why = [];
      if(r.n < 5) why.push('장 ' + r.n);
      if(r.over.length) why.push('넘침 ' + r.over.join(','));
      if(r.wide.length) why.push('가로 넘침 ' + r.wide.join(','));
      if(r.left > 0) why.push('안 옮겨진 글 ' + r.left);
      if(r.noSec.length) why.push('절 없음 ' + r.noSec.join(','));
      if(r.on !== 1 || r.cur !== 0) why.push('보이는 장 ' + r.on + '/' + r.cur);
      if(r.zoom < .6) why.push('너무 줄임 ' + r.zoom);
      if(r.toc === 'none' || !r.toc.vis || r.toc.bad || r.toc.qa !== r.qaN || r.toc.secs < 4) why.push('목차 ' + JSON.stringify(r.toc) + ' qa ' + r.qaN);
      if(errs.length) why.push('errors ' + errs.slice(0, 3).join(' | '));
      if(why.length) deckBad.push(t.id + ': ' + why.join(', '));
      deckInfo.push(t.id + ' ' + r.n);
    }
    ok(deckBad.length === 0, 'PC 장표 모드: 모든 주제가 장으로 나뉘고 넘침 · 남은 글 · 빠진 절 없음', deckBad.length ? deckBad : deckInfo.join(' · '));

    /* 장표 모드 조작 — 클릭 한 번에 다음 장 통째로, ← 이전, 절 주소로 그 장, 읽기 모드 전환 */
    await p.goto(BASE + 'deep/imu.html', {waitUntil: 'load'});
    await p.waitForFunction(() => document.body.classList.contains('dk-ready'));
    const k0 = await p.evaluate(() => window.DP.deck.cur());
    const sr = await p.evaluate(() => { const r = document.querySelector('.dk-stage').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    await p.mouse.click(sr[0] + sr[2] * .8, sr[1] + sr[3] * .2); await sleep(150);
    const k1 = await p.evaluate(() => [window.DP.deck.cur(), getComputedStyle(document.querySelector('.dk-slide.on')).display, location.hash]);
    await p.mouse.click(sr[0] + sr[2] * .8, sr[1] + sr[3] * .2); await sleep(150);
    await p.mouse.click(sr[0] + sr[2] * .12, sr[1] + sr[3] * .2); await sleep(150);
    const kL = await p.evaluate(() => window.DP.deck.cur());
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await sleep(100);
    const k2 = await p.evaluate(() => window.DP.deck.cur());
    /* 목차: 예상 질문 하나를 누르면 그 답이 있는 장, 그 항목이 밝아진다 */
    const tq = await p.evaluate(() => {
      const qs = [...document.querySelectorAll('.dk-toc .dk-toc-q')], q = qs[qs.length - 1];
      q.click();
      const cur = window.DP.deck.cur(), on = document.querySelector('.dk-slide.on');
      return {cur, has: [...on.querySelectorAll('.qa summary')].some(sm => sm.textContent.trim() === q.getAttribute('title')), lit: q.classList.contains('on'),
        pick: (on.querySelector('details.dk-pick summary') || {}).textContent === q.getAttribute('title')};
    });
    const secId = await p.evaluate(() => document.querySelector('.dp-wrap main.dp > section:nth-of-type(3)').id);
    await p.evaluate(id => { location.hash = id; }, secId); await sleep(200);
    const k3 = await p.evaluate(id => document.querySelector('.dk-slide.on').getAttribute('data-sec') === id, secId);
    ok(k0 === 0 && k1[0] === 1 && k1[1] !== 'none' && k1[2] === '#p2' && kL === 1 && k2 === 0 && k3 && tq.has && tq.lit && tq.pick, '장표 모드: 오른쪽 클릭 = 다음 · 왼쪽 = 이전 · ← · 절 주소 · 목차의 예상 질문으로 이동', {k0, k1, kL, k2, k3, tq});
    await p.goto(BASE + 'deep/imu.html#p3', {waitUntil: 'load'});
    await p.waitForFunction(() => document.body.classList.contains('dk-ready'));
    const k4 = await p.evaluate(() => window.DP.deck.cur());
    await Promise.all([p.waitForNavigation({waitUntil: 'load'}), p.click('.dp-top .mode')]);
    await sleep(300);
    const k5 = await p.evaluate(() => [document.body.classList.contains('dk'), document.querySelector('.dp-top .mode').textContent]);
    await Promise.all([p.waitForNavigation({waitUntil: 'load'}), p.click('.dp-top .mode')]);
    await p.waitForFunction(() => document.body.classList.contains('dk-ready'));
    ok(k4 === 2 && k5[0] === false && /장표/.test(k5[1]), '장표 모드: #p3 으로 셋째 장 · 읽기 모드 ↔ 장표 전환', {k4, k5});

    /* 4. 심화 목록 */
    errs.length = 0;
    await p.goto(BASE + 'deep/index.html', {waitUntil: 'load'}); await sleep(200);
    const ix = await p.evaluate(() => document.querySelectorAll('.dp-card').length);
    ok(ix === topics.length && errs.length === 0, '심화 목록: 주제 카드 전부', {cards: ix, errs});

    /* 5. 장표 → 심화 → 돌아오기 */
    const imuSlide = await (async () => {
      await p.goto(BASE + '#P08', {waitUntil: 'load'}); await sleep(400);
      return p.evaluate(() => window.__deck.cur());
    })();
    const idx08 = await p.evaluate(() => [...document.querySelectorAll('section.slide')].findIndex(s => (s.querySelector('.idx') || {}).textContent === 'P08'));
    ok(imuSlide === idx08 && idx08 > 0, '장표: #P08 주소로 그 장 열기', {cur: imuSlide, idx08});
    const links = await p.evaluate(() => {
      const out = {};
      document.querySelectorAll('section.slide').forEach(s => {
        const id = (s.querySelector('.sec-head .idx') || {}).textContent;
        if(id) out[id] = [...s.querySelectorAll('.foot a.deep')].map(a => a.getAttribute('href'));
      });
      return out;
    });
    const want = {};
    topics.forEach(t => t.slides.forEach(sl => { (want[sl] = want[sl] || []).push('deep/' + t.id + '.html'); }));
    const linkBad = Object.keys(want).filter(sl => JSON.stringify((links[sl] || []).slice().sort()) !== JSON.stringify(want[sl].slice().sort()));
    ok(linkBad.length === 0, '장표 바닥줄 심화 링크 = registry', linkBad.map(sl => sl + ' ' + JSON.stringify(links[sl])));

    /* 클릭 2 까지 진행하고 시계를 돌린 뒤 IMU 심화로 — 장표 위 겹창(iframe)으로 열려 페이지가 바뀌지 않는다(전체화면 유지) */
    await p.evaluate(() => { window.__deck.next(); window.__deck.next(); });
    await sleep(300);
    const before = await p.evaluate(() => ({cur: window.__deck.cur(), v: window.__deck.step()}));
    await p.evaluate(() => { document.body.classList.add('notes'); window.__stay = 1; });
    await p.evaluate(() => {
      const s = document.querySelectorAll('section.slide')[window.__deck.cur()];
      s.querySelector('.foot a.deep[href="deep/imu.html"]').click();
    });
    const inFrame = (re) => p.waitForFunction(r => { const f = document.querySelector('#deepov.on iframe'); try { return f && new RegExp(r).test(f.contentWindow.location.href) && f.contentDocument.readyState === 'complete' && f.contentDocument.querySelector('.dp-back'); } catch(e){ return false; } }, {timeout: 10000}, re);
    await inFrame('imu\\.html'); await sleep(300);
    const fr = () => p.frames().find(f => f !== p.mainFrame() && /deep\//.test(f.url()));
    const ret = await fr().evaluate(() => JSON.parse(sessionStorage.getItem('fc-deck-ret') || 'null'));
    const stay = await p.evaluate(() => window.__stay === 1 && getComputedStyle(document.getElementById('deepov')).display !== 'none');
    ok(stay && ret && ret.n === before.cur && ret.v === before.v && ret.p === 'P08' && ret.notes === true, '심화는 장표 위 겹창으로 열림(페이지 그대로) · 돌아올 장 · 클릭 · 대본창 기억', {stay, ret});
    const back = await fr().evaluate(() => [document.querySelector('.dp-back').getAttribute('href'), document.querySelector('.dp-back').textContent, window.name]);
    ok(back[0] === '../#' + (before.cur + 1) && /P08/.test(back[1]) && back[2] === 'fc-deep', '돌아가기 버튼: 온 장 번호', back);

    /* 겹창 안에서 다른 심화로 갔다가 Esc → 겹창만 닫히고 장표는 같은 장 · 같은 클릭 · 대본창 */
    await fr().evaluate(() => { location.href = 'frames.html'; });
    await inFrame('frames\\.html'); await sleep(300);
    await (await p.$('#deepov iframe')).focus();
    await fr().evaluate(() => document.body.focus());
    await p.keyboard.press('Escape');
    await sleep(500);
    const after = await p.evaluate(() => ({cur: window.__deck.cur(), v: window.__deck.step(), notes: document.body.classList.contains('notes'), ret: sessionStorage.getItem('fc-deck-ret'),
      stay: window.__stay === 1, ov: document.getElementById('deepov').classList.contains('on')}));
    ok(after.cur === before.cur && after.v === before.v && after.notes && after.ret === null && after.stay && !after.ov, 'Esc: 겹창이 닫히고 장표의 같은 장 · 같은 클릭 · 대본창 그대로', {before, after});

    /* D 키 = 심화 목록도 겹창 · 「강의로 돌아가기」 단추로 닫기 */
    await p.keyboard.press('KeyD');
    await inFrame('deep/index\\.html');
    await fr().evaluate(() => document.querySelector('.dp-back').click());
    await sleep(300);
    const dk = await p.evaluate(() => [document.getElementById('deepov').classList.contains('on'), window.__stay === 1, window.__deck.cur()]);
    ok(dk[0] === false && dk[1] && dk[2] === before.cur, 'D 키 심화 목록 → 돌아가기 단추: 겹창만 닫힘', dk);

    /* 6. 단계 그림 · 움직이는 그림 버튼 (IMU 페이지 · 읽기 모드) */
    await p.goto(BASE + 'deep/imu.html?read', {waitUntil: 'load'}); await sleep(300);
    const fx = await p.evaluate(() => {
      const st = document.querySelector('figure.fig[data-stepper]');
      const n = st ? st.querySelectorAll('.steps-bar button').length : 0;
      const ctl = document.querySelectorAll('.fig-ctl button').length;
      let hid = null;
      if(st){ st._setStep(1); hid = [...st.querySelectorAll('[data-s]')].some(e => +e.getAttribute('data-s') > 1 && !e.classList.contains('off')); }
      return {n, ctl, hid};
    });
    ok(fx.n >= 4 && fx.ctl >= 2 && fx.hid === false, 'IMU: 단계 그림 버튼 · 멈춤 버튼 · 다음 단계 숨김', fx);
  } finally {
    await browser.close(); srv.close();
  }
  console.log('\n' + pass + ' / ' + (pass + fail) + ' 통과');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
