export const RULES = [
  {
    id: "URGENCY",
    weight: 16,
    pattern:
      /지금\s*즉시|즉시|오늘\s*(안에|까지)|마감\s*임박|긴급|\d+분\s*이내|서두르/g,
  },
  {
    id: "FEAR",
    weight: 15,
    pattern: /체포|압류|법적\s*조치|계정\s*(정지|차단)|처벌|구속|불이익/g,
  },
  {
    id: "REWARD",
    weight: 12,
    pattern: /당첨|무료\s*증정|지원금|상금|고수익|선착순|보상금/g,
  },
  {
    id: "IMPERSONATION",
    weight: 10,
    pattern:
      /경찰|검찰|정부|은행|카드사|고객센터|기관\s*인증|엄마야|아빠야|휴대폰.*고장/g,
  },
  {
    id: "PERSONAL_INFO",
    weight: 24,
    pattern:
      /개인\s*정보|전화\s*번호|주소\s*(입력|등록)|비밀번호|인증\s*번호|주민\s*등록\s*번호|계좌\s*번호|신분증|카드\s*번호|보안\s*카드/g,
  },
  {
    id: "APP_INSTALL",
    weight: 23,
    pattern:
      /앱\s*설치|어플\s*설치|원격\s*(제어|지원)|다운로드|설치\s*파일|\.apk\b/gi,
  },
  {
    id: "FAKE_STATS",
    weight: 15,
    pattern:
      /\d+(?:\.\d+)?\s*%|통계.*(증명|확실)|표본\s*(없|미공개)|잘린\s*축|그래프.*조작/g,
  },
  {
    id: "OUTDATED",
    weight: 12,
    pattern: /재탕|오래된\s*(사진|기사)|과거\s*(영상|기사)|지난\s*자료.*최신/g,
  },
  {
    id: "SENSATIONAL",
    weight: 12,
    pattern: /충격|경악|절대\s*비밀|기적|100%\s*완치|언론이\s*숨|소름/g,
  },
  {
    id: "SHARE_PRESSURE",
    weight: 14,
    pattern:
      /널리\s*(공유|퍼뜨)|꼭\s*공유|모두에게\s*보내|\d+명에게|삭제되기\s*전에/g,
  },
  {
    id: "AI_GENERATED",
    weight: 8,
    pattern:
      /AI\s*(생성|합성)|인공지능.*(생성|합성)|딥페이크|손가락이\s*여섯|생성형/gi,
  },
];
export const SOURCE_PATTERN =
  /출처\s*[:：]|참고\s*자료|공식\s*(홈페이지|사이트|공지)|연구\s*(논문|원문)|발행\s*기관/g;
export const EVIDENCE_PATTERN =
  /논문|연구\s*결과|조사\s*(방법|대상)|표본\s*\d|보고서|공식\s*공지|접수\s*기간/g;
export const DATE_PATTERN =
  /(?:19|20)\d{2}[.년\-/]\s*\d{1,2}(?:[.월\-/]\s*\d{1,2})?/g;
export const EXAMPLES = [
  {
    label: "지원금 안내 문자",
    text: "[가상 새봄지원센터] 정부 지원금 당첨! 오늘까지 즉시 계좌번호와 인증번호를 입력하세요. 앱 설치: http://benefit-help.test/support.apk",
  },
  {
    label: "건강 관련 SNS 글",
    text: "충격! 이 음료로 100% 완치! 전문가 99%가 인정했습니다. 언론이 숨기는 비밀, 삭제되기 전에 모두에게 보내세요.",
  },
  {
    label: "공식 안내 형식 공지",
    text: "[가상 푸른마을도서관 공지] 2026년 12월 10일 정기 점검 안내. 접수 기간과 이용 시간은 공식 홈페이지에서 직접 확인하세요. 출처: 푸른마을도서관 공식 공지. 개인정보나 앱 설치를 요구하지 않습니다.",
  },
];
