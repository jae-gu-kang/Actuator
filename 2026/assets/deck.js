/* 장표 엔진 — index.html · bts.html 이 함께 쓴다. 장표별 설정은 window.DECK, 자료는 window.SB · window.FACES */
(function(){
  var SB = window.SB || {}; SB.scenes = SB.scenes || {}; SB.people = SB.people || []; SB.real = SB.real || []; SB.credits = SB.credits || {};
  var CFG = window.DECK || {}, FACES = window.FACES || {hi: [], lo: []};
  var SCENE_DIR = CFG.sceneDir || 'assets/scene/', TAG = CFG.tag || 'AI 생성 이미지';
  var body = document.body, de = document.documentElement;
  var slides = [].slice.call(document.querySelectorAll('.slide')), total = slides.length, cur = -1;

  /* ---- 사진 바꿔 끼우기: photos/<장면번호>.jpg|png , photos/face/<이름>.jpg|png 가 있으면 그것을 쓴다 ---- */
  function swap(img, base, done){
    var exts = ['jpg', 'png'], i = 0;
    (function next(){
      if(i >= exts.length) return;
      var t = new Image();
      t.onload = function(){ img.src = t.src; if(done) done(); };
      t.onerror = function(){ i++; next(); };
      t.src = base + '.' + exts[i];
    })();
  }

  /* ---- 그림 ---- */
  document.querySelectorAll('.shot[data-scene]').forEach(function(f){
    var id = f.getAttribute('data-scene'), sc = SB.scenes[id] || {};
    var box = document.createElement('div'); box.className = 'im';
    var img = document.createElement('img'); img.alt = sc.title || id; img.src = SCENE_DIR + id + '.jpg';
    var tag = document.createElement('i');
    var real = SB.real.indexOf(id) >= 0;
    tag.textContent = real ? '실제 영상' : TAG; if(real) tag.className = 'real';
    box.appendChild(img); box.appendChild(tag);
    f.insertBefore(box, f.firstChild);
    swap(img, 'photos/' + id, function(){ tag.textContent = '실제 사진'; tag.className = 'real'; f.setAttribute('data-photo', ''); });
  });

  /* ---- 사람 ---- */
  function chip(name, role){
    var p = document.createElement('span'); p.className = 'p'; p.setAttribute('data-name', name);
    /* 얼굴: 인물사진/ 에서 만든 고해상도(facehi) → 스토리보드에서 꺼낸 것(face) → 없으면 성 한 글자 */
    var img = document.createElement('img'); img.alt = '';
    if(FACES.hi.indexOf(name) >= 0) img.src = 'assets/facehi/' + name + '.jpg';
    else if(FACES.lo.indexOf(name) >= 0) img.src = 'assets/face/' + name + '.jpg';
    else { img.style.display = 'none'; var ph = document.createElement('span'); ph.className = 'ph'; ph.textContent = name.charAt(0); p.appendChild(ph);
           img.addEventListener('load', function(){ img.style.display = ''; ph.remove(); }); }
    var b = document.createElement('span'); b.textContent = name;
    p.appendChild(img); p.appendChild(b);
    if(role){ var s = document.createElement('small'); s.textContent = role; p.appendChild(s); }
    swap(img, 'photos/face/' + name);
    return p;
  }
  /* 참여인원 묶음: <div class="cgs" data-credit="타격무인기" data-size="s"> → 섹션(BTSA …)별 이름표 + 얼굴 */
  document.querySelectorAll('[data-credit]').forEach(function(el){
    var only = (el.getAttribute('data-only') || '').split(',').filter(Boolean), size = el.getAttribute('data-size') || '';
    var onlyLabel = el.getAttribute('data-only-label');
    el.getAttribute('data-credit').split('|').forEach(function(key){
      ((SB.credits[key] || {}).groups || []).forEach(function(g){
        if(onlyLabel && g.label !== onlyLabel) return;
        var names = g.names.filter(function(n){ return !only.length || only.indexOf(n) >= 0; });
        if(!names.length) return;
        var w = document.createElement('div'); w.className = 'cg';
        if(g.label){ var l = document.createElement('span'); l.className = 'label'; l.textContent = g.label; w.appendChild(l); }
        var c = document.createElement('div'); c.className = 'cast ' + size; c.setAttribute('data-filled', '');
        names.forEach(function(n){ c.appendChild(chip(n, (g.notes || {})[n])); });
        w.appendChild(c); el.appendChild(w);
      });
    });
  });
  document.querySelectorAll('.cast:not([data-filled])').forEach(function(c){
    var names = [], roles = {};
    /* data-credit-flat: 그 항목의 모든 사람을 이름표 없이 한 줄로 (data-only · data-except 로 고름) */
    var cf = c.getAttribute('data-credit-flat');
    if(cf){
      var co = (c.getAttribute('data-only') || '').split(',').filter(Boolean), ce = (c.getAttribute('data-except') || '').split(',').filter(Boolean);
      ((SB.credits[cf] || {}).groups || []).forEach(function(g){ g.names.forEach(function(n){
        if((co.length && co.indexOf(n) < 0) || ce.indexOf(n) >= 0 || names.indexOf(n) >= 0) return;
        names.push(n); if((g.notes || {})[n]) roles[n] = g.notes[n];
      }); });
    }
    (c.getAttribute('data-scenes') || '').split(',').filter(Boolean).forEach(function(id){
      ((SB.scenes[id] || {}).cast || []).forEach(function(n){ if(names.indexOf(n) < 0) names.push(n); });
    });
    (c.getAttribute('data-names') || '').split(',').filter(Boolean).forEach(function(n){
      var a = n.split(':'); names.push(a[0]); if(a[1]) roles[a[0]] = a[1];
    });
    var g = (c.getAttribute('data-group') || '').split(',').filter(Boolean);
    if(g.length) SB.people.forEach(function(p){ if(g.indexOf(p.group) >= 0) names.push(p.name); });
    names.forEach(function(n){ c.appendChild(chip(n, roles[n])); });
  });

  /* ---- 탭 줄 · 제목 번호 · 분류 표시 · 바닥 줄 ---- */
  var KIND = {'업무': 'k1', '성과': 'k2', '추억': 'k3'};
  var SECS = CFG.secs || ['도입', '현행기술', '미래기술', '사람', '맺음'], secOf = [], sec = 0, bodyNo = 0;
  slides.forEach(function(s){ if(s.hasAttribute('data-sec')) sec = +s.getAttribute('data-sec'); secOf.push(sec); });   // data-sec 은 그 장부터 적용
  slides.forEach(function(s, i){
    var edge = s.classList.contains('cover') || s.classList.contains('end');
    var h = s.querySelector(':scope > header');
    if(h){
      var ix = document.createElement('span'); ix.className = 'idx'; ix.textContent = String(++bodyNo).padStart(2, '0');
      h.insertBefore(ix, h.firstChild);
      var en = document.createElement('span'); en.className = 'en'; en.appendChild(document.createTextNode(s.getAttribute('data-en') || ''));
      var k = s.getAttribute('data-kind');
      if(k){ var b = document.createElement('span'); b.className = 'kind ' + KIND[k]; b.textContent = k; en.appendChild(b); }
      h.appendChild(en);
    }
    if(edge) return;
    var r = document.createElement('div'); r.className = 'rail';
    r.innerHTML = '<div class="logo">' + (CFG.logo || 'SW개발팀 2026') + '<sup>' + (CFG.sup || 'SOFTWARE DEVELOPMENT TEAM') + '</sup></div><ul>' + SECS.map(function(n, k){
      return '<li data-go="' + secOf.indexOf(k) + '" class="' + (k === secOf[i] ? 'on' : '') + (k === 4 ? ' cta' : '') + '">' + n + '</li>'; }).join('') + '</ul>';
    s.insertBefore(r, s.firstChild);
    var f = document.createElement('div'); f.className = 'foot';
    f.innerHTML = '<span>' + (CFG.foot || 'SW개발팀 · 2026') + '</span><span class="r">' + String(i + 1).padStart(2, '0') + ' / ' + String(total).padStart(2, '0') + '</span>';
    s.appendChild(f);
  });

  /* ---- 화면 맞춤 ---- */
  function fit(){
    var w = window.innerWidth, h = window.innerHeight * (body.classList.contains('notes') ? .66 : 1);
    de.style.setProperty('--s', Math.min(w / 1920, h / 1080));
  }
  window.addEventListener('resize', fit); fit();

  /* ---- 대본 · 시계 ---- */
  var plan = slides.map(function(s){ var n = s.querySelector('aside.note'); return n ? +n.getAttribute('data-t') || 0 : 0; });
  var notes = document.getElementById('notes'), t0 = 0, clock = null;
  function mmss(t){ t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
  function drawNotes(){
    var s = slides[cur], n = s.querySelector('aside.note'), h = s.querySelector('h1,h2');
    var upto = plan.slice(0, cur + 1).reduce(function(a, b){ return a + b; }, 0), all = plan.reduce(function(a, b){ return a + b; }, 0);
    var el = t0 ? (Date.now() - t0) / 1000 : 0;
    notes.innerHTML = '<div class="h"><b>' + (cur + 1) + ' / ' + total + '</b><b>' + (h ? h.textContent.replace(/\s+/g, ' ') : '') + '</b>' +
      '<span class="' + (el > upto ? 'over' : '') + '">지금 ' + mmss(el) + ' · 이 장까지 ' + mmss(upto) + ' · 전체 ' + mmss(all) + '</span></div>' + (n ? n.innerHTML : '');
  }
  function tickClock(){ var sp = notes.querySelector('.h span'); if(!sp) return; drawNotes(); }

  /* ---- 이동 ---- */
  var tip = document.getElementById('tip');
  var step = 0;
  function steps(i){ return i < 0 ? 0 : +(slides[i].getAttribute('data-steps') || 0); }
  function setStep(s){ step = s; if(cur >= 0 && steps(cur)){ slides[cur].setAttribute('data-step', s); document.dispatchEvent(new CustomEvent('deck:step', {detail: {cur: cur, step: s}})); } }
  /* 앞 · 뒤로 한 걸음: 단계가 있는 장(data-steps)에서는 단계부터 넘기고, 뒤에서 돌아오면 마지막 단계로 */
  function move(d){
    if(d > 0 && step < steps(cur)) return setStep(step + 1);
    if(d < 0 && step > 0) return setStep(step - 1);
    var was = cur; go(cur + d); if(d < 0 && cur !== was) setStep(steps(cur));
  }
  function go(n){
    n = Math.max(0, Math.min(total - 1, n));
    if(n === cur) return;
    if(cur >= 0){ slides[cur].classList.remove('active'); if(!t0 && n > cur){ t0 = Date.now(); clock = setInterval(tickClock, 1000); } }
    var prev = cur;
    cur = n; setStep(0); slides[cur].classList.add('active');
    document.dispatchEvent(new CustomEvent('deck:go', {detail: {cur: cur, prev: prev}}));
    try { history.replaceState(null, '', '#' + (cur + 1)); } catch(e){}
    drawNotes();
    if(cur > 0) tip.classList.add('off');
  }
  function full(){ if(document.fullscreenElement) document.exitFullscreen(); else if(de.requestFullscreen) de.requestFullscreen().catch(function(){}); }
  document.addEventListener('keydown', function(e){
    if(e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key;
    if(k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Enter'){ move(1); e.preventDefault(); }
    else if(k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp' || k === 'Backspace'){ move(-1); e.preventDefault(); }
    else if(k === 'Home'){ go(0); e.preventDefault(); }
    else if(k === 'End'){ go(total - 1); e.preventDefault(); }
    else if(e.code === 'KeyF'){ full(); }
    else if(e.code === 'KeyN'){ body.classList.toggle('notes'); fit(); }
    else if(e.code === 'KeyR'){ t0 = 0; clearInterval(clock); drawNotes(); }
  });
  document.getElementById('stage').addEventListener('click', function(e){
    var li = e.target.closest('.rail li'); if(li){ go(+li.getAttribute('data-go')); return; }
    var r = e.currentTarget.getBoundingClientRect();
    move(e.clientX - r.left > r.width / 2 ? 1 : -1);
  });
  var tx = null;
  document.addEventListener('touchstart', function(e){ tx = e.touches[0].clientX; }, {passive: true});
  document.addEventListener('touchend', function(e){ if(tx === null) return; var d = e.changedTouches[0].clientX - tx; tx = null; if(Math.abs(d) > 50) move(d < 0 ? 1 : -1); }, {passive: true});
  window.addEventListener('hashchange', function(){ var n = parseInt(location.hash.slice(1), 10); if(n) go(n - 1); });
  go((parseInt(location.hash.slice(1), 10) || 1) - 1);
  setTimeout(function(){ tip.classList.add('off'); }, 6000);
  window.__deck = {go: go, total: total, plan: plan, cur: function(){ return cur; }, step: function(){ return step; }};
})();
