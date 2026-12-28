// ── 우리 달력 설정 ─────────────────────────────────────────────
// Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹)에 나오는 firebaseConfig 를
// 아래 null 자리에 그대로 붙여넣으세요.
// null 로 두면 "체험 모드"(이 브라우저에만 저장)로 동작합니다.
//
// 이 값들은 공개돼도 괜찮습니다(웹앱이면 원래 누구나 볼 수 있는 값).
// 누가 읽고 쓸 수 있는지는 Firestore 보안 규칙이 정합니다.
// 두 사람의 이메일은 여기 말고 Firebase 콘솔의 규칙에만 적으세요.
export const firebaseConfig = {
  apiKey: "AIzaSyCBGBbKX0i8ZBfIUo1COGlhMdyWA2kmX5M",
  authDomain: "family-schedule-b82f6.firebaseapp.com",
  projectId: "family-schedule-b82f6",
  storageBucket: "family-schedule-b82f6.firebasestorage.app",
  messagingSenderId: "410994375165",
  appId: "1:410994375165:web:b62019805ec9939bd44194"
};

// 달력 하나를 가리키는 이름. 바꿀 일은 거의 없습니다.
export const calendarId = 'home';

// '함께' 일정의 이름과 색
export const together = { name: '함께', color: '#111111' };

// 각자 고를 수 있는 색 (앞의 둘은 강의 장표의 청록·주황, 처음 두 사람의 기본색)
export const palette = ['#0097B2', '#FF4D00', '#6F6C66', '#2E7D4F', '#7A4FB5', '#B8860B'];
