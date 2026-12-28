// 저장소 두 가지: 체험 모드(localStorage) / Firebase(Firestore + 구글 로그인)
// 둘 다 같은 모양의 인터페이스를 돌려줍니다.
//   mode, onAuth(cb), signIn(), signOut(),
//   watchMembers(cb, onErr) → unsub, saveMe({name,color}, isNew),
//   watchEvents(start, end, cb, onErr) → unsub, add(ev), update(id, ev), remove(id)
import { firebaseConfig, calendarId, palette } from './config.js';
import { REPEAT } from './repeat.js';

// cfg 를 주지 않으면 config.js 의 값을 쓴다(테스트는 null 을 넘겨 체험 모드로)
export async function createStore(cfg = firebaseConfig) {
  return cfg && cfg.apiKey ? firebaseStore(cfg) : localStore();
}

const inRange = (e, start, end) => e.start <= end && e.end >= start;
// 반복 일정은 언제 시작했든 받아 둠 (화면에서 범위 안으로 펼침)
const wanted = (e, start, end) => !!REPEAT[e.repeat] || inRange(e, start, end);

// ── 체험 모드 ───────────────────────────────────────────────────
function localStore() {
  const K_EV = 'day.events', K_MB = 'day.members', K_ME = 'day.me';
  const read = (k, dflt) => { try { return JSON.parse(localStorage.getItem(k)) ?? dflt; } catch { return dflt; } };
  const write = (k, v) => { localStorage.setItem(k, JSON.stringify(v)); fire(k); };
  const defaultMembers = [
    { id: 'a', name: 'A', color: palette[0], order: 0 },
    { id: 'b', name: 'B', color: palette[1], order: 1 },
  ];
  const listeners = { [K_EV]: new Set(), [K_MB]: new Set() };
  const fire = k => listeners[k] && listeners[k].forEach(f => f());
  // 다른 탭에서 바뀐 것도 반영 (탭 두 개로 두 사람을 흉내 낼 수 있게)
  window.addEventListener('storage', e => fire(e.key));
  const newId = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2));

  let authCb = null;
  // 탭마다 다른 사람으로 볼 수 있게 sessionStorage 에 둠
  let me = sessionStorage.getItem(K_ME) || 'a';

  return {
    mode: 'local',
    onAuth(cb) { authCb = cb; cb({ status: 'in', uid: me }); },
    setDemoUser(id) { me = id; sessionStorage.setItem(K_ME, id); if (authCb) authCb({ status: 'in', uid: me }); },
    async signIn() {}, async signOut() {},
    watchMembers(cb) {
      const f = () => cb(read(K_MB, defaultMembers));
      listeners[K_MB].add(f); f();
      return () => listeners[K_MB].delete(f);
    },
    async saveMe({ name, color }) {
      write(K_MB, read(K_MB, defaultMembers).map(m => (m.id === me ? { ...m, name, color } : m)));
    },
    watchEvents(start, end, cb) {
      const f = () => cb(read(K_EV, []).filter(e => wanted(e, start, end)));
      listeners[K_EV].add(f); f();
      return () => listeners[K_EV].delete(f);
    },
    async add(ev) { write(K_EV, [...read(K_EV, []), { ...ev, id: newId(), by: me, updatedAt: Date.now() }]); },
    async update(id, ev) {
      write(K_EV, read(K_EV, []).map(e => (e.id === id ? { ...e, ...ev, by: me, updatedAt: Date.now() } : e)));
    },
    async remove(id) { write(K_EV, read(K_EV, []).filter(e => e.id !== id)); },
  };
}

// ── Firebase ────────────────────────────────────────────────────
async function firebaseStore(cfg) {
  const B = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const [A, Au, F] = await Promise.all([
    import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-firestore.js'),
  ]);
  const app = A.initializeApp(cfg);
  const auth = Au.getAuth(app);
  let db;
  try {
    // 오프라인에서도 보이고, 다시 연결되면 맞춰지게
    db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch { db = F.getFirestore(app); }
  const evCol = F.collection(db, 'calendars', calendarId, 'events');
  const mbCol = F.collection(db, 'calendars', calendarId, 'members');
  const uid = () => auth.currentUser && auth.currentUser.uid;

  return {
    mode: 'firebase',
    onAuth(cb) {
      Au.onAuthStateChanged(auth, u => cb(u ? { status: 'in', uid: u.uid, email: u.email } : { status: 'out' }));
    },
    signIn() { return Au.signInWithPopup(auth, new Au.GoogleAuthProvider()); },
    async signOut() {
      // 오프라인에서 넣은 일정이 아직 서버로 안 갔으면, 지우기 전에 멈춤
      const pending = await Promise.race([
        F.waitForPendingWrites(db).then(() => false),
        new Promise(r => setTimeout(() => r(true), 2000)),
      ]);
      if (pending) throw Object.assign(new Error('pending writes'), { code: 'day/pending-writes' });
      await Au.signOut(auth);
      // 같이 쓰는 컴퓨터에 일정이 남지 않게 오프라인 저장분을 지우고 새로 시작
      try { await F.terminate(db); await F.clearIndexedDbPersistence(db); } catch (err) { console.error(err); }
      location.reload();
    },
    watchMembers(cb, onErr) {
      return F.onSnapshot(mbCol, s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.order || 0) - (b.order || 0))), onErr);
    },
    saveMe({ name, color }, isNew) {
      return F.setDoc(F.doc(mbCol, uid()), { name, color, ...(isNew ? { order: Date.now() } : {}) }, { merge: true });
    },
    watchEvents(start, end, cb, onErr) {
      // ① 끝나는 날이 화면 시작 이후인 것(시작일은 여기서 거름) ② 반복 일정 전부 — 둘 다 단일 필드 조건이라 복합 색인이 필요 없음
      const docs = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
      let near = null, rep = null;
      const emit = () => {
        if (!near || !rep) return; // 둘 다 처음 도착한 뒤부터
        const m = new Map();
        [...near, ...rep].forEach(e => m.set(e.id, e));
        cb([...m.values()].filter(e => wanted(e, start, end)));
      };
      const off1 = F.onSnapshot(F.query(evCol, F.where('end', '>=', start)), s => { near = docs(s); emit(); }, onErr);
      const off2 = F.onSnapshot(F.query(evCol, F.where('repeat', 'in', Object.keys(REPEAT))), s => { rep = docs(s); emit(); }, onErr);
      return () => { off1(); off2(); };
    },
    add(ev) { return F.addDoc(evCol, { ...ev, by: uid(), updatedAt: F.serverTimestamp() }); },
    update(id, ev) { return F.updateDoc(F.doc(evCol, id), { ...ev, by: uid(), updatedAt: F.serverTimestamp() }); },
    remove(id) { return F.deleteDoc(F.doc(evCol, id)); },
  };
}
