/* =========================================================
   비행제어 개론 — 심화 자료 공통 동작   (검사: node lecture/deep/deep.test.js)
   · 상단 「강의로 돌아가기」: 장표에서 넘어온 장 · 단계로 돌아간다 (sessionStorage 'fc-deck-ret').
     장표를 거치지 않고 열었으면 registry 의 첫 장(P번호)으로. Esc · Backspace 도 같은 동작.
   · 목차(h2) · 관련 심화 · 화살표 표식(#a-k · #a-o · #a-t · #a-g) 을 자동으로 만든다.
   · 그림 도우미 window.DP — E · T(SVG 만들기), anim(움직이는 그림), smil(SMIL 그림 멈춤), stepper(단계 그림)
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
  function goBack(){ location.href = backHref; }

  /* ---------- 상단 줄 ---------- */
  var top = document.createElement('header'); top.className = 'dp-top';
  var a = document.createElement('a'); a.className = 'dp-back'; a.href = backHref;
  a.innerHTML = '<span aria-hidden="true">←</span> 강의로 돌아가기' + (backP ? ' <span class="p">· ' + esc(backP) + '</span>' : '');
  top.appendChild(a);
  var cr = document.createElement('div'); cr.className = 'crumb';
  cr.innerHTML = '비행제어 개론 · 심화' + (topic ? ' · <b>' + esc(topic.title) + '</b>' : '');
  top.appendChild(cr);
  var sp = document.createElement('div'); sp.className = 'sp'; top.appendChild(sp);
  var kb = document.createElement('div'); kb.className = 'kb'; kb.innerHTML = '<kbd>Esc</kbd> 돌아가기'; top.appendChild(kb);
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
})();
