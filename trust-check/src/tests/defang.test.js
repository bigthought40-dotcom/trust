import { it, expect } from "vitest";
import { defang, defangText } from "../lib/defang";
it("스킴과 점을 바꾼다", () =>
  expect(defang("https://example.com")).toBe("hxxps://example[.]com"));
it("@ 표시도 바꾼다", () =>
  expect(defang("http://a@b.test")).toBe("hxxp://a[@]b[.]test"));
it("본문 문장은 유지", () =>
  expect(defangText("확인하세요. https://example.com")).toBe(
    "확인하세요. hxxps://example[.]com",
  ));
it("스킴 없는 도메인", () =>
  expect(defangText("주소 example.test")).toBe("주소 example[.]test"));
it("HTML을 HTML로 변환하지 않는다", () =>
  expect(defangText("<script>alert(1)</script>")).toBe(
    "<script>alert(1)</script>",
  ));
