/* bts.html 전용 모션 — deck.js 다음에 읽는다. 모양은 모두 직접 그린 일반적인 무인기 윤곽(로고 · CI 도형 아님). */
(function(){
  var NS = 'http://www.w3.org/2000/svg';
  /* 위에서 본 무인기 (기수 오른쪽, 중심 0,0, 가로 -60…60) */
  var DRONE = '<path d="M60 0C52-7 36-9 18-9L-46-7C-54-6-58-3-60 0C-58 3-54 6-46 7L18 9C36 9 52 7 60 0Z"/><path d="M22-8L-18-62L-34-62L-22-8Z"/><path d="M22 8L-18 62L-34 62L-22 8Z"/><path d="M-38-7L-52-28L-60-28L-54-6Z"/><path d="M-38 7L-52 28L-60 28L-54 6Z"/>';
  function drone(cls){ var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '-64 -64 128 128'); s.setAttribute('class', cls || ''); s.setAttribute('aria-hidden', 'true'); s.innerHTML = DRONE; return s; }
  var slides = [].slice.call(document.querySelectorAll('.slide'));

  /* 길잡이 무인기: 위쪽 탭 줄이 비행 경로, 위치가 진행률 (deck.js 가 만든 .rail 에 붙인다) */
  var rails = slides.map(function(s){ return s.querySelector(':scope > .rail'); }), on = rails.filter(Boolean).length, k = 0;
  rails.forEach(function(r){
    if(!r) return;
    var p = function(x){ return (2 + 96 * Math.max(0, x) / (on - 1)).toFixed(2) + '%'; };
    var f = document.createElement('div'); f.className = 'fly fx';
    f.style.setProperty('--p0', k ? p(k - 1) : '0%'); f.style.setProperty('--p1', p(k)); k++;
    f.appendChild(document.createElement('i')); f.appendChild(drone()); r.appendChild(f);
  });
  /* 감지기 훑기: 그림이 있는 본문 장 */
  slides.forEach(function(s){
    var m = s.querySelector(':scope > .main');
    if(m && m.querySelector('.shot')){ var sc = document.createElement('div'); sc.className = 'scan fx'; m.appendChild(sc); }
  });

  /* 간지: 한 대가 가로지른다 · 맺음: 일곱 대가 V 편대로. pts = 3차 베지어 [x0,y0, x1,y1, x2,y2, x3,y3] */
  function sweep(slide, pts, count){
    var d = function(ox, oy){ var q = pts.map(function(v, i){ return Math.round(v + (i % 2 ? oy : ox)); }); return 'M' + q[0] + ' ' + q[1] + 'C' + q.slice(2).join(' '); };
    var dx = pts[6] - pts[0], dy = pts[7] - pts[1], L = Math.sqrt(dx * dx + dy * dy), ux = dx / L, uy = dy / L;   // 진행 방향
    var w = document.createElement('div'); w.className = 'sweep fx';
    w.innerHTML = '<svg class="tr" viewBox="0 0 1920 1080" preserveAspectRatio="none"><path d="' + d(0, 0) + '"/></svg>';
    for(var i = 0; i < count; i++){
      var row = Math.ceil(i / 2), side = i % 2 ? -1 : 1;
      var e = drone('d' + (i ? '' : ' ld')); e.style.offsetPath = "path('" + d(-ux * row * 96 - uy * side * row * 70, -uy * row * 96 + ux * side * row * 70) + "')";
      w.appendChild(e);
    }
    slide.appendChild(w);
  }
  /* 간지 효과. 주소 끝에 ?fx=0 (예전: 무인기가 가로지름) · 1 (빛줄기가 패턴을 훑음, 기본) · 2 (패턴이 한 줄씩 세워짐) · 12 (둘 다) */
  var FX = (/[?&]fx=(\d+)/.exec(location.search) || [0, '1'])[1];
  function sectFx(s){
    if(FX === '0'){ sweep(s, [-160, 700, 500, 720, 1000, 520, 2100, 160], 1); return; }
    var pat = s.querySelector(':scope > .pat'); if(!pat) return;
    if(FX.indexOf('2') >= 0){ var sl = document.createElement('div'); sl.className = 'slats fx'; for(var i = 0; i < 24; i++){ var b = document.createElement('i'); b.style.setProperty('--i', i); sl.appendChild(b); } pat.after(sl); }
    if(FX.indexOf('1') >= 0){ var g = document.createElement('div'); g.className = 'glint fx' + (FX.indexOf('2') >= 0 ? ' late' : ''); g.appendChild(document.createElement('i')); (s.querySelector(':scope > .slats') || pat).after(g); }
  }
  slides.forEach(function(s){
    if(s.classList.contains('sect')) sectFx(s);
    if(s.classList.contains('end')) sweep(s, [860, 1340, 1260, 1000, 1740, 560, 2480, -120], 7);
  });

  /* ---- 큰 그림 배치: 그림이 둘 이상인 본문 장은 그림을 한 장씩 크게 보여 준다 (→ 로 다음 그림, deck.js 의 단계 기능).
     왼쪽 = 큰 그림(설명은 그림 위에), 오른쪽 = 그림 차례 · 한 줄 메시지 · 참여 인원. 그림은 2배 확대본(scene2x)을 쓴다. ---- */
  document.querySelectorAll('.slide.body').forEach(function(s){
    var main = s.querySelector('.main'); if(!main || s.hasAttribute('data-steps')) return;
    var shots = [].slice.call(main.querySelectorAll('.shot')); if(shots.length < 2) return;
    var side = [];
    (function walk(n){ [].slice.call(n.children).forEach(function(c){ if(c.classList.contains('shot')) return; if(c.querySelector('.shot')) walk(c); else if(!c.classList.contains('fx')) side.push(c); }); })(main);
    var hero = document.createElement('div'), col = document.createElement('div'), list = document.createElement('ol');
    hero.className = 'hbig'; /* 'hero' 는 표지의 제목 영역 이름이라 쓰면 안 된다 */ hero.setAttribute('data-a', ''); col.className = 'hside'; list.className = 'hlist'; list.setAttribute('data-a', ''); list.style.setProperty('--d', '.3s');
    shots.forEach(function(f, i){
      f.removeAttribute('data-a'); f.removeAttribute('style');
      var im = f.querySelector('.im img'); if(im && /\/scene\//.test(im.getAttribute('src'))) im.src = im.getAttribute('src').replace('/scene/', '/scene2x/');
      var b = f.querySelector('figcaption b'), li = document.createElement('li'); li.textContent = b ? b.textContent : ''; list.appendChild(li);
      var n = document.createElement('span'); n.className = 'hn'; n.textContent = (i + 1) + ' / ' + shots.length; f.appendChild(n);
      hero.appendChild(f);
    });
    col.appendChild(list); side.forEach(function(c){ col.appendChild(c); });
    var who = col.querySelector('.cgs, .cast');   // 빌드업: 사업 장마다 '이 장면 뒤의 사람들 N명'
    if(who){ var names = {}; [].forEach.call(col.querySelectorAll('.cast .p'), function(p){ names[p.getAttribute('data-name')] = 1; });
      var w = document.createElement('div'); w.className = 'hwho'; w.innerHTML = '이 장면 뒤의 사람들 <b>' + Object.keys(names).length + '</b>명'; who.parentNode.insertBefore(w, who); who.classList.add('hwho-next'); }
    var np = col.querySelectorAll('.cast .p').length; col.classList.add(np > 18 ? 'many' : np > 11 ? 'some' : 'few');   // 사람 수에 맞춰 얼굴 크기를 고른다
    [].slice.call(main.children).forEach(function(c){ if(!c.classList.contains('fx')) main.removeChild(c); });
    main.insertBefore(col, main.firstChild); main.insertBefore(hero, col); main.classList.add('heroed');
    s.setAttribute('data-steps', shots.length - 1);
    var show = function(){ var k = +(s.getAttribute('data-step') || 0); shots.forEach(function(f, i){ f.classList.toggle('cur', i === k); }); [].forEach.call(list.children, function(li, i){ li.classList.toggle('cur', i === k); li.classList.toggle('done', i < k); }); };
    show(); document.addEventListener('deck:step', show); document.addEventListener('deck:go', show);
  });

  /* ---- 작은 영웅들(UNSUNG HEROES): 59명이 잿빛으로 서 있다가, 사업을 하나씩 부를 때마다 그 일을 한 사람들에게 불이 켜진다 → 마지막엔 모두 ---- */
  var hs = document.querySelector('.slide.heroes'), SBD = window.SB;
  if(hs && SBD && SBD.credits){
    var PJ = [['UH-60 성능개량', /^UH-60/], ['타격무인기 개발', /^타격무인기/], ['저피탐 무인편대기', /^저피탐/], ['MUAV 기술변경', /^MUAV/], ['개방형 무인기 플랫폼', /^개방형/], ['AI Pilot', /^AI Pilot/], ['AI 항공 MRO', /^AI 항공 MRO/]].map(function(r){
      var set = {}; Object.keys(SBD.credits).forEach(function(k){ if(r[1].test(k)) SBD.credits[k].groups.forEach(function(g){ g.names.forEach(function(n){ set[n] = 1; }); }); }); return {t: r[0], set: set, n: Object.keys(set).length}; });
    var ps = [].slice.call(hs.querySelectorAll('.cast .p')), hbNo = hs.querySelector('.hb-no'), hbT = hs.querySelector('.hb-t'), hbN = hs.querySelector('.hb-n'), hb = hs.querySelector('.hb'), timers = [];
    var banner = function(no, t, n){ hbNo.textContent = no; hbT.textContent = t; hbN.textContent = n; hb.classList.remove('tick'); void hb.offsetWidth; hb.classList.add('tick'); };
    var reset = function(){ timers.forEach(clearTimeout); timers = []; hs.classList.remove('seq', 'all'); ps.forEach(function(p){ p.classList.remove('lit', 'now'); }); banner('BTS 2026', '장면 뒤에는, 언제나 사람이 있었다.', ''); };
    var run = function(){
      reset(); if(matchMedia('(prefers-reduced-motion:reduce)').matches) return;
      timers.push(setTimeout(function(){ hs.classList.add('seq'); }, 2600));
      PJ.forEach(function(pj, i){ timers.push(setTimeout(function(){
        banner('0' + (i + 1) + ' / 07', pj.t, pj.n + '명');
        ps.forEach(function(p){ var on = !!pj.set[p.getAttribute('data-name')]; p.classList.toggle('now', on); if(on) p.classList.add('lit'); });
      }, 3600 + i * 1900)); });
      timers.push(setTimeout(function(){ hs.classList.add('all'); ps.forEach(function(p){ p.classList.remove('now'); p.classList.add('lit'); }); banner('BTS 2026', '드러나지 않은 자리에서 2026년을 만든 사람들', ps.length + '명'); }, 3600 + PJ.length * 1900 + 400));
    };
    document.addEventListener('deck:go', function(){ if(hs.classList.contains('active')) run(); else reset(); });
    if(hs.classList.contains('active')) run();
    window.__heroes = {run: run, projects: PJ};
  }

  /* ---- 조립 장면: 3D 렌더 그림을 삼각형 조각으로 잘라 흩어 놓고, 덧그림(감지기 · 조종면 · 신호)의 자리는 렌더가 알려 준 좌표로 잡는다 ---- */
  var uav = document.getElementById('uav'), P = window.UAV_PTS;
  if(uav && P){
    var IMG = 'assets/bts/uav/', W = 1600, H = 1000;
    var pt = function(k){ return [P[k][0] * W, P[k][1] * H]; }, f = function(v){ return v.toFixed(1); };
    var img = function(n, cls){ return '<image class="' + cls + '" href="' + IMG + 'p' + n + '.png" width="' + W + '" height="' + H + '"/>'; };
    var defs = '', shards = '';
    (window.UAV_SHARDS || []).forEach(function(s, n){   // 조각은 tools/build_uav_shards.py 가 미리 골라 둔다 (빈 조각 제외 · 잿빛 그림 사용)
      var q = s.p; defs += '<clipPath id="sh' + n + '"><polygon points="' + q[0] + ',' + q[1] + ' ' + q[2] + ',' + q[3] + ' ' + q[4] + ',' + q[5] + '"/></clipPath>';
      shards += '<g class="part" clip-path="url(#sh' + n + ')" style="--tx:' + s.tx + 'px;--ty:' + s.ty + 'px;--r:' + s.r + 'deg;transform-origin:' + s.c[0] + 'px ' + s.c[1] + 'px">' + img('0g', '') + '</g>';
    });
    var nose = pt('nose'), mid = pt('mid'), ux = nose[0] - mid[0], uy = nose[1] - mid[1], L = Math.sqrt(ux * ux + uy * uy); ux /= L; uy /= L;
    var arc = function(R, k){ var cx = nose[0] + ux * 30, cy = nose[1] + uy * 30, a0 = Math.atan2(uy, ux), s = .62;
      var p0 = [cx + R * Math.cos(a0 - s), cy + R * Math.sin(a0 - s)], p1 = [cx + R * Math.cos(a0 + s), cy + R * Math.sin(a0 + s)];
      return '<path class="wave" style="--k:' + k + '" d="M' + f(p0[0]) + ' ' + f(p0[1]) + 'A' + R + ' ' + R + ' 0 0 1 ' + f(p1[0]) + ' ' + f(p1[1]) + '"/>'; };
    var dot = function(k, R, i){ var p = pt(k); return '<circle class="av" style="--k:' + i + '" cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="' + R + '"/>'; };
    var line = function(k){ var p = pt(k); return 'M' + f(mid[0]) + ' ' + f(mid[1]) + 'L' + f(p[0]) + ' ' + f(p[1]); };
    var ringAt = function(k){ var p = pt(k); return '<circle class="hg" cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="34"/>'; };
    uav.innerHTML = '<defs>' + defs + '</defs><g class="ship"><g class="shards">' + shards + '</g>' + img(0, 'whole') + img(1, 'pose p1') + img(2, 'pose p2') + img(3, 'pose p3') + img(4, 'pose p4') + '</g>' +
      '<g class="ship">' + ringAt('elevL') + ringAt('elevR') + ringAt('rudder') +
      '<path class="bus" d="' + ['fwd', 'elevL', 'elevR', 'rudder'].map(line).join('') + 'M' + f(pt('fwd')[0]) + ' ' + f(pt('fwd')[1]) + 'L' + f(nose[0] - ux * 60) + ' ' + f(nose[1] - uy * 60) + '"/>' +
      '<circle class="ring" cx="' + f(mid[0]) + '" cy="' + f(mid[1]) + '" r="15"/><circle class="core" cx="' + f(mid[0]) + '" cy="' + f(mid[1]) + '" r="16"/>' +
      '<circle class="av" style="--k:0" cx="' + f(nose[0] - ux * 26) + '" cy="' + f(nose[1] - uy * 26) + '" r="15"/>' + dot('wingL', 11, 1) + dot('wingR', 11, 2) + arc(70, 0) + arc(110, 1) + arc(150, 2) + '</g>';
  }

  /* 맺음 장: 큰 2027 이 화면 한가운데에서 문장 속 제자리로 — 제자리 좌표를 재서 넘겨 준다 */
  var yr = document.querySelector('.fin .year');
  if(yr){
    var place = function(){ var x = 0, y = 0, e = yr; while(e && !e.classList.contains('slide')){ x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
      yr.style.setProperty('--mx', (960 - x - yr.offsetWidth / 2) + 'px'); yr.style.setProperty('--my', (540 - y - yr.offsetHeight / 2) + 'px'); };
    place(); if(document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  }

  /* 59명 장: 순서 번호 */
  document.querySelectorAll('.cast.tight').forEach(function(c){ [].forEach.call(c.children, function(p, i){ p.style.setProperty('--i', i); }); });

  /* ---- 여는 영상 (lecture 와 같은 방식) ----
     첫 장으로 열리면(주소에 #2 이상이 없고 ?nointro 아님) 검은 화면에서 기다린다 → 클릭 · Space · Enter · → 로 영상(소리 포함)
     → 끝나면 표지. 영상 중 ← → = 10초 되감기 · 빨리감기, 클릭 = 멈춤/재생, PageDown · Space · Enter · 건너뛰기 = 표지로, Esc = 바로 표지.
     장표에서 I = 다시 보기. */
  var intro = document.getElementById('intro');
  if(intro){
    var iv = intro.querySelector('video'), seek = intro.querySelector('.i-seek'), hint = intro.querySelector('.i-hint'), seekT = 0;
    iv.volume = .45;   // lecture 와 같은 크기
    var st = function(){ return intro.classList.contains('on') ? intro.getAttribute('data-st') : ''; };
    var open = function(){ try { iv.pause(); iv.currentTime = 0; } catch(e){} intro.classList.remove('i-muted'); cnt.classList.remove('on'); outro.classList.remove('on'); shown = ''; intro.setAttribute('data-st', 'ready'); intro.classList.add('on'); };
    var close = function(){ iv.pause(); intro.classList.remove('on'); intro.removeAttribute('data-st'); };
    var play = function(){
      intro.setAttribute('data-st', 'video'); iv.muted = false;
      var p = iv.play();
      if(p && p.catch) p.catch(function(){ iv.muted = true; intro.classList.add('i-muted'); hint.textContent = '소리가 꺼진 채 재생 중 — 클릭하면 켜집니다'; iv.play().catch(close); });
    };
    var jump = function(d){ try { iv.currentTime = Math.max(0, Math.min((iv.duration || 0) - .2, iv.currentTime + d)); } catch(e){}
      seek.textContent = (d < 0 ? '◀ ' : '') + Math.abs(d) + '초' + (d > 0 ? ' ▶' : ''); seek.classList.add('on'); clearTimeout(seekT); seekT = setTimeout(function(){ seek.classList.remove('on'); }, 500); };
    /* 영상 속 시각(초): 79.0 = 무인기가 표적에 닿는 순간 → 그 10초 전부터 10…1 을 센다. 80.05 부터는 영상의 맺음 로고 → 「BTS 이제 시작합니다」 로 덮는다(소리는 끝까지).
       화면은 매번 지금 시각으로 다시 정하므로 되감기 · 빨리감기에도 맞는다. */
    var T_HIT = 79.0, T_OUT = 80.05, cnt = intro.querySelector('.i-count'), cb = cnt.querySelector('b'), outro = intro.querySelector('.i-out'), shown = '';
    var sync = function(){
      var t = iv.currentTime, left = T_HIT - t, n = left > 0 && left <= 10 ? String(Math.ceil(left)) : '';
      if(n !== shown){ shown = n; cnt.classList.toggle('on', !!n); if(n){ cb.textContent = n; cb.classList.remove('tick'); void cb.offsetWidth; cb.classList.add('tick'); } }
      outro.classList.toggle('on', t >= T_OUT);
    };
    (function loop(){ if(st() === 'video') sync(); requestAnimationFrame(loop); })();
    iv.addEventListener('seeked', sync); iv.addEventListener('timeupdate', sync);
    iv.addEventListener('ended', function(){ if(st() === 'video') close(); });
    iv.addEventListener('error', function(){ if(st() === 'video') close(); });
    intro.querySelector('.i-skip').addEventListener('click', function(e){ e.stopPropagation(); close(); });
    intro.addEventListener('click', function(e){
      e.stopPropagation();
      if(st() === 'ready') play();
      else if(intro.classList.contains('i-muted')){ iv.muted = false; intro.classList.remove('i-muted'); }
      else if(iv.paused) iv.play(); else iv.pause();
    });
    ['touchstart', 'touchend'].forEach(function(t){ intro.addEventListener(t, function(e){ e.stopPropagation(); }, {passive: true}); });
    window.addEventListener('keydown', function(e){
      if(e.metaKey || e.ctrlKey || e.altKey) return;
      var s = st(), k = e.key;
      if(!s){ if(k === 'i' || k === 'I' || k === 'ㅑ'){ open(); e.preventDefault(); e.stopPropagation(); } return; }
      e.stopPropagation();   // 영상이 떠 있는 동안에는 장표가 넘어가지 않게
      if(k === 'f' || k === 'F') return void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(function(){}));
      e.preventDefault();
      if(k === 'Escape') close();
      else if(s === 'ready'){ if(k === ' ' || k === 'Enter' || k === 'ArrowRight' || k === 'PageDown') play(); }
      else if(k === 'ArrowLeft') jump(-10); else if(k === 'ArrowRight') jump(10);
      else if(k === ' ' || k === 'Enter' || k === 'PageDown') close();
    }, true);
    if(!/[?&]nointro\b/.test(location.search) && !/^#([2-9]|\d\d)/.test(location.hash)) open();
    window.__intro = {open: open, close: close, state: st};
  }
})();
