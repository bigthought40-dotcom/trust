import { useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  Navigate,
} from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { safeRedirect } from "../lib/safeRedirect";
import { Loading, useToast } from "./UI";
import Icon from "./Icon";
const links = [
  ["/", "홈"],
  ["/check", "정보 체크"],
  ["/quiz", "퀴즈"],
  ["/board", "커뮤니티"],
  ["/my", "나의 보안"],
];
export function Protected({ admin = false, children }) {
  const { user, profile, loading } = useAuth();
  const l = useLocation();
  if (loading) return <Loading />;
  if (!user)
    return (
      <Navigate
        to={"/login?redirect=" + encodeURIComponent(safeRedirect(l.pathname))}
        replace
      />
    );
  if (admin && profile?.role !== "admin")
    return <div className="state">관리자 권한이 필요합니다.</div>;
  return children;
}
export default function Layout() {
  const [open, setOpen] = useState(false),
    [loggingOut, setLoggingOut] = useState(false);
  const { user, profile } = useAuth();
  const location = useLocation(),
    navigate = useNavigate(),
    toast = useToast();
  const toggle = useRef();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
    document.title = "TRUST CHECK · 정보 확인 노트";
  }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
      if (e.key === "Tab") {
        const nodes = [
          toggle.current,
          ...document.querySelectorAll(".navigation a,.navigation button"),
        ];
        const first = nodes[0],
          last = nodes.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  async function logout() {
    setLoggingOut(true);
    const { error } = await supabase.auth.signOut();
    setLoggingOut(false);
    if (error) {
      toast("로그아웃에 실패했습니다. 다시 시도해 주세요.", "error");
      return;
    }
    setOpen(false);
    navigate("/");
    toast("로그아웃되었습니다.");
  }
  return (
    <>
      <a className="skip-link" href="#main">
        본문 바로가기
      </a>
      <div className="desktop-strip" aria-hidden="true">
        <div className="desktop-strip-inner">
          <span>
            <span className="window-dots">
              <i />
              <i />
              <i />
            </span>{" "}
            TRUST CHECK / 정보 확인 작업실
          </span>
          <span>문자 · SNS · 뉴스 · 공지</span>
        </div>
      </div>
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="brand" aria-label="TRUST CHECK 홈">
            <span className="brand-icon">
              <Icon size={24} />
            </span>
            <span>
              TRUST<span className="brand-light"> CHECK</span>
            </span>
          </Link>
          <button
            ref={toggle}
            className="menu-button icon-button"
            aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
            aria-expanded={open}
            aria-controls="main-navigation"
            onClick={() => setOpen(!open)}
          >
            <Icon name={open ? "close" : "menu"} />
          </button>
          {open && (
            <div className="menu-scrim" onClick={() => setOpen(false)} />
          )}
          <nav
            id="main-navigation"
            className={"navigation " + (open ? "open" : "")}
            aria-label="주 메뉴"
          >
            {links.map(([path, label]) => (
              <NavLink key={path} to={path} end={path === "/"}>
                {label}
              </NavLink>
            ))}
            {profile?.role === "admin" && <NavLink to="/admin">관리자</NavLink>}
            <span className="nav-divider" />
            {user ? (
              <>
                <Link to="/my" className="nav-account">
                  {profile?.nickname || "내 계정"}
                </Link>
                <button
                  className="text-button"
                  disabled={loggingOut}
                  onClick={logout}
                >
                  {loggingOut ? "로그아웃 중…" : "로그아웃"}
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login">로그인</NavLink>
                <Link className="button small" to="/signup">
                  회원가입
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main" tabIndex="-1">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <Link className="brand footer-brand" to="/">
              <Icon size={22} /> TRUST CHECK
            </Link>
            <p>출처를 살펴보고, 공식 경로에서 확인해요.</p>
          </div>
          <div className="footer-links">
            <Link to="/privacy">개인정보 처리방침</Link>
            <Link to="/check">정보 확인 안내</Link>
            <span>© {new Date().getFullYear()} TRUST CHECK</span>
          </div>
        </div>
        <div className="footer-note">
          TRUST CHECK는 정보 확인을 돕는 보조 도구입니다. 정보의 사실 여부를
          판정하지 않습니다.
        </div>
      </footer>
    </>
  );
}
