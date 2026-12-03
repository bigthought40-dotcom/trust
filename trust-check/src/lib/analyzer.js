import { SIGNALS, riskLevel } from "./signals";
import { RULES, SOURCE_PATTERN, EVIDENCE_PATTERN, DATE_PATTERN } from "./rules";
import { checkUrls } from "./urlCheck";
export function analyze(text, now = new Date()) {
  text = String(text).slice(0, 5000);
  const findings = [];
  const positives = [];
  function add(id, weight, matches = []) {
    findings.push({ ...SIGNALS[id], weight, matches });
  }
  for (const rule of RULES) {
    const matches = [
      ...text.matchAll(new RegExp(rule.pattern.source, rule.pattern.flags)),
    ]
      .filter(
        (m) =>
          !/(요구하지|요청하지|알려주지|설치하지)/.test(
            text.slice(m.index, m.index + m[0].length + 40),
          ),
      )
      .map((m) => ({ start: m.index, end: m.index + m[0].length, text: m[0] }));
    if (matches.length) add(rule.id, rule.weight, matches);
  }
  const urls = checkUrls(text);
  const risky = urls.filter((u) => u.reasons.length);
  if (risky.length)
    add(
      "SUSPICIOUS_LINK",
      22,
      risky.map((u) => ({
        start: u.start,
        end: u.end,
        text: text.slice(u.start, u.end),
      })),
    );
  const hasSource = new RegExp(SOURCE_PATTERN).test(text);
  const hasEvidence = new RegExp(EVIDENCE_PATTERN).test(text);
  if (text.trim() && !hasSource) add("NO_SOURCE", 9);
  else if (hasSource)
    positives.push(
      "출처를 나타내는 표현이 있습니다. 원문과 발행 기관을 확인해 보세요.",
    );
  if (text.trim() && !hasEvidence) add("NO_EVIDENCE", 9);
  else if (hasEvidence)
    positives.push("근거 또는 공식 안내를 나타내는 표현이 있습니다.");
  const dates = [...text.matchAll(new RegExp(DATE_PATTERN))];
  if (dates.length)
    positives.push(
      "날짜가 명시되어 있습니다. 실제 발행일과 같은지 확인하세요.",
    );
  if (
    !findings.some((f) => f.id === "OUTDATED") &&
    dates.some((d) => Number(d[0].slice(0, 4)) < now.getFullYear() - 1) &&
    /최신|오늘|방금|속보/.test(text)
  )
    add(
      "OUTDATED",
      12,
      dates.map((d) => ({
        start: d.index,
        end: d.index + d[0].length,
        text: d[0],
      })),
    );
  if (/^\s*\[.*공지|정기\s*점검|이용\s*안내/.test(text))
    positives.push("공식 안내에서 자주 쓰이는 형식입니다.");
  const score = Math.max(
    0,
    Math.min(
      100,
      findings.reduce((sum, f) => sum + f.weight, 0),
    ),
  );
  return {
    level: riskLevel(score),
    score,
    findings,
    positives,
    checklist: [
      "공식 홈페이지에 같은 공지가 있는지 확인",
      "문자 속 링크 대신 공식 앱에서 확인",
      "해당 기관의 공식 고객센터를 직접 검색해 문의",
    ],
    urls,
  };
}
export function highlightParts(text, findings) {
  const ranges = findings
    .flatMap((f) => f.matches)
    .sort((a, b) => a.start - b.start);
  const merged = [];
  for (const r of ranges) {
    const last = merged.at(-1);
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
  }
  const parts = [];
  let pos = 0;
  for (const r of merged) {
    if (r.start > pos)
      parts.push({ text: text.slice(pos, r.start), mark: false });
    parts.push({ text: text.slice(r.start, r.end), mark: true });
    pos = r.end;
  }
  if (pos < text.length) parts.push({ text: text.slice(pos), mark: false });
  return parts;
}
