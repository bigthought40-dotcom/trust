import { describe, it, expect } from "vitest";
import { analyze, highlightParts } from "../lib/analyzer";
import { riskLevel } from "../lib/signals";
import { EXAMPLES } from "../lib/rules";
describe("위험 신호 분석", () => {
  const cases = {
    URGENCY: "지금 즉시 확인",
    FEAR: "체포됩니다",
    REWARD: "무료 증정 당첨",
    IMPERSONATION: "검찰 안내",
    PERSONAL_INFO: "비밀번호 입력",
    SUSPICIOUS_LINK: "http://192.0.2.1/a",
    APP_INSTALL: "원격 제어 앱 설치",
    NO_SOURCE: "확인할 소식입니다",
    NO_EVIDENCE: "아무런 근거 없이 알려요",
    FAKE_STATS: "99%가 선택",
    OUTDATED: "최신 속보 2019년 7월",
    SENSATIONAL: "충격 기적",
    SHARE_PRESSURE: "모두에게 보내세요",
    AI_GENERATED: "AI 생성 이미지",
  };
  for (const [id, text] of Object.entries(cases))
    it(id + " 탐지", () =>
      expect(
        analyze(text, new Date("2026-12-02")).findings.some((f) => f.id === id),
      ).toBe(true),
    );
  it("지원금 예시는 높은 주의", () =>
    expect(analyze(EXAMPLES[0].text).level.label).toBe("높은 주의"));
  it("건강정보 예시는 확인 필요", () =>
    expect(analyze(EXAMPLES[1].text).level.label).toBe("확인 필요"));
  it("공식 안내 형식은 낮은 위험", () =>
    expect(analyze(EXAMPLES[2].text).level.label).toBe("낮은 위험"));
  it("빈 입력은 점수 0", () => expect(analyze("").score).toBe(0));
  it("점수는 100을 넘지 않는다", () =>
    expect(analyze(Object.values(cases).join(" ")).score).toBe(100));
  it("HTML을 만들지 않고 겹친 범위를 합친다", () => {
    const parts = highlightParts("<script>긴급</script>", [
      {
        matches: [
          { start: 8, end: 10 },
          { start: 9, end: 12 },
        ],
      },
    ]);
    expect(parts.map((p) => p.text).join("")).toBe("<script>긴급</script>");
    expect(parts.filter((p) => p.mark)).toHaveLength(1);
  });
  it.each([
    [0, "낮은 위험"],
    [19, "낮은 위험"],
    [20, "주의"],
    [39, "주의"],
    [40, "확인 필요"],
    [69, "확인 필요"],
    [70, "높은 주의"],
    [100, "높은 주의"],
  ])("경계값 %s", (score, label) => expect(riskLevel(score).label).toBe(label));
});
