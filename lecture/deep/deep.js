/* =========================================================
   비행제어 개론 — 심화 자료 공통 동작   (검사: node lecture/deep/deep.test.js)
   · 상단 「강의로 돌아가기」: 장표에서 넘어온 장 · 단계로 돌아간다 (sessionStorage 'fc-deck-ret').
     장표 위 겹창(iframe name="fc-deep")으로 열렸으면 겹창만 닫는다(postMessage 'fc-deep-close') — 전체화면 유지.
     장표를 거치지 않고 열었으면 registry 의 첫 장(P번호)으로. Esc · Backspace 도 같은 동작.
   · 목차(h2) · 관련 심화 · 화살표 표식(#a-k · #a-o · #a-t · #a-g) 을 자동으로 만든다.
   · 그림 도우미 window.DP — E · T(SVG 만들기), anim(움직이는 그림), smil(SMIL 그림 멈춤), stepper(단계 그림)
   · 장표 모드(PC 기본): 본문을 1280×720 장으로 자동으로 나눠 발표한다. 화면 오른쪽 클릭 · → = 다음 장 통째로(장 안 단계 전개 없음),
     왼쪽 클릭 · ← = 이전 장. 왼쪽 목차(절 · 소제목 · 예상 질문)는 늘 떠 있고, 누르면 그 장으로 간다.
     폰 · ?read 는 지금의 읽기 페이지. 상단 「읽기 모드 / 장표로 보기」로 바꾸면 그 세션 동안 기억한다('fc-deep-mode').
   본문은 각 페이지의 <main class="dp"> 에 쓴다. <body data-topic="파일이름"> 필수.
   ========================================================= */
(function(){
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var body = document.body;
  var TOPICS = window.DEEP_TOPICS || [];
  var id = body.getAttribute('data-topic') || '';
  var topic = null;
  TOPICS.forEach(function(t){ if(t.id === id) topic = t; });
  var reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;

  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }

  /* ---------- 돌아갈 곳 ---------- */
  var ret = null;
  try { ret = JSON.parse(sessionStorage.getItem('fc-deck-ret') || 'null'); } catch(e){}
  if(!ret || typeof ret !== 'object') ret = null;
  var isIndex = id === 'index';
  /* 파일로 열면(file:) 폴더 주소가 index.html 을 열지 않으므로 파일 이름까지 쓴다 */
  var DECK = location.protocol === 'file:' ? '../index.html' : '../';
  var backHref, backP;
  if(ret && ret.mode === 'script'){ backHref = DECK + '?script'; backP = '대본'; }
  else if(ret && typeof ret.n === 'number' && isFinite(ret.n) && ret.n >= 0){ backHref = DECK + '#' + (Math.round(ret.n) + 1); backP = typeof ret.p === 'string' ? ret.p : ''; }
  else if(topic && topic.slides.length){ backHref = DECK + '#' + topic.slides[0]; backP = topic.slides[0]; }
  else { backHref = DECK; backP = ''; }
  /* 장표 위 겹창(iframe name="fc-deep")으로 열렸으면 돌아가기 = 겹창 닫기 — 페이지가 바뀌지 않아 전체화면이 유지된다 */
  var EMBED = false;
  try { EMBED = window.name === 'fc-deep' && window.parent !== window; } catch(e){}
  function toParent(type){ try { window.parent.postMessage({type: type}, '*'); } catch(e){} }
  function goBack(){ if(EMBED){ toParent('fc-deep-close'); return; } location.href = backHref; }

  /* ---------- 장표 모드인가 ---------- */
  var MODE_KEY = 'fc-deep-mode';
  var canDeck = !isIndex && !!document.querySelector('main.dp');
  var wide = matchMedia('(min-width:1000px)').matches;
  var DECK_MODE = (function(){
    if(!canDeck) return false;
    var q = location.search;
    if(/[?&]read\b/.test(q)) return false;
    if(/[?&]deck\b/.test(q)) return true;
    var m = null; try { m = sessionStorage.getItem(MODE_KEY); } catch(e){}
    if(m === 'read') return false;
    if(m === 'deck') return true;
    return wide && matchMedia('(hover:hover) and (pointer:fine)').matches;
  })();
  if(DECK_MODE) body.classList.add('dk-pending');
  function setMode(m){
    try { sessionStorage.setItem(MODE_KEY, m); } catch(e){}
    location.replace(location.pathname + (m === 'deck' ? '' : '?read'));
  }

  /* ---------- 상단 줄 ---------- */
  var top = document.createElement('header'); top.className = 'dp-top';
  var a = document.createElement('a'); a.className = 'dp-back'; a.href = backHref;
  a.innerHTML = '<span aria-hidden="true">←</span> 강의로 돌아가기' + (backP ? ' <span class="p">· ' + esc(backP) + '</span>' : '');
  if(EMBED) a.addEventListener('click', function(e){ if(e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey){ e.preventDefault(); goBack(); } });
  top.appendChild(a);
  var cr = document.createElement('div'); cr.className = 'crumb';
  cr.innerHTML = '비행제어 개론 · 심화' + (topic ? ' · <b>' + esc(topic.title) + '</b>' : '');
  top.appendChild(cr);
  var sp = document.createElement('div'); sp.className = 'sp'; top.appendChild(sp);
  var kb = document.createElement('div'); kb.className = 'kb';
  kb.innerHTML = (DECK_MODE ? '오른쪽 클릭 · <kbd>→</kbd> 다음 &nbsp;왼쪽 · <kbd>←</kbd> 이전 &nbsp;' : '') + '<kbd>Esc</kbd> 돌아가기'; top.appendChild(kb);
  if(canDeck && (wide || DECK_MODE)){
    var mb = document.createElement('button'); mb.type = 'button'; mb.className = 'mode';
    mb.textContent = DECK_MODE ? '읽기 모드' : '장표로 보기';
    mb.title = DECK_MODE ? '한 페이지로 이어서 읽기' : '발표용 장표로 보기 (클릭 한 번에 한 장)';
    mb.addEventListener('click', function(){ setMode(DECK_MODE ? 'read' : 'deck'); });
    top.appendChild(mb);
  }
  if(!isIndex){
    var ix = document.createElement('a'); ix.className = 'idx';
    ix.href = 'index.html' + (ret && typeof ret.p === 'string' && ret.p ? '#' + encodeURIComponent(ret.p) : '');
    ix.textContent = '심화 목록';
    top.appendChild(ix);
  }
  body.insertBefore(top, body.firstChild);
  document.addEventListener('keydown', function(e){
    if(e.metaKey || e.ctrlKey || e.altKey) return;
    var tg = e.target, typing = tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName));
    if(e.key === 'Escape' || (e.key === 'Backspace' && !typing)){ e.preventDefault(); goBack(); }
    /* 겹창 안에서 F = 장표(바깥) 전체화면 켜고 끄기 */
    else if(EMBED && !typing && (e.key === 'f' || e.key === 'F') && !e.repeat){ e.preventDefault(); toParent('fc-full'); }
  });

  /* ---------- 화살표 표식 (모든 SVG 가 url(#a-k) 로 쓴다) ---------- */
  var defs = document.createElementNS(NS, 'svg');
  defs.setAttribute('width', '0'); defs.setAttribute('height', '0'); defs.setAttribute('aria-hidden', 'true');
  defs.style.position = 'absolute';
  defs.innerHTML = '<defs>' + [['a-k', '#111111'], ['a-o', '#FF4D00'], ['a-t', '#0097B2'], ['a-g', '#6F6C66']].map(function(m){
    return '<marker id="' + m[0] + '" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="' + m[1] + '"/></marker>';
  }).join('') + '</defs>';
  body.appendChild(defs);

  /* ---------- 몸통 : 목차 + 머리 + 관련 ---------- */
  var main = document.querySelector('main.dp');
  if(main){
    var wrap = document.createElement('div'); wrap.className = 'dp-wrap';
    main.parentNode.insertBefore(wrap, main);
    var toc = document.createElement('nav'); toc.className = 'dp-toc'; toc.setAttribute('aria-label', '목차');
    toc.innerHTML = '<div class="h">목차</div><ol></ol>';
    wrap.appendChild(toc); wrap.appendChild(main);
    var ol = toc.querySelector('ol'), links = [];
    [].slice.call(main.children).filter(function(c){ return c.tagName === 'SECTION'; }).forEach(function(sec, k){
      var h = sec.querySelector('h2'); if(!h) return;
      if(!sec.id) sec.id = 's' + (k + 1);
      var li = document.createElement('li'), l = document.createElement('a');
      l.href = '#' + sec.id; l.textContent = h.getAttribute('data-short') || h.textContent.trim();
      li.appendChild(l); ol.appendChild(li); links.push([sec, l]);
    });
    if('IntersectionObserver' in window && links.length){
      var vis = new Map();
      var io = new IntersectionObserver(function(es){
        es.forEach(function(e){ vis.set(e.target, e.isIntersecting); });
        var on = null;
        links.forEach(function(p){ if(!on && vis.get(p[0])) on = p; });
        links.forEach(function(p){ p[1].classList.toggle('on', p === on); });
      }, {rootMargin: '-70px 0px -55% 0px'});
      links.forEach(function(p){ io.observe(p[0]); });
    }
    /* 머리 표식: 심화 · 연결된 장 · 교육용 */
    var hero = main.querySelector('.dp-hero');
    if(hero && topic && !hero.querySelector('.kick')){
      var k = document.createElement('div'); k.className = 'kick';
      k.innerHTML = '<span>심화 자료</span><span class="p">' + topic.slides.map(esc).join(' · ') + '</span><span class="chip">교육용 수치</span>';
      hero.insertBefore(k, hero.firstChild);
    }
    /* 관련 심화 — 같은 장에 걸린 주제 + body[data-rel] */
    if(topic){
      var rel = TOPICS.filter(function(t){
        return t.id !== topic.id && t.slides.some(function(s){ return topic.slides.indexOf(s) >= 0; });
      });
      (body.getAttribute('data-rel') || '').split(',').map(function(s){ return s.trim(); }).filter(Boolean).forEach(function(x){
        TOPICS.forEach(function(t){ if(t.id === x && rel.indexOf(t) < 0 && t.id !== topic.id) rel.push(t); });
      });
      if(rel.length){
        var r = document.createElement('div'); r.className = 'dp-rel';
        r.innerHTML = '<div class="h">함께 보면 좋은 심화</div><div class="list">' + rel.map(function(t){
          return '<a href="' + esc(t.id) + '.html"><b>' + esc(t.title) + '</b><span>' + esc(t.sub) + ' · ' + t.slides.map(esc).join(' · ') + '</span></a>';
        }).join('') + '</div>';
        main.appendChild(r);
      }
      var f = document.createElement('p'); f.className = 'dp-foot';
      f.textContent = '이 페이지의 수치는 원리를 설명하기 위한 교육용 예시이며 특정 체계의 실제 값이 아닙니다.';
      main.appendChild(f);
    }
  }

  /* ---------- 그림 도우미 ---------- */
  function E(tag, at, parent){
    var e = document.createElementNS(NS, tag);
    if(at) for(var k in at) if(at[k] !== undefined && at[k] !== null) e.setAttribute(k, at[k]);
    if(parent) parent.appendChild(e);
    return e;
  }
  function T(parent, x, y, str, cls, at){
    var t = E('text', Object.assign({x: x, y: y}, cls ? {'class': cls} : {}, at || {}), parent);
    t.textContent = str; return t;
  }
  function figOf(el){ return (el.closest && el.closest('figure.fig')) || el; }
  function ctlBar(fig){
    var c = null;
    [].slice.call(fig.children).forEach(function(ch){ if(ch.classList.contains('fig-ctl')) c = ch; });
    if(!c){ c = document.createElement('div'); c.className = 'fig-ctl'; fig.appendChild(c); }
    return c;
  }
  function onVisible(el, cb){
    if(!('IntersectionObserver' in window)){ cb(true); return; }
    new IntersectionObserver(function(es){ es.forEach(function(e){ cb(e.isIntersecting); }); }, {threshold: 0.05}).observe(el);
  }

  /* 움직이는 그림: fn(t초, dt초) 를 그림이 화면에 보이고 멈춤이 아닐 때만 부른다. 멈춤 · 처음부터 버튼 자동.
     opt.speed = 시간 배율. 모션 줄이기 설정이면 멈춘 채로 시작(t = 0 한 장면). */
  function anim(el, fn, opt){
    opt = opt || {};
    var fig = figOf(el), t = 0, last = null, visible = false, paused = !!(reduce && !opt.force), raf = null;
    var bar = ctlBar(fig);
    var bp = document.createElement('button'); bp.type = 'button';
    var br = document.createElement('button'); br.type = 'button'; br.textContent = '처음부터';
    function label(){ bp.textContent = paused ? '▶ 재생' : '❚❚ 멈춤'; fig.classList.toggle('paused', paused); }
    function frame(now){
      raf = null;
      if(!visible || paused){ last = null; return; }
      var dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now; t += dt * (opt.speed || 1);
      try { fn(t, dt); } catch(err){ console.error(err); paused = true; label(); return; }
      raf = requestAnimationFrame(frame);
    }
    function kick(){ if(!raf && visible && !paused) raf = requestAnimationFrame(frame); }
    bp.addEventListener('click', function(){ paused = !paused; label(); kick(); });
    br.addEventListener('click', function(){ t = 0; last = null; fn(0, 0); if(paused){ paused = false; label(); } kick(); });
    bar.appendChild(bp); bar.appendChild(br); label();
    onVisible(fig, function(v){ visible = v; kick(); });
    fn(0, 0);
    return {
      reset: function(){ t = 0; last = null; fn(0, 0); },
      pause: function(p){ paused = !!p; label(); kick(); },
      time: function(){ return t; }
    };
  }

  /* SMIL(<animate> · <animateMotion>) 그림 — 화면 밖이면 멈추고, 멈춤 버튼을 단다 (<svg data-smil>) */
  function smil(svg){
    var fig = figOf(svg), paused = !!reduce, visible = true;
    var b = document.createElement('button'); b.type = 'button';
    function apply(){
      b.textContent = paused ? '▶ 재생' : '❚❚ 멈춤';
      fig.classList.toggle('paused', paused);
      try { if(paused || !visible) svg.pauseAnimations(); else svg.unpauseAnimations(); } catch(e){}
    }
    b.addEventListener('click', function(){ paused = !paused; apply(); });
    ctlBar(fig).appendChild(b);
    onVisible(fig, function(v){ visible = v; apply(); });
    apply();
  }

  /* 단계 그림: <figure class="fig" data-stepper> 안에 <ol class="st-src"><li data-label="이름">설명</li>…</ol>
     [data-s="k"] 는 k 단계부터 보이고, [data-s-only="k,m"] 는 그 단계에서만, [data-s-dim="k"] 는 k 단계부터 흐리게.
     단계가 바뀌면 figure 에 'dp:step' 이벤트(detail = k, 1부터). figure._setStep(k) 로 바꿀 수 있다. */
  function stepper(fig){
    var src = fig.querySelector('.st-src'); if(!src) return;
    var items = [].slice.call(src.children); src.style.display = 'none';
    var bar = document.createElement('div'); bar.className = 'steps-bar';
    var txt = document.createElement('div'); txt.className = 'steps-txt';
    var prev = document.createElement('button'); prev.type = 'button'; prev.textContent = '◀'; prev.setAttribute('aria-label', '이전 단계');
    var next = document.createElement('button'); next.type = 'button'; next.textContent = '▶'; next.setAttribute('aria-label', '다음 단계');
    var btns = items.map(function(li, k){
      var b = document.createElement('button'); b.type = 'button';
      b.textContent = (k + 1) + '. ' + (li.getAttribute('data-label') || '');
      b.addEventListener('click', function(){ set(k + 1); });
      return b;
    });
    bar.appendChild(prev); btns.forEach(function(b){ bar.appendChild(b); }); bar.appendChild(next);
    fig.appendChild(bar); fig.appendChild(txt);
    var cur = 0;
    function set(k){
      cur = Math.max(1, Math.min(items.length, k));
      btns.forEach(function(b, i){ b.classList.toggle('on', i + 1 === cur); });
      txt.innerHTML = items[cur - 1].innerHTML;
      fig.querySelectorAll('[data-s]').forEach(function(e){ e.classList.toggle('off', +e.getAttribute('data-s') > cur); });
      fig.querySelectorAll('[data-s-only]').forEach(function(e){
        e.classList.toggle('off', e.getAttribute('data-s-only').split(',').map(Number).indexOf(cur) < 0);
      });
      fig.querySelectorAll('[data-s-dim]').forEach(function(e){ e.classList.toggle('dim', cur >= +e.getAttribute('data-s-dim')); });
      fig.dispatchEvent(new CustomEvent('dp:step', {detail: cur}));
    }
    prev.addEventListener('click', function(){ set(cur - 1); });
    next.addEventListener('click', function(){ set(cur + 1); });
    fig._setStep = set;
    set(1);
  }

  /* 조절판: <input type=range data-out="#id" data-fmt="소수자리" data-unit="단위"> 값을 <output id> 에 보인다 */
  function bindOut(root){
    (root || document).querySelectorAll('input[type=range][data-out]').forEach(function(r){
      var o = document.querySelector(r.getAttribute('data-out')); if(!o) return;
      var d = +(r.getAttribute('data-fmt') || 0), u = r.getAttribute('data-unit') || '';
      var up = function(){ o.textContent = (+r.value).toFixed(d) + u; };
      r.addEventListener('input', up); up();
    });
  }

  window.DP = {E: E, T: T, anim: anim, smil: smil, stepper: stepper, bindOut: bindOut, esc: esc, reduce: reduce, topic: topic, topics: TOPICS, back: goBack};

  /* deep.js 는 본문 끝에서 읽히므로 정적 그림은 지금 바로 준비한다.
     페이지 스크립트(이 파일 다음)는 'dp:step' 을 듣고 fig._setStep(1) 로 첫 장면을 다시 그리면 된다. */
  document.querySelectorAll('figure.fig[data-stepper]').forEach(stepper);
  document.querySelectorAll('svg[data-smil]').forEach(smil);
  bindOut();

  /* ---------- 장표 모드 ----------
     페이지 스크립트가 그림을 다 그린 뒤(load · 글꼴 준비) 본문 덩어리(문단 · 상자 · 그림 · 표 · 질문)를
     1280×720 장에 차례로 채운다. 넘치면 다음 장으로, 혼자서도 넘치는 덩어리는 그림 높이를 줄이거나 축소한다.
     장은 클릭 한 번에 통째로 나온다(장 안 단계 전개 없음). 그림 속 단계 버튼 · 조절판은 마우스로 그대로 쓴다. */
  var W = 1280, H = 720;
  function buildDeck(){
    var src = document.querySelector('.dp-wrap main.dp');
    if(!src || body.classList.contains('dk')) return;
    var stage = document.createElement('div'); stage.className = 'dk-stage';
    var deck = document.createElement('main'); deck.className = 'dp dk-deck';
    stage.appendChild(deck); body.appendChild(stage);
    body.classList.add('dk');
    var title = topic ? topic.title : document.title;
    var slides = [], secAt = {}, subs = [];

    src.querySelectorAll('.qa details').forEach(function(d){ d.open = true; });

    function mk(no, name, cont, cls){
      var s = document.createElement('div'); s.className = 'dk-slide measure';
      if(name !== null){
        var h = document.createElement('div'); h.className = 'dk-head';
        h.innerHTML = (no ? '<span class="no">' + no + '</span>' : '') + '<h2>' + esc(name) + '</h2>' + (cont ? '<span class="cont">계속</span>' : '');
        s.appendChild(h);
      }
      var b = document.createElement('div'); b.className = 'dk-body' + (cls ? ' ' + cls : '');
      s.appendChild(b);
      var f = document.createElement('div'); f.className = 'dk-foot';
      f.innerHTML = '<span class="t">' + esc(title) + '</span><span class="chip">교육용 수치</span><span class="pg"></span>';
      s.appendChild(f);
      s._body = b; deck.appendChild(s); slides.push(s);
      return s;
    }
    function over(s){ var b = s._body; return b.scrollHeight > b.clientHeight + 1; }
    function svgOf(el){ return el.tagName === 'FIGURE' ? el.querySelector(':scope > svg') : null; }
    /* 혼자 넘치는 덩어리: 그림은 SVG 높이를 줄이고(가운데 맞춤으로 축소), 나머지는 비율 축소 */
    function shrink(s, el){
      var svg = svgOf(el), b = s._body;
      if(svg){
        var h = svg.getBoundingClientRect().height, ex = b.scrollHeight - b.clientHeight;
        if(!svg._nat) svg._nat = h;
        svg.style.height = Math.max(180, h - ex - 2) + 'px';
        if(!over(s)) return;
      }
      var z = 1;
      while(over(s) && z > .62){ z = Math.round(z * 92) / 100; el.style.zoom = z; }
      if(over(s)) b.classList.add('scroll');
    }
    /* 긴 표 · 목록은 행(항목) 단위로 나눠 다음 장에 이어 붙인다. 여러 행에 걸친 칸(rowspan) 중간에서는 자르지 않는다.
       나눴으면 뒷부분(새 덩어리)을 돌려준다 — 앞부분은 이 장에 남는다. */
    function split(cur, el){
      var tb = el.tagName === 'TABLE' ? el : el.querySelector(':scope > table');
      var box, items, cover;
      if(tb && tb.tBodies[0]){
        box = tb.tBodies[0]; items = [].slice.call(box.rows);
        cover = items.map(function(){ return 0; });
        items.forEach(function(r, i){ [].forEach.call(r.cells, function(c){ for(var j = i + 1; j < i + (c.rowSpan || 1) && j < items.length; j++) cover[j] = 1; }); });
      } else if(/^(UL|OL)$/.test(el.tagName)){
        box = el; items = [].slice.call(el.children); cover = items.map(function(){ return 0; });
      } else return null;
      if(items.length < 4) return null;
      var moved = [];
      while(over(cur) && box.children.length > 1) moved.unshift(box.removeChild(box.lastElementChild));
      var k = items.length - moved.length;
      while(k > 0 && cover[k]){ moved.unshift(box.removeChild(box.lastElementChild)); k--; }
      if(!moved.length) return null;
      if(k < 2){ moved.forEach(function(r){ box.appendChild(r); }); return null; }
      var el2 = el.cloneNode(true);
      var box2 = box === el ? el2 : (el2.tagName === 'TABLE' ? el2 : el2.querySelector(':scope > table')).tBodies[0];
      while(box2.firstChild) box2.removeChild(box2.firstChild);
      moved.forEach(function(r){ box2.appendChild(r); });
      if(el.tagName === 'OL') el2.setAttribute('start', (+(el.getAttribute('start') || 1)) + k);
      el2.removeAttribute('id');
      return el2;
    }
    function place(cur, el, next){
      cur._body.appendChild(el);
      if(!over(cur)) return cur;
      var b = cur._body, many = b.children.length > 1, rest;
      /* 표 · 목록: 이 장에 자리가 넉넉하면 여기서부터 나눈다 */
      if(many && b.clientHeight - (b.scrollHeight - el.offsetHeight) > 220 && (rest = split(cur, el))){
        cur.classList.remove('measure');
        return place(next(), rest, next);
      }
      if(many && svgOf(el)){
        /* 남은 자리가 그림 높이의 70 % 이상이면 이 장에서 조금 줄여 넣는다 */
        var natural = el.offsetHeight, room = b.clientHeight - (b.scrollHeight - natural);
        if(room > 330 && room >= natural * .7){ shrink(cur, el); return cur; }
      }
      if(many){
        b.removeChild(el);
        var last = b.lastElementChild, carry = null;
        if(last && /^H[3-6]$/.test(last.tagName) && b.children.length > 1) carry = last;
        cur.classList.remove('measure');
        cur = next();
        if(carry) cur._body.appendChild(carry);
        cur._body.appendChild(el);
        if(!over(cur)) return cur;
      }
      if((rest = split(cur, el))){
        cur.classList.remove('measure');
        return place(next(), rest, next);
      }
      shrink(cur, el);
      return cur;
    }

    /* 첫 장: 제목 · 요지 · 차례 */
    var secs = [].slice.call(src.children).filter(function(c){ return c.tagName === 'SECTION'; });
    var t0 = mk(null, null, false, ''); t0.classList.add('dk-title');
    var hero = src.querySelector('.dp-hero');
    if(hero) t0._body.appendChild(hero);
    var ag = document.createElement('ol'); ag.className = 'dk-agenda';
    secs.forEach(function(sec){
      var h = sec.querySelector(':scope > h2');
      var li = document.createElement('li'), l = document.createElement('a');
      l.href = '#' + sec.id; l.textContent = h ? (h.getAttribute('data-short') || h.textContent.trim()) : sec.id;
      li.appendChild(l); ag.appendChild(li);
    });
    t0._body.appendChild(ag);
    if(over(t0)) shrink(t0, ag);
    if(over(t0) && hero) shrink(t0, hero);
    t0.classList.remove('measure');

    /* 절마다 */
    secs.forEach(function(sec, k){
      var h = sec.querySelector(':scope > h2');
      var name = h ? h.textContent.trim() : '';
      var no = (k + 1 < 10 ? '0' : '') + (k + 1);
      var cls = sec.className || '';
      var first = mk(no, name, false, cls);
      first.setAttribute('data-sec', sec.id);
      var cur = first;
      [].slice.call(sec.children).forEach(function(el){
        if(el === h) return;
        if(el.tagName === 'H3' || (el.tagName === 'DETAILS' && el.querySelector('summary'))) subs.push({sec: sec.id, el: el});
        cur = place(cur, el, function(){ var s = mk(no, name, true, cls); s.setAttribute('data-sec-cont', sec.id); return s; });
      });
      cur.classList.remove('measure');
    });

    /* 덜 찬 장 채우기 — 같은 절의 뒷장 앞부분을 앞장으로 끌어온다(그림은 원래 높이의 66 % 까지 줄여 맞춤).
       뒷장이 비면 없앤다. 그래도 많이 빈 장은 내용을 가운데에 크게 놓는다(핵심 한 장). */
    function used(s){ var b = s._body, l = b.lastElementChild; return l ? l.getBoundingClientRect().bottom - b.getBoundingClientRect().top : 0; }
    function fitFigs(A){
      if(!over(A)) return true;
      var svgs = [].slice.call(A._body.querySelectorAll(':scope > figure.fig > svg'));
      var hs = svgs.map(function(v){ var h = v.getBoundingClientRect().height; if(!v._nat) v._nat = h; return h; });
      var ex = A._body.scrollHeight - A._body.clientHeight + 2;
      var room = svgs.map(function(v, k){ return Math.max(0, hs[k] - Math.max(220, v._nat * .66)); });
      var tot = room.reduce(function(x, y){ return x + y; }, 0);
      if(tot < ex) return false;
      svgs.forEach(function(v, k){ v.style.height = (hs[k] - room[k] * ex / tot) + 'px'; });
      return !over(A);
    }
    function pull(A, B){
      while(B._body.firstElementChild){
        var e = B._body.firstElementChild;
        var svgs = [].slice.call(A._body.querySelectorAll(':scope > figure.fig > svg')).concat([].slice.call(e.querySelectorAll(':scope > svg')));
        var saved = svgs.map(function(v){ return v.style.height; });
        A._body.appendChild(e);
        if(!e.style.zoom && fitFigs(A)) continue;
        svgs.forEach(function(v, k){ v.style.height = saved[k]; });
        B._body.insertBefore(e, B._body.firstChild);
        break;
      }
      var l = A._body.lastElementChild;
      if(B._body.firstElementChild && l && /^H[3-6]$/.test(l.tagName) && A._body.children.length > 1) B._body.insertBefore(l, B._body.firstChild);
    }
    for(var i = 2; i < slides.length; i++){
      var A = slides[i - 1], B = slides[i], sid = B.getAttribute('data-sec-cont');
      if(!sid || (A.getAttribute('data-sec') || A.getAttribute('data-sec-cont')) !== sid) continue;
      A.classList.add('measure'); B.classList.add('measure');
      var cap = A._body.clientHeight;
      if(used(A) < cap * .6 || used(B) < cap * .35){
        pull(A, B);
        if(!B._body.children.length){ slides.splice(i, 1); B.remove(); i--; }
      }
      A.classList.remove('measure'); B.classList.remove('measure');
    }
    slides.forEach(function(s, i){
      if(i === 0) return;
      s.classList.add('measure');
      if(used(s) < s._body.clientHeight * .35){
        s.classList.add('dk-sparse');
        if(over(s)) s.classList.remove('dk-sparse');
      }
      s.classList.remove('measure');
    });

    /* 끝 장: 함께 보면 좋은 심화 · 교육용 문구 */
    var rel = src.querySelector('.dp-rel'), ft = src.querySelector('.dp-foot');
    var last = mk(null, '함께 보면 좋은 심화', false, 'dk-end');
    if(rel){ var rh = rel.querySelector('.h'); if(rh) rh.remove(); last._body.appendChild(rel); }
    if(ft) last._body.appendChild(ft);
    var bk = document.createElement('p'); bk.className = 'dk-back';
    bk.innerHTML = '<kbd>Esc</kbd> 강의로 돌아가기' + (backP ? ' · ' + esc(backP) : '');
    last._body.appendChild(bk);
    if(over(last) && rel) shrink(last, rel);
    last.classList.remove('measure');

    slides.forEach(function(s, i){
      s.querySelector('.pg').textContent = (i + 1) + ' / ' + slides.length;
      if(s.hasAttribute('data-sec')) secAt[s.getAttribute('data-sec')] = i;
    });
    var bar = document.createElement('div'); bar.className = 'dk-bar'; stage.appendChild(bar);

    /* 왼쪽 목차 — 늘 보인다. 절 · 소제목(h3) · 예상 질문을 누르면 그 내용이 있는 장으로 */
    function slideOf(el){ for(var i = 0; i < slides.length; i++) if(slides[i].contains(el)) return i; return -1; }
    var toc = document.createElement('nav'); toc.className = 'dk-toc'; toc.setAttribute('aria-label', '목차');
    var th = '<div class="h">목차</div><button type="button" class="dk-toc-sec dk-toc-top" data-go="0"><b>··</b>표지 · 차례</button>';
    secs.forEach(function(sec, k){
      var h = sec.querySelector(':scope > h2');
      var nm = h ? (h.getAttribute('data-short') || h.textContent.trim()) : sec.id;
      th += '<button type="button" class="dk-toc-sec" data-go="' + secAt[sec.id] + '" data-sec="' + esc(sec.id) + '" title="' + esc(h ? h.textContent.trim() : nm) + '"><b>' + (k + 1 < 10 ? '0' : '') + (k + 1) + '</b>' + esc(nm) + '</button>';
      subs.forEach(function(x, xi){
        if(x.sec !== sec.id) return;
        var i = slideOf(x.el); if(i < 0) return;
        if(x.el.tagName === 'DETAILS'){
          var q = x.el.querySelector('summary').textContent.trim();
          th += '<button type="button" class="dk-toc-q" data-go="' + i + '" data-sub="' + xi + '" data-of="' + esc(sec.id) + '" title="' + esc(q) + '">' + esc(q) + '</button>';
        } else {
          th += '<button type="button" class="dk-toc-sub" data-go="' + i + '" data-of="' + esc(sec.id) + '">' + esc(x.el.textContent.trim()) + '</button>';
        }
      });
    });
    th += '<button type="button" class="dk-toc-sec dk-toc-end" data-go="' + (slides.length - 1) + '"><b>··</b>함께 보면 좋은 심화</button>';
    toc.innerHTML = th;
    body.appendChild(toc);
    var tocItems = [].slice.call(toc.querySelectorAll('[data-go]'));
    var picked = null;
    toc.addEventListener('click', function(e){
      var b = e.target.closest('[data-go]'); if(!b) return;
      picked = b; go(+b.getAttribute('data-go'), true); b.blur();
      /* 고른 예상 질문은 장 안에서도 짚어 준다 */
      var x = b.hasAttribute('data-sub') ? subs[+b.getAttribute('data-sub')] : null;
      if(x) x.el.classList.add('dk-pick');
    });
    function markToc(){
      var secOn = null;
      tocItems.forEach(function(b){ if(b.classList.contains('dk-toc-sec') && +b.getAttribute('data-go') <= cur) secOn = b; });
      var sid = secOn && secOn.getAttribute('data-sec');
      var hit = tocItems.filter(function(b){ return !b.classList.contains('dk-toc-sec') && +b.getAttribute('data-go') === cur; });
      if(picked && +picked.getAttribute('data-go') === cur && !picked.classList.contains('dk-toc-sec')) hit = [picked];
      tocItems.forEach(function(b){
        b.classList.toggle('cur', b === secOn);
        b.classList.toggle('in', !!sid && b.getAttribute('data-of') === sid);
        b.classList.toggle('on', hit.indexOf(b) >= 0);
      });
      var t = hit[0] || secOn;
      if(t){
        var tr = t.getBoundingClientRect(), cr = toc.getBoundingClientRect();
        if(tr.top < cr.top + 30 || tr.bottom > cr.bottom - 20) toc.scrollTop += tr.top - cr.top - cr.height / 3;
      }
    }

    function fit(){
      var r = stage.getBoundingClientRect(), sc = Math.min(r.width / W, r.height / H);
      deck.style.transform = 'translate(' + ((r.width - W * sc) / 2) + 'px,' + ((r.height - H * sc) / 2) + 'px) scale(' + sc + ')';
    }
    var cur = -1;
    function go(i, fromToc){
      i = Math.max(0, Math.min(slides.length - 1, i));
      if(!fromToc) picked = null;
      deck.querySelectorAll('.dk-pick').forEach(function(d){ d.classList.remove('dk-pick'); });
      if(i === cur){ markToc(); return; }
      if(cur >= 0) slides[cur].classList.remove('on');
      cur = i; slides[i].classList.add('on');
      bar.style.width = ((i + 1) / slides.length * 100) + '%';
      var ae = document.activeElement; if(ae && ae !== body && ae.blur && deck.contains(ae)) ae.blur();
      try { history.replaceState(null, '', location.pathname + location.search + '#p' + (i + 1)); } catch(e){}
      markToc();
    }
    function fromHash(){
      var h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch(e){}
      if(!h) return -1;
      var m = /^p(\d+)$/.exec(h); if(m) return +m[1] - 1;
      if(secAt[h] !== undefined) return secAt[h];
      var el = document.getElementById(h);
      if(el) for(var i = 0; i < slides.length; i++) if(slides[i].contains(el)) return i;
      return -1;
    }
    window.addEventListener('hashchange', function(){ var i = fromHash(); if(i >= 0) go(i); });
    window.addEventListener('resize', fit);

    /* 발표 장표처럼 화면 오른쪽 절반 클릭 = 다음 장, 왼쪽 절반 = 이전 장. 버튼 · 조절판 · 링크 · 끌기 · 글 고르기는 넘기지 않는다.
       마우스 오른쪽 단추 = 이전 장 */
    var down = null;
    stage.addEventListener('pointerdown', function(e){ down = [e.clientX, e.clientY]; });
    stage.addEventListener('click', function(e){
      if(e.button !== 0 || e.target.closest('a,button,input,select,textarea,label,summary,.ctl,.steps-bar,.fig-ctl')) return;
      if(down && Math.abs(e.clientX - down[0]) + Math.abs(e.clientY - down[1]) > 6) return;
      if(window.getSelection && String(window.getSelection())) return;
      var r = stage.getBoundingClientRect();
      go(e.clientX < r.left + r.width / 2 ? cur - 1 : cur + 1);
    });
    stage.addEventListener('contextmenu', function(e){
      if(e.target.closest('a,input,select,textarea')) return;
      e.preventDefault(); go(cur - 1);
    });
    document.addEventListener('keydown', function(e){
      if(e.metaKey || e.ctrlKey || e.altKey) return;
      var tg = e.target, k = e.key;
      if(tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName))) return;
      if(tg && tg.tagName === 'BUTTON' && (k === ' ' || k === 'Enter')) return;
      if(k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Enter') go(cur + 1);
      else if(k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') go(cur - 1);
      else if(k === 'Home') go(0);
      else if(k === 'End') go(slides.length - 1);
      else if((k === 'f' || k === 'F') && EMBED) return;
      else if(k === 'f' || k === 'F'){
        var d = document;
        if(d.fullscreenElement) d.exitFullscreen(); else if(d.documentElement.requestFullscreen) d.documentElement.requestFullscreen().catch(function(){});
      }
      else return;
      e.preventDefault();
    });

    fit();
    var start = fromHash();
    go(start >= 0 ? start : 0);
    body.classList.remove('dk-pending');
    body.classList.add('dk-ready');
    DP.deck = {go: go, cur: function(){ return cur; }, n: slides.length, slides: slides};
  }
  if(DECK_MODE){
    var boot = function(){
      var f = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      f.then(function(){ requestAnimationFrame(function(){ try { buildDeck(); } catch(err){ console.error(err); body.classList.remove('dk-pending'); } }); });
    };
    if(document.readyState === 'complete') boot(); else window.addEventListener('load', boot);
  }
})();
