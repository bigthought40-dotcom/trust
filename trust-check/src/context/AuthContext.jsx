import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
const AuthContext = createContext();
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null),
    [profile, setProfile] = useState(null),
    [loading, setLoading] = useState(true),
    [profileError, setProfileError] = useState(null);
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let active = true;
    let revision = 0;
    async function update(next) {
      const current = ++revision;
      setSession(next);
      setProfile(null);
      setProfileError(null);
      if (next) {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", next.user.id)
          .single();
        if (active && revision === current) {
          setProfile(data);
          setProfileError(error);
        }
      }
      if (active && revision === current) setLoading(false);
    }
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (active) {
          if (error) setProfileError(error);
          update(data.session);
        }
      })
      .catch((error) => {
        if (active) {
          setProfileError(error);
          setLoading(false);
        }
      });
    // 콜백 안에서 Auth API를 다시 호출하면 교착될 수 있어 프로필 읽기는 다음 작업으로 넘긴다.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      if (active) setTimeout(() => active && update(next), 0);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  async function refreshProfile() {
    if (!session?.user) return;
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", session.user.id)
      .single();
    if (error) throw error;
    setProfile(data);
  }
  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user,
        profile,
        loading,
        profileError,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);
