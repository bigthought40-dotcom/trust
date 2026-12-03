import { useEffect, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase, configured, rpc, siteUrl } from "../lib/supabaseClient";
import { safeRedirect } from "../lib/safeRedirect";
import {
  validateNickname,
  validatePassword,
  passwordStrength,
} from "../lib/validators";
import { Field, Notice, useToast } from "../components/UI";
import Icon from "../components/Icon";
function AuthShell({ title, subtitle, children }) {
  return (
    <div className="auth-wrap">
      <section className="auth-card">
        <span className="auth-icon">
          <Icon name="lock" size={28} />
        </span>
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
        {!configured && (
          <Notice tone="warning">
            Supabase 연결 설정이 필요합니다. README를 확인해 주세요.
          </Notice>
        )}
        {children}
      </section>
      <p className="auth-foot">
        <Icon name="shield" size={16} /> 개인정보는 필요한 만큼만, 권한은
        최소한으로.
      </p>
    </div>
  );
}
function useFormAction() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const toast = useToast();
  async function run(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run, toast };
}
export function Signup() {
  const [form, set] = useState({
      email: "",
      password: "",
      confirm: "",
      nickname: "",
      privacy: false,
      age: false,
    }),
    [available, setAvailable] = useState(null);
  const { busy, error, run, toast } = useFormAction();
  const navigate = useNavigate();
  const nicknameError = validateNickname(form.nickname);
  useEffect(() => {
    setAvailable(null);
    if (nicknameError || !configured) return;
    let live = true;
    const timer = setTimeout(
      () =>
        rpc("is_nickname_available", { p_nickname: form.nickname })
          .then(
            (v) =>
              live &&
              setAvailable(
                v
                  ? "사용할 수 있는 닉네임입니다."
                  : "이미 사용 중인 닉네임입니다.",
              ),
          )
          .catch(
            () =>
              live &&
              setAvailable(
                "중복 확인에 실패했습니다. 잠시 후 다시 시도해 주세요.",
              ),
          ),
      500,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [form.nickname]);
  const change = (e) =>
    set((v) => ({
      ...v,
      [e.target.name]:
        e.target.type === "checkbox" ? e.target.checked : e.target.value,
    }));
  async function submit(e) {
    e.preventDefault();
    run(async () => {
      const invalid =
        nicknameError ||
        validatePassword(form.password, form.email, form.nickname);
      if (invalid) throw new Error(invalid);
      if (form.password !== form.confirm)
        throw new Error("비밀번호가 일치하지 않습니다.");
      if (!form.privacy || !form.age)
        throw new Error("필수 동의를 확인해 주세요.");
      const { error } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          emailRedirectTo: siteUrl + "/verify",
          data: {
            nickname: form.nickname,
            privacy_agreed: true,
            age_confirmed: true,
          },
        },
      });
      if (error) {
        const free = await rpc("is_nickname_available", {
          p_nickname: form.nickname,
        });
        throw new Error(
          !free
            ? "이미 사용 중인 닉네임입니다."
            : "가입 정보를 확인해 주세요. 이메일 설정 또는 발송 제한으로 가입이 완료되지 않았을 수 있습니다.",
        );
      }
      toast("가입 요청이 접수되었습니다. 이메일을 확인해 주세요.");
      sessionStorage.setItem("tc-verify-email", form.email);
      navigate("/verify", { state: { email: form.email } });
    });
  }
  return (
    <AuthShell
      title="안전한 정보 습관의 시작"
      subtitle="TRUST CHECK에 가입하고 학습 기록을 모아보세요."
    >
      <form onSubmit={submit}>
        <Field label="이메일" id="email">
          <input
            id="email"
            type="email"
            name="email"
            value={form.email}
            onChange={change}
            autoComplete="email"
            required
            maxLength={254}
          />
        </Field>
        <Field
          label="닉네임"
          id="nickname"
          error={form.nickname && nicknameError}
        >
          <input
            id="nickname"
            name="nickname"
            value={form.nickname}
            onChange={change}
            autoComplete="nickname"
            required
            maxLength={12}
          />
          <small aria-live="polite">
            {available || "한글·영문·숫자·_ 2~12자"}
          </small>
        </Field>
        <Field label="비밀번호" id="password">
          <input
            id="password"
            name="password"
            type="password"
            value={form.password}
            onChange={change}
            autoComplete="new-password"
            minLength={8}
            required
          />
          <meter
            min="0"
            max="4"
            value={passwordStrength(form.password)}
            aria-label="비밀번호 강도"
          />
          <small>8자 이상, 영문·숫자 포함. 이메일·닉네임 포함 금지.</small>
        </Field>
        <Field label="비밀번호 확인" id="confirm">
          <input
            id="confirm"
            name="confirm"
            type="password"
            value={form.confirm}
            onChange={change}
            autoComplete="new-password"
            required
          />
        </Field>
        <label className="checkbox">
          <input
            type="checkbox"
            name="privacy"
            checked={form.privacy}
            onChange={change}
            required
          />
          <span>
            <Link to="/privacy">개인정보 처리방침</Link>에 동의합니다. (필수)
          </span>
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            name="age"
            checked={form.age}
            onChange={change}
            required
          />
          <span>만 14세 이상입니다. (필수)</span>
        </label>
        <small>
          만 14세 미만은 법정대리인 동의 절차가 필요할 수 있어 이번 버전의 가입
          대상에서 제외합니다. 생년월일은 수집하지 않습니다.
        </small>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <button className="button full" disabled={busy || !configured}>
          {busy ? "가입 처리 중…" : "회원가입"}
        </button>
      </form>
      <p className="center">
        이미 계정이 있나요? <Link to="/login">로그인</Link>
      </p>
    </AuthShell>
  );
}
export function Login() {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [unverified, setUnverified] = useState(false);
  const { busy, error, run, toast } = useFormAction();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  async function submit(e) {
    e.preventDefault();
    run(async () => {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        if (error.code === "email_not_confirmed") {
          setUnverified(true);
          sessionStorage.setItem("tc-verify-email", email);
        }
        throw new Error("이메일 또는 비밀번호를 확인해주세요.");
      }
      toast("로그인되었습니다.");
      navigate(safeRedirect(params.get("redirect")), { replace: true });
    });
  }
  return (
    <AuthShell
      title="다시 만나 반가워요"
      subtitle="로그인하고 나의 보안 습관을 이어가세요."
    >
      <form onSubmit={submit}>
        <Field label="이메일" id="email">
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>
        <Field label="비밀번호" id="password">
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </Field>
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        {unverified && (
          <Notice>
            이메일 인증이 필요합니다.{" "}
            <Link to="/verify" state={{ email }}>
              코드 입력 및 재전송
            </Link>
          </Notice>
        )}
        <button className="button full" disabled={busy || !configured}>
          {busy ? "로그인 중…" : "로그인"}
        </button>
      </form>
      <div className="auth-links">
        <Link to="/forgot-password">비밀번호 찾기</Link>
        <Link to="/signup">회원가입</Link>
      </div>
    </AuthShell>
  );
}
export function Verify() {
  const location = useLocation();
  const [email, setEmail] = useState(
      location.state?.email || sessionStorage.getItem("tc-verify-email") || "",
    ),
    [code, setCode] = useState(""),
    [remaining, setRemaining] = useState(() =>
      Math.max(
        0,
        Math.ceil(
          (Number(sessionStorage.getItem("tc-resend-after")) - Date.now()) /
            1000,
        ),
      ),
    );
  const { busy, error, run } = useFormAction();
  const navigate = useNavigate(),
    toast = useToast();
  useEffect(() => {
    const timer = setInterval(
      () =>
        setRemaining(
          Math.max(
            0,
            Math.ceil(
              (Number(sessionStorage.getItem("tc-resend-after")) - Date.now()) /
                1000,
            ),
          ),
        ),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  function verify(e) {
    e.preventDefault();
    run(async () => {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: "email",
      });
      if (error) throw new Error("인증 코드와 유효 시간을 확인해 주세요.");
      sessionStorage.removeItem("tc-verify-email");
      toast("이메일 인증이 완료되었습니다.");
      navigate("/my");
    });
  }
  function resend() {
    run(async () => {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      if (error) throw error;
      sessionStorage.setItem("tc-resend-after", String(Date.now() + 60000));
      setRemaining(60);
      toast("인증 코드를 다시 보냈습니다.");
    });
  }
  return (
    <AuthShell
      title="이메일을 확인해 주세요"
      subtitle="메일로 받은 인증 코드를 입력해 주세요."
    >
      <form onSubmit={verify}>
        <Field label="가입 이메일" id="email">
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>
        <Field label="인증 코드" id="code">
          <input
            id="code"
            className="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6,10}"
            maxLength={10}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            required
          />
        </Field>
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        <button className="button full" disabled={busy || !configured}>
          {busy ? "확인 중…" : "인증하기"}
        </button>
      </form>
      <button
        className="button secondary full"
        disabled={busy || remaining > 0 || !email || !configured}
        onClick={resend}
      >
        {remaining > 0
          ? `${remaining}초 후 다시 보내기`
          : "인증 코드 다시 보내기"}
      </button>
    </AuthShell>
  );
}
export function ForgotPassword() {
  const [email, setEmail] = useState(""),
    [sent, setSent] = useState(false);
  const { busy, error, run, toast } = useFormAction();
  function submit(e) {
    e.preventDefault();
    run(async () => {
      await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: siteUrl + "/reset-password",
      });
      setSent(true);
      toast("가입된 이메일이라면 재설정 메일을 보냈습니다.");
    });
  }
  return (
    <AuthShell
      title="비밀번호 재설정"
      subtitle="가입할 때 사용한 이메일을 입력해 주세요."
    >
      {sent ? (
        <Notice>
          가입된 이메일이라면 재설정 메일을 보냈습니다. 메일이 도착하지 않으면
          잠시 후 다시 시도해 주세요.
        </Notice>
      ) : (
        <form onSubmit={submit}>
          <Field label="이메일" id="email">
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          {error && <p className="field-error">{error}</p>}
          <button className="button full" disabled={busy || !configured}>
            {busy ? "요청 중…" : "재설정 메일 받기"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
export function ResetPassword() {
  const { user, profile } = useAuth();
  const [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState("");
  const { busy, error, run } = useFormAction();
  const navigate = useNavigate(),
    toast = useToast();
  function submit(e) {
    e.preventDefault();
    run(async () => {
      const invalid = validatePassword(
        password,
        user?.email,
        profile?.nickname,
      );
      if (invalid) throw new Error(invalid);
      if (password !== confirm)
        throw new Error("비밀번호가 일치하지 않습니다.");
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast("비밀번호가 변경되었습니다.");
      navigate("/my");
    });
  }
  return (
    <AuthShell
      title="새 비밀번호 설정"
      subtitle="메일 링크를 연 브라우저에서 설정해 주세요."
    >
      {!user ? (
        <Notice>
          유효한 재설정 메일 링크를 먼저 열어주세요.{" "}
          <Link to="/forgot-password">메일 다시 요청하기</Link>
        </Notice>
      ) : (
        <form onSubmit={submit}>
          <Field label="새 비밀번호" id="password">
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
          <Field label="비밀번호 확인" id="confirm">
            <input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
          </Field>
          {error && (
            <p role="alert" className="field-error">
              {error}
            </p>
          )}
          <button className="button full" disabled={busy}>
            {busy ? "변경 중…" : "비밀번호 변경"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
