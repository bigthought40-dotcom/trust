const routes = [
  /^\/$/,
  /^\/(check|quiz|login|signup|verify|forgot-password|reset-password|my|board|admin|privacy)$/,
  /^\/quiz\/(play|result)$/,
  /^\/my\/attempts\/[0-9a-f-]{36}$/i,
  /^\/board\/(new|[0-9a-f-]{36})$/i,
  /^\/board\/[0-9a-f-]{36}\/edit$/i,
];
export function safeRedirect(value) {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[:\\\\\x00-\x1f\x7f]/.test(value) ||
    /%|[?#]/.test(value)
  )
    return "/";
  return routes.some((r) => r.test(value)) ? value : "/";
}
