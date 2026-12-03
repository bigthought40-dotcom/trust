import { describe, it, expect } from "vitest";
import { extractUrls, checkUrls } from "../lib/urlCheck";
describe("네트워크 요청 없이 URL 분석", () => {
  const cases = [
    ["https://example.com", 1],
    ["주소가 없습니다", 0],
    ["https://a.test https://b.example", 2],
    ["(https://example.com/path)", 1],
    ["https://example.com/?a=1&b=2", 1],
    ["https://example.com:8443/a", 1],
    ["https://bit.ly/abc", 1],
    ["안내: https://example.com 을 확인", 1],
    ["hello.worlds와 버전 1.2.3", 0],
    ["http://192.0.2.1/a", 1],
    ["https://xn--e1afmkfd.xn--p1ai", 1],
    ["https://bank.example@evil.test", 1],
    ["http://example.com", 1],
    ["example.com/notice", 1],
    ["https://example.test/app.apk", 1],
    ["www.example.com", 1],
    ["https://[2001:db8::1]/a", 1],
    ["https://example.com/path?url=a.test", 1],
    ["https://example.test/a(b)", 1],
  ];
  it.each(cases)("%s → %i개", (text, n) =>
    expect(extractUrls(text)).toHaveLength(n),
  );
  it.each([
    ["http://example.com", "HTTP"],
    ["http://192.0.2.1", "IP"],
    ["https://xn--e1afmkfd.xn--p1ai", "punycode"],
    ["https://bit.ly/a", "단축"],
    ["https://a.b.c.d.example.com", "하위"],
    ["https://a-b-c-d.test", "하이픈"],
    ["https://good.example@evil.test", "@"],
    ["https://example.xyz", "최상위"],
    ["https://saebom-help.test", "공식"],
    ["https://example.test/app.apk?download=1", "실행 파일"],
  ])("%s의 %s 특징", (text, reason) =>
    expect(checkUrls(text)[0].reasons.some((v) => v.includes(reason))).toBe(
      true,
    ),
  );
  it("공식 도메인의 외형도 안전을 보증하지 않는다", () =>
    expect(checkUrls("https://saebom.example")[0].reasons).toEqual([]));
  it("주소를 비활성 표시로 반환", () =>
    expect(checkUrls("https://example.com")[0].display).toBe(
      "hxxps://example[.]com",
    ));
});
