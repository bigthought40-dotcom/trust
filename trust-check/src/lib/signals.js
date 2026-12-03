// 분석기·퀴즈·통계가 함께 쓰는 신호 사전. DB CHECK 목록과 일치해야 한다.
const rows = [
  [
    "URGENCY",
    "긴급성 유도",
    "시간을 촉박하게 만들어 판단할 여유를 줄입니다.",
    "clock",
    "잠시 멈추고 공식 경로에서 기한을 확인하세요.",
  ],
  [
    "FEAR",
    "공포 조성",
    "불이익이나 처벌을 강조해 불안을 유도합니다.",
    "info",
    "메시지에 답하기 전에 공식 고객센터를 직접 찾아 문의하세요.",
  ],
  [
    "REWARD",
    "보상·당첨 강조",
    "큰 보상으로 클릭이나 개인정보 제공을 유도합니다.",
    "spark",
    "신청한 이벤트인지 확인하고 선입금하지 마세요.",
  ],
  [
    "IMPERSONATION",
    "기관·지인 사칭 가능성",
    "기관이나 지인을 내세운 표현이 있습니다.",
    "users",
    "보낸 사람 이름만 믿지 말고 별도 연락처로 확인하세요.",
  ],
  [
    "PERSONAL_INFO",
    "개인정보 요구",
    "민감한 개인정보나 인증 정보를 요청합니다.",
    "lock",
    "비밀번호·인증번호는 다른 사람에게 알려주지 마세요.",
  ],
  [
    "SUSPICIOUS_LINK",
    "확인이 필요한 링크",
    "주소에 추가로 확인할 특징이 있습니다.",
    "globe",
    "링크를 누르지 말고 공식 사이트 주소를 직접 입력하세요.",
  ],
  [
    "APP_INSTALL",
    "앱 설치 요구",
    "외부 파일이나 원격 제어 앱 설치를 요청합니다.",
    "file",
    "문자 속 설치 파일을 열지 말고 공식 앱스토어를 이용하세요.",
  ],
  [
    "NO_SOURCE",
    "출처 불명확",
    "출처를 확인할 수 있는 정보가 부족합니다.",
    "file",
    "원문과 발행 기관을 찾아보세요.",
  ],
  [
    "NO_EVIDENCE",
    "근거 부족",
    "주장을 뒷받침할 확인 가능한 근거가 부족합니다.",
    "search",
    "연구 원문이나 공식 자료를 비교해 보세요.",
  ],
  [
    "FAKE_STATS",
    "통계 확인 필요",
    "통계의 조사 방법이나 표본을 확인해야 합니다.",
    "chart",
    "표본 수·조사 시점·축의 범위를 확인하세요.",
  ],
  [
    "OUTDATED",
    "정보 시점 확인",
    "오래된 정보를 현재 소식처럼 전달할 수 있습니다.",
    "clock",
    "최초 발행일과 최근 수정일을 확인하세요.",
  ],
  [
    "SENSATIONAL",
    "자극적인 표현",
    "강한 표현이 차분한 판단을 방해할 수 있습니다.",
    "flag",
    "제목만 보지 말고 본문과 다른 출처를 비교하세요.",
  ],
  [
    "SHARE_PRESSURE",
    "공유 강요",
    "확인 전에 여러 사람에게 퍼뜨리도록 요구합니다.",
    "users",
    "공유하기 전에 원문과 공식 안내를 확인하세요.",
  ],
  [
    "AI_GENERATED",
    "AI 생성 단서",
    "생성·합성 콘텐츠와 관련된 표현이 있습니다.",
    "spark",
    "이미지 설명·출처·생성 표시를 확인하세요. 외형만으로 단정할 수 없습니다.",
  ],
];
export const SIGNALS = Object.fromEntries(
  rows.map(([id, name, description, icon, tip]) => [
    id,
    { id, name, description, icon, tip },
  ]),
);
export const SIGNAL_CODES = Object.keys(SIGNALS);
export const LEVELS = [
  { min: 0, max: 19, label: "낮은 위험", icon: "shield", className: "low" },
  { min: 20, max: 39, label: "주의", icon: "info", className: "caution" },
  { min: 40, max: 69, label: "확인 필요", icon: "search", className: "review" },
  { min: 70, max: 100, label: "높은 주의", icon: "flag", className: "high" },
];
export function riskLevel(score) {
  return LEVELS.find((l) => score <= l.max) || LEVELS[3];
}

// 서버에 저장된 등급은 그대로 두고, 화면에서는 글자로 읽을 수 있는 이름만 표시한다.
export function gradeLabel(value = "") {
  return String(value)
    .replace(/^[^가-힣A-Za-z0-9]+/u, "")
    .trim();
}
