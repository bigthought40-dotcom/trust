import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
function isPublicKey(value) {
  if (value?.startsWith("sb_publishable_")) return true;
  try {
    return (
      JSON.parse(
        atob(value.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
      ).role === "anon"
    );
  } catch {
    return false;
  }
}
export const configured = Boolean(
  url && /^https:\/\//.test(url) && isPublicKey(key),
);
// 비밀 키를 실수로 넣어도 클라이언트를 만들지 않는다. 공개 키와 RLS를 함께 사용한다.
export const supabase = configured
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: "pkce",
      },
    })
  : null;
export const siteUrl = (
  import.meta.env.VITE_SITE_URL || window.location.origin
).replace(/\/$/, "");
export async function rpc(name, params = {}) {
  if (!supabase)
    throw new Error(
      "Supabase 연결 설정이 필요합니다. README의 설정 단계를 확인해 주세요.",
    );
  const { data, error } = await supabase.rpc(name, params);
  if (error) throw error;
  return data;
}
export async function query(request) {
  if (!supabase) throw new Error("Supabase 연결 설정이 필요합니다.");
  const { data, error } = await request(supabase);
  if (error) throw error;
  return data;
}
