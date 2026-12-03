// URL을 링크로 렌더링하지 않으며 마침표를 바꿔 복사 후 오클릭도 줄인다.
export function defang(value = "") {
  return String(value)
    .replace(/https:/gi, "hxxps:")
    .replace(/http:/gi, "hxxp:")
    .replace(/\./g, "[.]")
    .replace(/@/g, "[@]");
}
export function defangText(text = "") {
  return String(text).replace(
    /(?:https?:\/\/|www\.)[^\s<>"']+|\b(?:[a-z0-9-]+\.)+(?:[a-z]{2,})(?::\d+)?(?:\/[^\s<>"']*)?/gi,
    (v) => defang(v),
  );
}
