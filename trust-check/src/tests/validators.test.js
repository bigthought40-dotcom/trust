import { describe, it, expect } from "vitest";
import {
  validateNickname,
  validatePassword,
  hasPersonalInfo,
  validatePost,
} from "../lib/validators";
describe("닉네임", () => {
  it.each([
    "ADMIN",
    "admin_1",
    "관리자2",
    "운영_진",
    "Trust_Check",
    "xROOTx",
    "System99",
    "트러스트체크1",
  ])("%s 사칭 차단", (v) => expect(validateNickname(v)).not.toBe(""));
  it.each(["가", "아주긴이름입니다열세글자넘음", "a b", "name!"])(
    "%s 형식 차단",
    (v) => expect(validateNickname(v)).not.toBe(""),
  );
  it.each(["푸른별", "member_12", "가나AB12"])("%s 허용", (v) =>
    expect(validateNickname(v)).toBe(""),
  );
});
describe("비밀번호", () => {
  it.each(["abc123", "abcdefgh", "12345678"])("%s 거부", (v) =>
    expect(validatePassword(v)).not.toBe(""),
  );
  it("이메일 앞부분 포함 거부", () =>
    expect(
      validatePassword("MEMBER12345", "member@test.example", "별빛"),
    ).not.toBe(""));
  it("닉네임 포함 거부", () =>
    expect(
      validatePassword("starlight45", "other@test.example", "StarLight"),
    ).not.toBe(""));
  it("정상 비밀번호", () =>
    expect(
      validatePassword("ClearSky!2026", "other@test.example", "별빛"),
    ).toBe(""));
});
it.each([
  "010-1234-5678",
  "abc@example.test",
  "900101-1234567",
  "123-456-789012",
])("개인정보 %s 검사", (v) => expect(hasPersonalInfo(v)).toBe(true));
it("게시글 길이 검증", () =>
  expect(validatePost("제목", "너무짧음", "phishing")).not.toBe(""));
