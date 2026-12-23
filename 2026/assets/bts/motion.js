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
  slides.forEach(function(s){
    if(s.classList.contains('sect')) sweep(s, [-160, 700, 500, 720, 1000, 520, 2100, 160], 1);
    if(s.classList.contains('end')) sweep(s, [860, 1340, 1260, 1000, 1740, 560, 2480, -120], 7);
  });

  /* 59명 장: 순서 번호 */
  document.querySelectorAll('.cast.tight').forEach(function(c){ [].forEach.call(c.children, function(p, i){ p.style.setProperty('--i', i); }); });

  /* 영상 장: 들어오면 처음부터 재생, 나가면 멈춤, 끝나면 다음 장 */
  document.addEventListener('deck:go', function(ev){
    slides.forEach(function(s, i){
      var v = s.querySelector('video'); if(!v) return;
      if(i === ev.detail.cur){ try { v.currentTime = 0; } catch(e){} var p = v.play(); if(p && p.catch) p.catch(function(){ v.muted = true; v.play().catch(function(){}); }); }
      else v.pause();
    });
  });
  document.querySelectorAll('.slide.video video').forEach(function(v){
    v.addEventListener('ended', function(){ if(v.closest('.slide').classList.contains('active')) window.__deck.go(window.__deck.cur() + 1); });
    v.addEventListener('error', function(){ v.style.display = 'none'; });
  });
})();
