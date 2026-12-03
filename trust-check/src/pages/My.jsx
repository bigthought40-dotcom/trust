import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase, rpc } from "../lib/supabaseClient";
import { removeImages } from "../lib/imageUtils";
import { SIGNALS, gradeLabel } from "../lib/signals";
import { validateNickname } from "../lib/validators";
import {
  PageHeading,
  Notice,
  Loading,
  Empty,
  ErrorBox,
  useAsync,
  useToast,
  Field,
  dateText,
} from "../components/UI";
import Icon from "../components/Icon";
function Trend({ attempts }) {
  const rows = [...attempts].reverse();
  if (!rows.length) return <Empty />;
  const points = rows
    .map(
      (a, i) =>
        `${40 + i * (520 / Math.max(1, rows.length - 1))},${160 - a.score * 1.3}`,
    )
    .join(" ");
  return (
    <div className="chart">
      <svg
        viewBox="0 0 600 205"
        role="img"
        aria-label={
          "최근 점수 변화: " + rows.map((a) => a.score + "점").join(", ")
        }
      >
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line
              x1="35"
              x2="575"
              y1={160 - v * 1.3}
              y2={160 - v * 1.3}
              stroke="#C6BEA5"
            />
            <text x="4" y={165 - v * 1.3}>
              {v}
            </text>
          </g>
        ))}
        <polyline
          points={points}
          fill="none"
          stroke="#354D35"
          strokeWidth="3"
        />
        {rows.map((a, i) => (
          <g key={a.id}>
            <circle
              cx={40 + i * (520 / Math.max(1, rows.length - 1))}
              cy={160 - a.score * 1.3}
              r="5"
              fill="#354D35"
            />
            <text
              x={40 + i * (520 / Math.max(1, rows.length - 1))}
              y="190"
              textAnchor="middle"
            >
              {i + 1}회
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
function Breakdown({ rows, count, isSignal = false }) {
  if (!rows.length) return <Empty>학습 기록이 쌓이면 표시됩니다.</Empty>;
  return rows.map((row) => (
    <div className="stats-row" key={row.key}>
      <div>
        <strong>
          {isSignal ? (
            <>
              <Icon name={SIGNALS[row.key]?.icon} size={17} />{" "}
              {SIGNALS[row.key]?.name}
            </>
          ) : (
            row.key
          )}
        </strong>
        <small>
          {row.total}문제 · 잘 모르겠어요 {row.unknown}개
        </small>
      </div>
      {count < 3 || row.total < 5 ? (
        <span className="muted">데이터가 충분하지 않습니다.</span>
      ) : (
        <>
          <svg
            viewBox="0 0 120 12"
            aria-label={`정답률 ${Math.round((row.correct / row.total) * 100)}%`}
            role="img"
          >
            <rect width="120" height="12" rx="6" fill="#E4DCC5" />
            <rect
              width={(120 * row.correct) / row.total}
              height="12"
              rx="6"
              fill="#354D35"
            />
          </svg>
          <strong>{Math.round((row.correct / row.total) * 100)}%</strong>
        </>
      )}
    </div>
  ));
}
export default function My() {
  const { user, profile, profileError, refreshProfile } = useAuth();
  const stats = useAsync(() => rpc("get_my_stats"), [user?.id]);
  const [nickname, setNickname] = useState(profile?.nickname || ""),
    [password, setPassword] = useState(""),
    [deleteContent, setDeleteContent] = useState(false),
    [busy, setBusy] = useState("");
  const toast = useToast(),
    navigate = useNavigate();
  async function changeNickname(e) {
    e.preventDefault();
    setBusy("nickname");
    try {
      const error = validateNickname(nickname);
      if (error) throw new Error(error);
      const { error: dbError } = await supabase
        .from("profiles")
        .update({ nickname })
        .eq("id", user.id);
      if (dbError)
        throw new Error(
          dbError.code === "23505"
            ? "이미 사용 중인 닉네임입니다."
            : dbError.message,
        );
      await refreshProfile();
      toast("닉네임이 변경되었습니다.");
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy("");
    }
  }
  async function deleteAccount(e) {
    e.preventDefault();
    if (
      !window.confirm(
        deleteContent
          ? "계정과 내 게시물·댓글·이미지를 모두 삭제할까요? 되돌릴 수 없습니다."
          : "계정을 삭제할까요? 게시물·댓글·이미지는 탈퇴한 사용자 이름으로 유지됩니다.",
      )
    )
      return;
    setBusy("delete");
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: user.email,
        password,
      });
      if (error) throw new Error("비밀번호를 확인해주세요.");
      if (deleteContent) {
        let offset = 0,
          paths = [];
        while (true) {
          const { data, error } = await supabase.storage
            .from("report-images")
            .list(user.id, { limit: 1000, offset });
          if (error) throw error;
          paths.push(
            ...data.filter((v) => v.id).map((v) => `${user.id}/${v.name}`),
          );
          if (data.length < 1000) break;
          offset += 1000;
        }
        for (let i = 0; i < paths.length; i += 100)
          await removeImages(paths.slice(i, i + 100));
      }
      await rpc("delete_my_account", { p_delete_content: deleteContent });
      await supabase.auth.signOut({ scope: "local" });
      localStorage.removeItem("tc-draft-" + user.id);
      sessionStorage.removeItem("tc-current-quiz");
      toast("계정이 삭제되었습니다.");
      navigate("/");
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy("");
    }
  }
  const data = stats.data;
  const weak = (rows) =>
    rows
      .filter((v) => data.count >= 3 && v.total >= 5)
      .sort((a, b) => a.correct / a.total - b.correct / b.total)[0];
  return (
    <div className="container">
      <PageHeading
        eyebrow="MY SECURITY"
        title={`${profile?.nickname || "나"}의 보안 기록`}
      >
        점수보다 중요한 것은, 확인하는 습관이 쌓이는 과정입니다.
      </PageHeading>
      {profileError && <ErrorBox error={profileError} />}
      {stats.loading ? (
        <Loading />
      ) : stats.error ? (
        <ErrorBox error={stats.error} retry={stats.reload} />
      ) : (
        <>
          <div className="metrics-grid">
            {[
              ["최근 점수", data.recent[0]?.score, "점"],
              ["총 응시 횟수", data.count, "회"],
              ["평균 점수", data.average, "점"],
              ["최고 점수", data.best, "점"],
            ].map(([title, value, unit]) => (
              <div className="metric panel" key={title}>
                <span>{title}</span>
                <strong>
                  {value ?? "—"}
                  <small>{unit}</small>
                </strong>
              </div>
            ))}
          </div>
          <div className="result-columns">
            <section className="panel">
              <h2>최근 10회 점수 변화</h2>
              <Trend attempts={data.recent} />
            </section>
            <section className="panel">
              <h2>더 연습해 볼 부분</h2>
              <p>
                유형:{" "}
                <strong>
                  {weak(data.categories)?.key || "데이터가 충분하지 않습니다."}
                </strong>
              </p>
              <p>
                위험 신호:{" "}
                <strong>
                  {SIGNALS[weak(data.signals)?.key]?.name ||
                    "데이터가 충분하지 않습니다."}
                </strong>
              </p>
              <Notice>
                3회 이상 응시하고 각 유형·신호에서 5문제 이상 풀어야 정답률을
                바탕으로 안내합니다. 잘 모르겠다는 선택은 별도로 집계합니다.
              </Notice>
            </section>
          </div>
          <section className="panel">
            <h2>카테고리별 정답률</h2>
            <Breakdown rows={data.categories} count={data.count} />
          </section>
          <section className="panel">
            <h2>위험 신호별 학습</h2>
            <Breakdown rows={data.signals} count={data.count} isSignal />
          </section>
          <section className="panel">
            <div className="section-top">
              <h2>최근 시도 기록</h2>
              <Link to="/quiz" className="subtle-link">
                퀴즈 풀기
              </Link>
            </div>
            {data.recent.length ? (
              data.recent.map((a) => (
                <Link
                  className="attempt-row"
                  key={a.id}
                  to={"/my/attempts/" + a.id}
                >
                  <span>{dateText(a.created_at)}</span>
                  <strong>{a.score}점</strong>
                  <span>{gradeLabel(a.grade)}</span>
                  <span>상세 보기</span>
                </Link>
              ))
            ) : (
              <Empty>아직 완료한 퀴즈가 없습니다.</Empty>
            )}
          </section>
        </>
      )}
      <section className="panel settings">
        <h2>
          <Icon name="lock" /> 계정 설정
        </h2>
        <form onSubmit={changeNickname}>
          <Field id="my-nickname" label="닉네임 변경">
            <input
              id="my-nickname"
              maxLength={12}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              required
            />
          </Field>
          <button className="button secondary" disabled={Boolean(busy)}>
            {busy === "nickname" ? "변경 중…" : "닉네임 변경"}
          </button>
        </form>
        <details className="delete-account">
          <summary>회원 탈퇴</summary>
          <p>
            이메일·프로필·퀴즈 기록을 삭제합니다. 콘텐츠 처리 방법을 선택해
            주세요.
          </p>
          <form onSubmit={deleteAccount}>
            <label className="checkbox">
              <input
                type="radio"
                name="delete"
                checked={!deleteContent}
                onChange={() => setDeleteContent(false)}
              />
              게시물·댓글·이미지 유지 (작성자: 탈퇴한 사용자)
            </label>
            <label className="checkbox">
              <input
                type="radio"
                name="delete"
                checked={deleteContent}
                onChange={() => setDeleteContent(true)}
              />
              내 게시물·댓글·이미지 모두 삭제
            </label>
            <Field label="비밀번호 재확인" id="delete-password">
              <input
                id="delete-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
            <Notice>
              이미지 파일 삭제 후 DB 계정을 삭제합니다. 중간에 실패하면 일부
              이미지가 먼저 삭제될 수 있으며 다시 시도할 수 있습니다.
            </Notice>
            <button className="button danger" disabled={Boolean(busy)}>
              {busy === "delete" ? "삭제 처리 중…" : "계정 삭제"}
            </button>
          </form>
        </details>
      </section>
    </div>
  );
}
