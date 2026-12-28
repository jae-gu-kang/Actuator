// 설정 값 점검 — 실행: node --test day/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firebaseConfig, calendarId, together, palette } from './config.js';

const HEX = /^#[0-9a-f]{6}$/i;

test('firebaseConfig 는 비어 있거나(체험 모드) 필수 키를 모두 가진다', () => {
  if (firebaseConfig === null) return;
  for (const k of ['apiKey', 'authDomain', 'projectId', 'appId']) {
    assert.equal(typeof firebaseConfig[k], 'string', k);
    assert.ok(firebaseConfig[k].length > 0, k);
  }
  assert.equal(firebaseConfig.authDomain, firebaseConfig.projectId + '.firebaseapp.com');
});

test('공개 저장소이므로 설정에 이메일 주소를 적지 않는다', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('./config.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /[\w.+-]+@[\w-]+\.[\w.]+/);
});

test('calendarId 는 Firestore 문서 이름으로 쓸 수 있다', () => {
  assert.match(calendarId, /^[A-Za-z0-9_-]+$/);
});

test('색은 모두 #rrggbb, 고를 색이 두 개 이상', () => {
  assert.match(together.color, HEX);
  assert.ok(palette.length >= 2);
  palette.forEach(c => assert.match(c, HEX));
  assert.equal(new Set(palette).size, palette.length);
});
