export const forbiddenNames = [
  "admin",
  "administrator",
  "root",
  "system",
  "관리자",
  "운영자",
  "운영진",
  "trustcheck",
  "트러스트체크",
];
export function validateNickname(value) {
  if (!/^[가-힣a-zA-Z0-9_]{2,12}$/.test(value))
    return "닉네임은 한글·영문·숫자·_로 2~12자입니다.";
  const normalized = value.toLowerCase().replace(/[_\s]/g, "");
  if (forbiddenNames.some((w) => normalized.includes(w)))
    return "운영진으로 오해할 수 있는 닉네임은 사용할 수 없습니다.";
  return "";
}
export function validatePassword(password, email = "", nickname = "") {
  if (
    password.length < 8 ||
    !/[a-z]/i.test(password) ||
    !/[0-9]/.test(password)
  )
    return "비밀번호는 8자 이상, 영문과 숫자를 포함해 주세요.";
  const value = password.toLowerCase(),
    local = email.split("@")[0].toLowerCase();
  if (
    (local.length >= 4 && value.includes(local)) ||
    (nickname && value.includes(nickname.toLowerCase()))
  )
    return "이메일이나 닉네임을 포함할 수 없습니다.";
  return "";
}
export function passwordStrength(value) {
  return Math.min(
    4,
    [
      value.length >= 8,
      /[a-z]/i.test(value) && /\d/.test(value),
      value.length >= 12,
      /[^a-z0-9]/i.test(value),
    ].filter(Boolean).length,
  );
}
export const hasPersonalInfo = (text) =>
  /(?:01[016789][ -]?\d{3,4}[ -]?\d{4})|(?:[\w.+-]+@[\w.-]+\.[a-z]{2,})|(?:\d{6}[ -]?[1-4]\d{6})|(?:\d[\d -]{9,}\d)/i.test(
    text,
  );
export function validatePost(title, content, category) {
  if (title.trim().length < 2 || title.trim().length > 100)
    return "제목은 2~100자로 입력해 주세요.";
  if (content.trim().length < 10 || content.trim().length > 5000)
    return "내용은 10~5,000자로 입력해 주세요.";
  if (
    !["phishing", "smishing", "misinfo", "ai", "account", "other"].includes(
      category,
    )
  )
    return "카테고리를 선택해 주세요.";
  return "";
}
