import { defang } from "./defang";
const shorteners = [
  "bit.ly",
  "t.co",
  "tinyurl.com",
  "url.kr",
  "cutt.ly",
  "short.test",
];
// 공식 이름 일치는 안전을 보증하지 않는다. 이 사전은 관리자가 확장할 수 있다.
const brands = [
  { name: "saebom", domains: ["saebom.example"] },
  { name: "pureun", domains: ["pureun.example"] },
];
export function extractUrls(text = "") {
  const pattern =
    /(?:https?:\/\/|www\.)[^\s<>"']+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|kr|co|io|ly|test|example|xyz|top|click|zip|info|shop)(?::\d+)?(?:[\/?#][^\s<>"']*)?/gi;
  const found = [];
  for (const m of text.matchAll(pattern)) {
    const raw = m[0].replace(/[.,!?;:。]+$/, "").replace(/[)\]（）、]+$/, "");
    try {
      const u = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
      if (u.hostname.includes(".") || u.hostname.startsWith("["))
        found.push({ raw, start: m.index, end: m.index + raw.length, url: u });
    } catch {
      /* 잘못된 주소는 네트워크 요청 없이 건너뛴다. */
    }
  }
  return found;
}
export function checkUrls(text) {
  return extractUrls(text).map(({ raw, start, end, url }) => {
    const host = url.hostname.toLowerCase();
    const reasons = [];
    if (url.protocol === "http:") reasons.push("암호화되지 않은 HTTP 주소");
    if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) || host.startsWith("["))
      reasons.push("IP 주소를 사용한 호스트");
    if (host.includes("xn--"))
      reasons.push("국제화 도메인(punycode), 철자 확인 필요");
    if (shorteners.includes(host))
      reasons.push("최종 목적지를 알기 어려운 단축 주소");
    if ((host.match(/-/g) || []).length >= 3 || host.split(".").length >= 5)
      reasons.push("하이픈 또는 하위 도메인이 많음");
    if (raw.includes("@"))
      reasons.push("@ 앞부분이 실제 호스트처럼 보일 수 있음");
    if (/\.(xyz|top|click|zip)$/.test(host))
      reasons.push("추가 확인이 필요한 최상위 도메인");
    if (
      brands.some(
        (b) =>
          host.includes(b.name) &&
          !b.domains.some((d) => host === d || host.endsWith("." + d)),
      )
    )
      reasons.push("기관 이름과 공식 도메인이 일치하지 않음");
    if (/\.(apk|exe|msi|scr|bat)(?:$|[?#])/i.test(url.pathname + url.search))
      reasons.push("실행 파일 다운로드 형태");
    return { display: defang(raw), start, end, reasons };
  });
}
