/* BEYOND THE LIMITS — 배경 음악 (2026-12-23 사용자 지시)
   · 「함께한 사람들」 간지부터: 따뜻한 곡(WARM)   · UNSUNG HEROES 장부터 끝까지: 강의 장표 맺음의 웅장한 곡(EPIC)
   소리 엔진(AUD)과 EPIC 은 lecture/index.html 의 것을 그대로 옮겼고, 악기 음원도 lecture/media/bgm 을 같이 쓴다.
   M = 음악 끄기/켜기.  파일을 직접 열면(file://) 브라우저가 음원을 못 읽어 현악 · 호른 소리가 빠진다 → 사이트 주소나 로컬 서버로 연다. */
(function(){
'use strict';
var AUD = (function(){
  var BASE = '../lecture/media/bgm/';   // 강의 장표와 같은 음원(VSCO 2 CE, CC0)을 그대로 쓴다
  var ctx = null, bus = null, noise = null;
  function ensure(){
    if(!ctx){
      var AC = window.AudioContext || window.webkitAudioContext; if(!AC) return null;
      ctx = new AC(); bus = ctx.createDynamicsCompressor();
      bus.threshold.value = -12; bus.ratio.value = 10; bus.knee.value = 6; bus.attack.value = .003; bus.release.value = .25; bus.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      var d = noise.getChannelData(0); for(var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      ['keydown', 'pointerdown'].forEach(function(ev){ window.addEventListener(ev, function(){ if(ctx.state === 'suspended') ctx.resume(); }, true); });
    }
    if(ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function hz(m){ return 440 * Math.pow(2, (m - 69) / 12); }
  /* 곡 하나: sched(k, t, A) 가 16분음표 k 번째를 시각 t 에 놓는다 */
  function Music(bpm, vol, delayFb, sched, wetRev){
    var master = null, iv = 0, ct = 0, on = false, S16 = 60 / bpm / 4, nextT = 0, st = 0, A = null;
    function init(){
      if(master) return;
      master = ctx.createGain(); master.gain.value = 0;
      var dl = ctx.createDelay(1); dl.delayTime.value = S16 * 3; var fb = ctx.createGain(); fb.gain.value = delayFb; var wet = ctx.createGain(); wet.gain.value = .2;
      master.connect(bus); master.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(bus);
      if(wetRev){ var rv = AUD.reverb(ctx), rg = ctx.createGain(); rg.gain.value = wetRev; master.connect(rv); rv.connect(rg); rg.connect(bus); }
      A = {
        S16: S16, hz: hz,
        tone: function(type, f, t, dur, v, f2, cut){
          var o = ctx.createOscillator(), g = ctx.createGain(), dst = g; o.type = type; o.frequency.setValueAtTime(f, t);
          if(f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur * .6);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
          if(cut){ var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; o.connect(lp); lp.connect(g); } else o.connect(g);
          dst.connect(master); o.start(t); o.stop(t + dur + .02);
        },
        swell: function(type, f, t, dur, v, cut0, cut1, det){   /* 금관 · 현악 같은 길게 끄는 소리 */
          var o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
          o.type = type; o.frequency.value = f; o.detune.value = det || 0; lp.type = 'lowpass';
          lp.frequency.setValueAtTime(cut0, t); lp.frequency.linearRampToValueAtTime(cut1, t + dur * .35); lp.frequency.linearRampToValueAtTime(cut0, t + dur);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .12); g.gain.setValueAtTime(v, t + dur - .25); g.gain.linearRampToValueAtTime(0, t + dur);
          o.connect(lp); lp.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .05);
        },
        now: function(){ return ctx.currentTime; },
        riser: function(t, dur, v){   /* 잡음이 점점 높고 커지는 상승음 */
          var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), gg = ctx.createGain(); s.buffer = noise; s.loop = true;
          f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(7000, t + dur);
          gg.gain.setValueAtTime(.0001, t); gg.gain.exponentialRampToValueAtTime(v, t + dur * .97); gg.gain.linearRampToValueAtTime(0, t + dur + .03);
          s.connect(f); f.connect(gg); gg.connect(master); s.start(t); s.stop(t + dur + .06);
        },
        smp: function(inst, m, t, dur, v, atk, rate){   /* 녹음 샘플 한 음 — 가장 가까운 음을 골라 음높이를 맞춘다 */
          var s = AUD.pick(inst, m); if(!s) return;
          var src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = s.b;
          src.playbackRate.value = rate || (s.m === null ? 1 : Math.pow(2, (m - s.m) / 12));
          var a = atk || .01, end = Math.min(dur, s.b.duration / src.playbackRate.value);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a);
          if(end > a + .2){ g.gain.setValueAtTime(v, t + end - .2); g.gain.linearRampToValueAtTime(0, t + end); }
          src.connect(g); g.connect(master); src.start(t); src.stop(t + end + .02);
        },
        hit: function(t, dur, v, type, freq, q){
          var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise;
          f.type = type; f.frequency.value = freq; if(q) f.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
          s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
        }
      };
    }
    function pump(){ while(nextT < ctx.currentTime + .15){ sched(st, nextT, A); nextT += S16; st++; } }
    function fadeTo(v, sec){ var n = ctx.currentTime; master.gain.cancelScheduledValues(n); master.gain.setValueAtTime(master.gain.value, n); master.gain.linearRampToValueAtTime(v, n + sec); }
    return {
      play: function(fadeIn){ if(on || !ensure()) return; init(); on = true; var self = this;
        (wetRev ? AUD.load() : Promise.resolve()).then(function(){ if(!on) return;
          if(!iv){ st = 0; nextT = ctx.currentTime + .1; pump(); iv = setInterval(pump, 30); } fadeTo(vol, fadeIn === undefined ? 1.5 : fadeIn); }); },
      stop: function(sec){ if(!on) return; on = false; var s = sec === undefined ? 1.5 : sec; fadeTo(0, s); clearTimeout(ct); ct = setTimeout(function(){ if(!on){ clearInterval(iv); iv = 0; } }, s * 1000 + 100); },
      on: function(){ return on; }
    };
  }
  /* 녹음 샘플 묶음 — media/bgm/ (VSCO 2 CE, CC0 퍼블릭 도메인). 이름의 음 = 실제 음높이 */
  var BANK = {"vln": {"D4": "vln_D4.mp3", "Fs4": "vln_Fs4.mp3", "A4": "vln_A4.mp3", "C5": "vln_C5.mp3", "E5": "vln_E5.mp3", "G5": "vln_G5.mp3", "B5": "vln_B5.mp3", "D6": "vln_D6.mp3"}, "vsp": {"D4": "vsp_D4.mp3", "Fs4": "vsp_Fs4.mp3", "A4": "vsp_A4.mp3", "C5": "vsp_C5.mp3", "E5": "vsp_E5.mp3", "G5": "vsp_G5.mp3"}, "vc": {"G2": "vc_G2.mp3", "D3": "vc_D3.mp3", "F3": "vc_F3.mp3", "A3": "vc_A3.mp3", "C4": "vc_C4.mp3"}, "vcs": {"C2": "vcs_C2.mp3", "G2": "vcs_G2.mp3", "D3": "vcs_D3.mp3", "F3": "vcs_F3.mp3", "A3": "vcs_A3.mp3", "C4": "vcs_C4.mp3"}, "hn": {"As2": "hn_As2.mp3", "D3": "hn_D3.mp3", "F3": "hn_F3.mp3", "A3": "hn_A3.mp3", "C4": "hn_C4.mp3", "D5": "hn_D5.mp3", "F5": "hn_F5.mp3"}, "timp": {"0": "timp_timpani1.mp3", "1": "timp_timpani3.mp3", "2": "timp_timpani5.mp3"}, "bd": {"0": "bd_bdrumnewhit.mp3"}, "crash": {"0": "crash_cymbal-crash1.mp3"}, "swell": {"0": "swell_suscymb1-cresc-median.mp3"}, "roll": {"0": "roll_snare2-rollsn.mp3"}}, BUF = {}, loading = null, NN = {C: 0, Cs: 1, D: 2, Ds: 3, E: 4, F: 5, Fs: 6, G: 7, Gs: 8, A: 9, As: 10, B: 11};
  function nm(k){ var m = /^([A-G]s?)(-?\d)$/.exec(k); return m ? 12 * (+m[2] + 1) + NN[m[1]] : null; }
  function load(){
    if(loading) return loading;
    var OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if(!OC || !window.fetch) return (loading = Promise.resolve(false));
    var dec = new OC(1, 1, 44100), jobs = [];
    Object.keys(BANK).forEach(function(inst){ BUF[inst] = []; Object.keys(BANK[inst]).forEach(function(k){
      jobs.push(fetch(BASE + BANK[inst][k]).then(function(r){ return r.arrayBuffer(); }).then(function(ab){
        return new Promise(function(res, rej){ dec.decodeAudioData(ab, res, rej); }); }).then(function(buf){ BUF[inst].push({m: nm(k), k: k, b: buf}); }).catch(function(){}));
    }); });
    return (loading = Promise.all(jobs).then(function(){ return true; }));
  }
  function pick(inst, m){   /* 음높이 있는 악기는 가장 가까운 음, 없는 것(타악기)은 번호로 */
    var L = BUF[inst] || [], best = null;
    L.forEach(function(s){ if(s.m === null){ if(s.k === String(m)) best = s; } else if(!best || Math.abs(s.m - m) < Math.abs(best.m - m)) best = s; });
    return best;
  }
  function reverb(c){   /* 계산으로 만든 홀 잔향 (2.8 s) */
    var len = Math.floor(c.sampleRate * 2.8), ir = c.createBuffer(2, len, c.sampleRate);
    for(var ch = 0; ch < 2; ch++){ var d = ir.getChannelData(ch); for(var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    var cv = c.createConvolver(); cv.buffer = ir; return cv;
  }
  function one(inst, m, v, rate){   /* 곡 밖에서 한 번 울리는 샘플 (카운트다운 마지막 10초) */
    if(!ensure()) return; var s = pick(inst, m); if(!s) return;
    var src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = s.b; src.playbackRate.value = rate || 1; g.gain.value = v;
    src.connect(g); g.connect(bus); src.start();
  }
  return {Music: Music, load: load, pick: pick, reverb: reverb, one: one, now: function(){ return ctx ? ctx.currentTime : 0; }, ready: function(){ return !!loading; }};
})();


/* 맺음 장 — 현악 · 호른 · 팀파니 실제 녹음(VSCO 2 CE, CC0)으로 연주하는 웅장한 곡. 96 BPM, Dm – B♭ – F – C.
   1–4 마디: 첼로 스피카토 박동 + 바이올린 화음 + 팀파니.  5–8 마디: 발 구르기 · 박수 · 바이올린 16분 아르페지오 · 호른 화음,
   8 마디 끝에 심벌 크레센도와 스네어 롤.  9–16 마디: 심벌 크래시와 함께 호른 · 바이올린 선율이 크게. 그 뒤 5 마디부터 되풀이. */
var EPIC = (function(){
  var CH = [{b: 38, t: [62, 65, 69], tp: 38}, {b: 34, t: [58, 62, 65], tp: 34}, {b: 41, t: [65, 69, 72], tp: 41}, {b: 36, t: [60, 64, 67], tp: 36}];
  var MEL = [[69, 74], [77, 74], [72, 69], [67, 72], [74, 77], [77, 74], [72, 77], [76, 76]];
  var TIMP = {38: [1, 73.4 / 71.0], 34: [0, 58.27 / 46.1], 41: [2, 87.31 / 93.5], 36: [1, 65.41 / 71.0]};
  return AUD.Music(96, .035, 0, function(k, t, A){   /* 볼륨: 처음의 약 6 % (사용자 요청 네 번: .55 → .22 → .11 → .06 → .035) */
    var bar0 = Math.floor(k / 16), s = k % 16, bar = bar0 < 16 ? bar0 : 4 + (bar0 - 4) % 12, c = CH[bar % 4], BAR = A.S16 * 16;
    var build = bar >= 4, big = bar >= 8;
    /* 첼로: 8분음표 스피카토 박동 · 큰 부분은 길게 받침 */
    if(s % 2 === 0) A.smp('vcs', c.b + 12, t, .6, s % 4 === 0 ? .5 : .32);
    if(build && s === 0) A.smp('vc', c.b + 12, t, BAR, big ? .42 : .3, .25);
    /* 바이올린 화음 (처음엔 부드럽게, 큰 부분은 한 옥타브 위) */
    if(s === 0) c.t.forEach(function(m){ A.smp('vln', big ? m + 12 : m, t, BAR, big ? .2 : .16, .35); });
    /* 바이올린 16분 아르페지오 */
    if(build){ var ar = [c.t[0], c.t[1], c.t[2], c.t[1]][s % 4] + (s >= 8 ? 12 : 0); A.smp('vsp', ar, t, .4, s % 4 === 0 ? .26 : .18); }
    /* 호른: 쌓아 올리는 화음 → 큰 부분은 선율 */
    if(build && s === 0) c.t.forEach(function(m){ A.smp('hn', m - 12, t, BAR, big ? .22 : .18, .3); });
    if(big && s % 8 === 0){ var n = MEL[bar - 8][s / 8], d = (bar === 15) ? BAR : BAR / 2; if(!(bar === 15 && s === 8)){ A.smp('hn', n, t, d, .5, .06); A.smp('vln', n + 12, t, d, .22, .1); } }
    /* 팀파니 */
    var tp = TIMP[c.tp];
    if(s === 0 || (big && s === 8)) A.smp('timp', tp[0], t, 2.6, .75, .005, tp[1]);
    if(bar === 15 && s >= 12) A.smp('timp', tp[0], t, .6, .55, .005, [1.0, .94, .89, .84][s - 12] * tp[1]);
    /* 발 구르기 · 박수 */
    if(build && (s === 0 || s === 8 || (big && s === 6))) A.smp('bd', 0, t, 1.5, big ? .85 : .65, .003, 1);
    if(!build && s === 0) A.smp('bd', 0, t, 1.5, .4, .003, 1);
    if(build && (s === 4 || s === 12)) [0, .012, .025, .04].forEach(function(d, i){ A.hit(t + d, .22, (big ? .2 : .14) - i * .025, 'bandpass', 1300 + i * 300, 1.2); });
    /* 심벌 · 스네어 롤로 9 마디 진입 */
    if(bar === 7 && s === 0) A.smp('swell', 0, t + BAR - 3.56, 3.7, .38, .05, 1);
    if(bar === 7 && s === 8) A.smp('roll', 0, t, BAR / 2, .35, .4, 1);
    if(s === 0 && (bar === 8 || bar === 12)) A.smp('crash', 0, t, 3.4, .5, .003, 1);
  }, .32);
})();

/* 따뜻한 곡 — 같은 현악 · 호른 음원, 타악기 없이. 66 BPM, F – C – Dm – B♭ (EPIC 의 Dm 과 나란한조라 자연스럽게 이어진다).
   1–4 마디: 첼로 받침 + 바이올린 화음 + 잔잔한 아르페지오.  5–12 마디: 호른이 선율을 얹고, 뒤 네 마디는 바이올린이 한 옥타브 위에서 함께. 그 뒤 5 마디부터 되풀이. */
var WARM = (function(){
  var CH = [{b: 41, t: [60, 65, 69]}, {b: 36, t: [60, 64, 67]}, {b: 38, t: [62, 65, 69]}, {b: 34, t: [58, 62, 65]}];
  var MEL = [[69, 72], [67, 64], [65, 69], [74, 72], [72, 77], [76, 72], [74, 77], [74, 0]];
  return AUD.Music(66, .06, .18, function(k, t, A){
    var bar0 = Math.floor(k / 16), s = k % 16, bar = bar0 < 12 ? bar0 : 4 + (bar0 - 4) % 8, c = CH[bar % 4], BAR = A.S16 * 16, sing = bar >= 4, high = bar >= 8;
    if(s === 0 || s === 8){   // 음원 한 음이 3.2초라, 반 마디마다 겹쳐 울려 끊기지 않게 한다
      var v = s === 0 ? 1 : .8;
      A.smp('vc', c.b + 12, t, 3.1, .34 * v, .6);                                         // 첼로 받침
      c.t.forEach(function(m, i){ A.smp('vln', m, t + i * .04, 3.1, .13 * v, .7); });      // 바이올린 화음
      if(sing) A.smp('hn', c.t[0] - 12, t, 3.1, .12 * v, .6);                              // 호른이 화음을 받친다
    }
    if(s % 2 === 0){ var ar = [c.t[0], c.t[1], c.t[2], c.t[1] + 12, c.t[2], c.t[1], c.t[2], c.t[0] + 12][s / 2];   // 잔잔한 아르페지오
      A.tone('sine', A.hz(ar + 12), t, 1.1, s === 0 ? .05 : .032); A.tone('triangle', A.hz(ar), t, .7, .016); }
    if(sing && s % 8 === 0){ var n = MEL[bar - 4][s / 8]; if(n){ var d = MEL[bar - 4][1] ? BAR / 2 + .25 : BAR; A.smp('hn', n, t, d, .3, .14); if(high) A.smp('vln', n + 12, t, d, .12, .25); } }
  }, .4);
})();

/* 어느 장에서 무엇을 트는가 */
var slides = [].slice.call(document.querySelectorAll('.slide')), iWarm = slides.indexOf(document.querySelector('.slide.sect[data-sec="3"]')), iEpic = slides.indexOf(document.querySelector('.slide.heroes'));
var muted = false, now = '';
function want(){ var s = document.querySelector('.slide.active'), i = slides.indexOf(s); return muted || i < 0 ? '' : iEpic >= 0 && i >= iEpic ? 'epic' : iWarm >= 0 && i >= iWarm ? 'warm' : ''; }
function apply(){
  var w = want(); if(w === now) return; now = w;
  if(w === 'warm'){ EPIC.stop(2); WARM.play(2.5); } else if(w === 'epic'){ WARM.stop(2.5); EPIC.play(1.5); } else { WARM.stop(2); EPIC.stop(2); }
}
document.addEventListener('deck:go', apply);
window.addEventListener('keydown', function(e){ if(e.metaKey || e.ctrlKey || e.altKey) return; if(e.code === 'KeyM' && !(window.__intro && window.__intro.state())){ muted = !muted; apply(); } });
setTimeout(function(){ AUD.load(); }, 5000);   // 음원(약 1 MB)은 장표를 연 뒤 잠시 쉬었다가 미리 받는다
window.__music = {state: function(){ return now; }, warm: WARM, epic: EPIC, mute: function(v){ muted = !!v; apply(); }};
apply();
})();
