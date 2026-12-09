/* 심화 자료 목록 — 장표(../index.html) · 심화 목록(index.html) · 각 심화 페이지가 함께 쓴다.
   id = 파일 이름(id.html), short = 장표 바닥줄에 쓰는 짧은 이름, slides = 이 주제로 넘어갈 수 있는 장표 번호(교안 P번호), 첫 번째가 기본 돌아갈 장.
   발표 흐름에는 없는 부가 자료 — 질문이 나오면 눌러서 들어갔다가 「강의로 돌아가기」로 같은 장 · 같은 단계로 돌아온다. */
window.DEEP_TOPICS = [
  /* Part 1 · 시스템 — 개발 · 표준 */
  {id: 'sw-process', short: 'SW 개발 프로세스', g: 1, slides: ['P03-1', 'P03-2', 'P33'], title: '탑재 소프트웨어 개발 프로세스', sub: '요구사항 분석 · 설계 · 구현 · 시험 · 통합 검증, 산출물, 결함 되먹임'},
  {id: 'dev-standards', short: '개발 표준', g: 1, slides: ['P03-1', 'P03-2', 'P33'], title: '개발 표준과 V-모델', sub: 'ARP4754A · DO-178C · DO-254 · DO-160 · 요구사항 추적성'},
  /* 관성항법 */
  {id: 'imu', short: 'IMU 등급·원리', g: 1, slides: ['P08', 'P04'], title: 'IMU 등급과 센서 원리', sub: 'MEMS · FOG · RLG 자이로, 가속도계가 재는 비력'},
  {id: 'imu-errors', short: '관성센서 오차', g: 1, slides: ['P08', 'P35'], title: '관성센서 오차 모델', sub: '바이어스 · 스케일 팩터 · 랜덤워크 · Allan 분산'},
  {id: 'alignment', short: '초기정렬', g: 1, slides: ['P09'], title: '초기정렬', sub: '수평정렬 · 자이로컴퍼싱 · 전이정렬'},
  {id: 'frames', short: '좌표변환', g: 1, slides: ['P09', 'P19'], title: '좌표계와 좌표변환', sub: 'ECI · ECEF · NED · 기체축, 회전행렬(DCM)'},
  {id: 'attitude', short: '오일러각·쿼터니언', g: 1, slides: ['P09', 'P19'], title: '자세 표현: 오일러각 · DCM · 쿼터니언', sub: '왜 내부 계산에 오일러각을 쓰지 않는가 — 짐벌락'},
  {id: 'ins-mech', short: '관성항법 계산', g: 1, slides: ['P09'], title: '스트랩다운 관성항법 계산과 오차 전파', sub: '자세 → 속도 → 위치 적분, 슐러 주기, 오차가 커지는 이유'},
  /* GNSS · 통합 */
  {id: 'gnss', short: 'GNSS 원리', g: 1, slides: ['P10'], title: 'GNSS 위치결정 원리', sub: '의사거리 · 위성 4개 · 시계오차 · DOP · 오차 요인'},
  {id: 'gnss-signals', short: 'GNSS 신호', g: 1, slides: ['P10', 'P15'], title: 'GNSS 신호 종류', sub: 'GPS · GLONASS · Galileo · BeiDou · SBAS, 대역과 코드'},
  {id: 'geodesy', short: '타원체·고도 기준', g: 1, slides: ['P10', 'P16'], title: '타원체 · 측지계 · 고도 기준', sub: 'WGS84 · GRS80 · Bessel, 지오이드 · 타원체고 · 평균해수면'},
  {id: 'kalman', short: '칼만필터', g: 1, slides: ['P10', 'P05'], title: '칼만필터의 원리와 예시', sub: '예측 · 갱신 · 공분산 · 칼만 게인'},
  {id: 'ins-gnss', short: '통합항법·항법해', g: 1, slides: ['P10', 'P05'], title: '통합항법 방식과 항법해 구성', sub: '약결합 · 강결합 · 초강결합, 항법해 출력 항목'},
  /* 대기자료 · 고도 */
  {id: 'pitot-static', short: '피토·정압 공식', g: 1, slides: ['P11', 'P12'], title: '피토 · 정압관의 원리와 공식', sub: '베르누이 · 압축성 · IAS/CAS/EAS/TAS · 마하수 · 기압고도'},
  {id: 'aoa-sideslip', short: '받음각·미끄럼각', g: 1, slides: ['P11'], title: '받음각 · 미끄럼각 측정과 계산', sub: '정의 · 베인 · 차압 프로브 · 관성 추정 · 보정'},
  {id: 'adc', short: 'ADC 계산', g: 1, slides: ['P12'], title: '대기자료컴퓨터의 계산 흐름', sub: '압력 · 온도 → 고도 · 속도 · 마하 · 승강률, 보정'},
  {id: 'radalt', short: '전파고도계', g: 1, slides: ['P16'], title: '전파고도계의 원리', sub: 'FMCW · 측정 범위 · 지면고도와 다른 고도들'},
  /* 작동기 · 항재밍 */
  {id: 'actuator-types', short: '작동기 종류', g: 1, slides: ['P13'], title: '작동기의 종류와 구조', sub: '유압 서보밸브 · EHA · EMA · 위치센서(LVDT · 레졸버)'},
  {id: 'actuator-control', short: '작동기 제어', g: 1, slides: ['P13', 'P14'], title: '작동기 캐스케이드 제어', sub: '전류 → 속도 → 위치 루프, PID, 포화 · 속도제한 · 백래시'},
  {id: 'antijam', short: '널·빔포밍', g: 1, slides: ['P15'], title: '항재밍 원리: 배열 안테나 · 널 · 빔포밍', sub: '재밍 종류 · J/S · CRPA · 널링 · 빔포밍 · 자유도'},
  {id: 'antijam-dsp', short: '항재밍 신호처리', g: 1, slides: ['P15'], title: '신호처리기의 항재밍 기법', sub: '시간 · 주파수 · 공간 영역, 적응 가중치, STAP · SFAP'},
  /* 컴퓨터 · 통신 · 고장관리 */
  {id: 'flcc-sw', short: 'FLCC SW 구성', g: 1, slides: ['P06', 'P07'], title: 'FLCC 소프트웨어(OFP) 구성', sub: '탑재 SW 의 조건 · 응용 / 데이터 / 입출력 / 컴퓨터 관리 계층'},
  {id: 'realtime', short: '실시간·지터', g: 1, slides: ['P07', 'P06', 'P39'], title: '실시간 처리와 지터', sub: '프레임 · 레이트 그룹 · WCET · 출력 래칭 · 이산화 지연'},
  {id: 'databus', short: '데이터버스', g: 1, slides: ['P17'], title: '항공 데이터버스와 시간동기', sub: 'ARINC 429 · MIL-STD-1553B · RS-422 · CAN · AFDX, PPS · IRIG-B · PTP'},
  {id: 'redundancy', short: '이중화·고장관리', g: 1, slides: ['P18'], title: '이중화 · 감시 · 고장관리', sub: '채널 구성 · 중간값 투표 · 비교감시 · BIT · 재구성'},
  {id: 'safety', short: '안전성 분석', g: 1, slides: ['P18-1'], title: '안전성 분석 상세', sub: 'ARP4761 · FHA · DAL · FTA 계산 · FMEA · 공통원인 분석'},
  /* Part 2 · 제어법칙 */
  {id: 'eom', short: '운동방정식', g: 2, slides: ['P19', 'P34'], title: '6자유도 운동방정식', sub: '힘 · 모멘트 방정식, 기체축 · 안정축, 상태변수'},
  {id: 'derivatives', short: '안정 미분계수', g: 2, slides: ['P21', 'P20', 'P22'], title: '안정 미분계수의 종류와 뜻', sub: 'Cmα · Cmq · Cnβ · Clβ · Clp · Cnr · 조종 미분계수'},
  {id: 'modes', short: '운동 모드', g: 2, slides: ['P22'], title: '항공기 운동 모드', sub: '단주기 · 장주기 · 더치롤 · 롤 · 나선, 고유값'},
  {id: 'trim-lin', short: '트림·선형화', g: 2, slides: ['P28'], title: '트림 · 선형화 · 상태공간', sub: '평형점 찾기, 작은 섭동, A · B 행렬'},
  {id: 'pid', short: 'PID 심화', g: 2, slides: ['P24', 'P23', 'P25'], title: 'PID 제어 심화', sub: '항별 효과 · 이산 구현 · 미분 필터 · 적분 와인드업 · 튜닝'},
  {id: 'sas-cas', short: 'SAS·CAS', g: 2, slides: ['P26', 'P27'], title: '증강 계통: 댐퍼 · SAS · CAS', sub: '감쇠 보강 · 명령 형상 · C* · 권한 제한'},
  {id: 'claw', short: '제어법칙 구성', g: 2, slides: ['P27', 'P26', 'P29'], title: '비행제어법칙(CLAW) 구성', sub: '비행체 상태 관리 · 비행 모드 관리 · 유도 · 자동비행(Autopilot)'},
  {id: 'claw-process', short: '제어법칙 개발', g: 2, slides: ['P29', 'P28'], title: '제어법칙 개발 프로세스', sub: '모델링 · 트림 · 제어이득 설계 · 시뮬레이션 검증 · 코드 생성 · 시험'},
  {id: 'gain-sched', short: '게인 스케줄링', g: 2, slides: ['P30'], title: '게인 스케줄링', sub: '비행영역 · 동압 스케줄 · 보간 · 전환 과도'},
  {id: 'frequency', short: '주파수영역', g: 2, slides: ['P32', 'P31'], title: '주파수영역 해석', sub: '전달함수 · Bode · 이득 · 위상 여유 · 지연과 위상'},
  /* Part 3 · 검증 */
  {id: 'simulation', short: '시뮬레이션 모델', g: 3, slides: ['P34', 'P35'], title: '비행 시뮬레이션 모델', sub: '수치적분 · 표준대기 · 난류 · 센서 · 작동기 모델'},
  {id: 'xils', short: 'XILS 상세', g: 3, slides: ['P36', 'P37', 'P38', 'P39', 'P40'], title: 'MILS · SILS · PILS · HILS 상세', sub: '목적 · 차이 · 실시간 조건 · 인터페이스'},
  {id: 'test-env', short: 'FLCC 검증환경', g: 3, slides: ['P36', 'P37', 'P40', 'P42'], title: 'FLCC 소프트웨어 검증환경', sub: '통합시험 SW · 프로세서 모니터 · 소프트웨어 시험 장비(STE) · 회귀시험'},
  {id: 'fault-injection', short: '고장주입', g: 3, slides: ['P41'], title: '고장주입과 검증 시나리오', sub: '고장 종류 · 주입 위치 · 판정 기준'},
  {id: 'flight-test', short: '지상·비행시험', g: 3, slides: ['P42'], title: '지상시험과 비행시험', sub: '구조 결합시험(SCT) · 조종 입력 기법 · 비행영역 확장'}
];
window.DEEP_GROUPS = ['', 'Part 1 · 비행제어 시스템', 'Part 2 · 비행제어 법칙', 'Part 3 · 비행제어 검증'];
