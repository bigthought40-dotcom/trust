import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { rpc, configured } from "../lib/supabaseClient";
import { SIGNALS, gradeLabel } from "../lib/signals";
import { defangText } from "../lib/defang";
import {
  PageHeading,
  Notice,
  ErrorBox,
  Loading,
  useAsync,
  useToast,
  Empty,
  dateText,
} from "../components/UI";
import Icon from "../components/Icon";
const SESSION_KEY = "tc-current-quiz";
function readAttempt() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY)) || null;
  } catch {
    return null;
  }
}
function saveAttempt(value) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
}
export function shuffle(questions) {
  const result = [...questions];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function Quiz() {
  const [count, setCount] = useState(10),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  const { user } = useAuth();
  const navigate = useNavigate(),
    toast = useToast();
  const previous = readAttempt();
  async function start() {
    setBusy(true);
    setError(null);
    try {
      const data = await rpc("start_quiz_attempt", { p_count: count });
      saveAttempt({
        ...data,
        questions: shuffle(data.questions),
        index: 0,
        answers: {},
      });
      toast("퀴즈가 시작되었습니다.");
      navigate("/quiz/play");
    } catch (e) {
      setError(e);
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="container narrow">
      <PageHeading
        eyebrow="SECURITY PRACTICE"
        title="나의 보안 판단력을 알아볼까요?"
      >
        일상과 닮은 가상 사례로, 잠깐 멈추고 확인하는 연습을 해보세요.
      </PageHeading>
      <section className="quiz-intro panel">
        <span className="large-icon">
          <Icon name="book" size={40} />
        </span>
        <h2>피싱·허위정보 테스트</h2>
        <p>
          문자, 메일, SNS 속 확인이 필요한 신호를 찾아보세요.
          <br />
          정답보다 중요한 것은 안전하게 확인하는 습관입니다.
        </p>
        <div className="quiz-facts">
          <span>
            <Icon name="clock" /> 약 5~10분
          </span>
          <span>
            <Icon name="shield" /> 3지선다
          </span>
          <span>
            <Icon name="users" /> 비회원도 참여 가능
          </span>
        </div>
        <fieldset className="count-options">
          <legend>문제 수 선택</legend>
          {[10, 15].map((n) => (
            <label key={n} className={count === n ? "selected" : ""}>
              <input
                type="radio"
                name="count"
                value={n}
                checked={count === n}
                onChange={() => setCount(n)}
              />
              <strong>{n}문제</strong>
              <span>{n === 10 ? "가볍게 시작하기" : "차근차근 연습하기"}</span>
            </label>
          ))}
        </fieldset>
        <Notice>
          답은 한 번 제출하면 바꿀 수 없습니다. 잘 모르겠다면 멈추는 선택도
          좋아요. 응시 시간은 1시간입니다.
        </Notice>
        {!user && (
          <p className="muted">
            익명 기록은 24시간 동안 보관됩니다. 완료 후 로그인하면 내 계정에
            연결할 수 있습니다. 현재 탭의 저장 정보를 지우면 익명 기록에 다시
            접근할 수 없습니다.
          </p>
        )}
        {error && <ErrorBox error={error} />}
        <button
          className="button full"
          disabled={busy || !configured}
          onClick={start}
        >
          {busy ? "문제를 준비하고 있어요…" : "퀴즈 시작하기"}
        </button>
        {!configured && (
          <Notice tone="warning">
            Supabase 연결 후 실제 DB의 문제로 시작할 수 있습니다.
          </Notice>
        )}
        {previous && (
          <Link
            className="button secondary full"
            to={previous.finished ? "/quiz/result" : "/quiz/play"}
          >
            이 탭의 최근 퀴즈 {previous.finished ? "결과 보기" : "이어 풀기"}
          </Link>
        )}
      </section>
    </div>
  );
}
const choicesFor = (q) => [
  {
    value: "safe",
    label: q.kind === "misinfo" ? "믿을 만한 정보" : "안전한 메시지",
  },
  {
    value: "danger",
    label:
      q.kind === "misinfo"
        ? "허위정보일 가능성이 높음"
        : "피싱 가능성이 높은 메시지",
  },
  { value: "unknown", label: "잘 모르겠다" },
];
export function QuizPlay() {
  const [attempt, setAttempt] = useState(readAttempt),
    [choice, setChoice] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  const navigate = useNavigate(),
    toast = useToast();
  if (!attempt)
    return (
      <div className="container">
        <Empty>진행 중인 퀴즈가 없습니다.</Empty>
        <Link className="button" to="/quiz">
          퀴즈 시작
        </Link>
      </div>
    );
  if (attempt.finished)
    return (
      <div className="container">
        <Link className="button" to="/quiz/result">
          완료한 결과 보기
        </Link>
      </div>
    );
  const q = attempt.questions[attempt.index],
    feedback = attempt.answers[q.id];
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const answer = await rpc("check_answer", {
        p_attempt_id: attempt.attempt_id,
        p_question_id: q.id,
        p_choice: choice,
        p_claim_token: attempt.claim_token,
      });
      const updated = {
        ...attempt,
        answers: { ...attempt.answers, [q.id]: answer },
      };
      saveAttempt(updated);
      setAttempt(updated);
      toast("답변이 기록되었습니다.");
    } catch (e) {
      setError(e);
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  }
  async function finish() {
    setBusy(true);
    setError(null);
    try {
      await rpc("finish_quiz_attempt", {
        p_attempt_id: attempt.attempt_id,
        p_claim_token: attempt.claim_token,
      });
      saveAttempt({ ...attempt, finished: true });
      navigate("/quiz/result");
      toast("퀴즈 결과가 저장되었습니다.");
    } catch (e) {
      setError(e);
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  }
  function next() {
    if (attempt.index === attempt.questions.length - 1) {
      finish();
      return;
    }
    const updated = { ...attempt, index: attempt.index + 1 };
    saveAttempt(updated);
    setAttempt(updated);
    setChoice("");
    setError(null);
    window.scrollTo(0, 0);
  }
  return (
    <div className="container quiz-play">
      <div className="quiz-progress-top">
        <Link to="/quiz">퀴즈</Link>
        <span>
          {attempt.index + 1} / {attempt.questions.length}
        </span>
      </div>
      <progress
        value={attempt.index + 1}
        max={attempt.questions.length}
        aria-label="퀴즈 진행률"
      />
      <PageHeading
        eyebrow={`QUESTION ${String(attempt.index + 1).padStart(2, "0")}`}
        title="이 정보를 어떻게 판단하나요?"
      >
        모든 사례와 기관은 학습을 위해 만든 가상의 내용입니다.
      </PageHeading>
      <article className="message-card">
        <div className="message-header">
          <span className="message-avatar">
            <Icon name={q.channel === "email" ? "mail" : "file"} />
          </span>
          <div>
            <strong>{q.sender}</strong>
            <small>
              {q.channel.toUpperCase()} · {q.category}
            </small>
          </div>
        </div>
        <h2>{q.title}</h2>
        <p className="prewrap">{defangText(q.body)}</p>
      </article>
      <form onSubmit={submit}>
        <fieldset className="choices" disabled={busy || Boolean(feedback)}>
          <legend>한 가지를 선택해 주세요.</legend>
          {choicesFor(q).map((c, i) => (
            <label
              key={c.value}
              className={
                ((feedback?.choice || choice) === c.value ? "selected " : "") +
                (feedback?.correct_choice === c.value ? "correct" : "")
              }
            >
              <input
                type="radio"
                name="answer"
                value={c.value}
                checked={(feedback?.choice || choice) === c.value}
                onChange={() => setChoice(c.value)}
              />
              <span className="choice-number">{i + 1}</span>
              {c.label}
            </label>
          ))}
        </fieldset>
        {!feedback && (
          <button className="button full" disabled={!choice || busy}>
            {busy ? "답변 기록 중…" : "답변 제출하기"}
          </button>
        )}
      </form>
      {error && <ErrorBox error={error} />}{" "}
      {feedback && (
        <section
          className={"feedback " + (feedback.is_correct ? "correct" : "")}
          aria-live="polite"
        >
          <h2>
            {feedback.is_correct
              ? "✓ 잘 확인했어요!"
              : feedback.choice === "unknown"
                ? "잠깐 멈춘 선택, 좋아요"
                : "함께 확인해 볼까요?"}
          </h2>
          {feedback.choice === "unknown" && (
            <p>
              모르는 상황에서 바로 클릭하지 않고 멈추는 것은 좋은 보안
              습관입니다. 점수에서는 정답으로 계산하지 않으며 별도로 기록합니다.
            </p>
          )}
          {feedback.choice === "danger" &&
            feedback.correct_choice === "safe" && (
              <p>
                의심한 건 좋은 습관이에요. 다만 이 메시지는 이런 이유로 안전한
                편이에요: {feedback.safe_reason}
              </p>
            )}
          <p>{feedback.explanation}</p>
          <div className="chip-row">
            {feedback.signals.map((code) => (
              <span className="badge neutral" key={code}>
                <Icon name={SIGNALS[code]?.icon} size={17} />{" "}
                {SIGNALS[code]?.name}
              </span>
            ))}
          </div>
          <p className="tip">{feedback.tip}</p>
          <button className="button full" disabled={busy} onClick={next}>
            {busy
              ? "저장 중…"
              : attempt.index === attempt.questions.length - 1
                ? "결과 확인하기"
                : "다음 문제"}
          </button>
        </section>
      )}
      <button
        className="text-button quit-button"
        disabled={busy}
        onClick={() => {
          if (
            window.confirm(
              "지금 완료할까요? 답하지 않은 문제는 오답으로 처리됩니다.",
            )
          )
            finish();
        }}
      >
        여기까지 풀고 완료하기
      </button>
    </div>
  );
}
export function AttemptResult() {
  const params = useParams();
  const current = readAttempt();
  const id = params.id || current?.attempt_id;
  const token = current?.attempt_id === id ? current.claim_token : null;
  const result = useAsync(
    () =>
      id
        ? rpc("get_attempt_result", { p_attempt_id: id, p_claim_token: token })
        : Promise.resolve(null),
    [id],
  );
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function claim() {
    setBusy(true);
    try {
      await rpc("claim_quiz_attempt", {
        p_attempt_id: id,
        p_claim_token: token,
      });
      if (current) saveAttempt({ ...current, claim_token: null });
      toast("내 계정에 학습 기록을 연결했습니다.");
      result.reload();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  }
  if (result.loading) return <Loading />;
  if (result.error)
    return (
      <div className="container">
        <ErrorBox error={result.error} retry={result.reload} />
      </div>
    );
  if (!result.data)
    return (
      <div className="container">
        <Empty>확인할 퀴즈 기록이 없습니다.</Empty>
        <Link to="/quiz" className="button">
          퀴즈 시작
        </Link>
      </div>
    );
  const a = result.data;
  const signals = {};
  a.answers.forEach((answer) =>
    answer.signals.forEach((code) => {
      signals[code] ||= { total: 0, correct: 0 };
      signals[code].total++;
      if (answer.is_correct) signals[code].correct++;
    }),
  );
  return (
    <div className="container narrow">
      <PageHeading eyebrow="YOUR QUIZ RESULT" title="이번 퀴즈 결과">
        {dateText(a.completed_at)} 학습 기록 · 점수는 이번 가상 문제에 대한
        결과입니다.
      </PageHeading>
      <section className="result-hero panel">
        <div
          className="result-stars"
          aria-label={`별 ${Math.max(1, Math.ceil(a.score / 20))}개`}
        >
          {"★".repeat(Math.max(1, Math.ceil(a.score / 20)))}
          <span>{"☆".repeat(5 - Math.max(1, Math.ceil(a.score / 20)))}</span>
        </div>
        <div className="result-score">
          {a.score}
          <span>점</span>
        </div>
        <h2>{gradeLabel(a.grade)}</h2>
        <p>
          {a.question_count}문제 중 {a.correct_count}문제 정답 · 잘 모르겠어요{" "}
          {a.answers.filter((x) => x.choice === "unknown").length}개
        </p>
        <Link className="button" to="/quiz">
          다시 풀기
        </Link>
      </section>
      {!a.user_id && (
        <section className="panel">
          <h2>이 기록을 나의 보안에 모아두세요.</h2>
          <p>완료 후 24시간 이내에 계정에 연결할 수 있습니다.</p>
          {user ? (
            <button className="button" onClick={claim} disabled={busy}>
              {busy ? "연결 중…" : "이 결과를 내 계정에 연결"}
            </button>
          ) : (
            <Link className="button" to="/login?redirect=/quiz/result">
              로그인하고 기록 연결하기
            </Link>
          )}
        </section>
      )}
      <section className="panel">
        <h2>이번에 확인한 위험 신호</h2>
        <p className="muted">
          한 회차의 참고 결과입니다. 장기적인 강점·약점은 충분한 기록이 쌓인 뒤
          확인하세요.
        </p>
        {Object.entries(signals).map(([code, s]) => (
          <div className="signal-bar" key={code}>
            <span>
              <Icon name={SIGNALS[code]?.icon} size={17} />{" "}
              {SIGNALS[code]?.name}
            </span>
            <progress max={s.total} value={s.correct} />
            <strong>
              {s.correct}/{s.total}
            </strong>
            <small>
              {s.correct === s.total ? "이번 회차 강점" : "더 연습할 신호"}
            </small>
          </div>
        ))}
      </section>
      <h2>문제별로 다시 살펴보기</h2>
      <div className="review-list">
        {a.answers.map((answer, i) => (
          <details
            className="panel"
            key={answer.question.id}
            open={!answer.is_correct}
          >
            <summary>
              <span>
                {i + 1}. {answer.question.title}
              </span>
              <span
                className={"badge " + (answer.is_correct ? "safe" : "neutral")}
              >
                {answer.is_correct
                  ? "✓ 정답"
                  : answer.choice === "unknown"
                    ? "? 잘 모르겠어요"
                    : "확인해 보기"}
              </span>
            </summary>
            <p className="prewrap">{defangText(answer.question.body)}</p>
            <p>
              내 답:{" "}
              {choicesFor(answer.question).find(
                (c) => c.value === answer.choice,
              )?.label || "미응답"}{" "}
              · 정답:{" "}
              {answer.correct_choice === "safe"
                ? "안전한 편"
                : "추가 확인 필요"}
            </p>
            <p>{answer.explanation}</p>
            {answer.correct_choice === "safe" && answer.choice === "danger" && (
              <Notice>
                의심한 건 좋은 습관이에요. 다만 이 메시지는 이런 이유로 안전한
                편이에요: {answer.safe_reason}
              </Notice>
            )}
            {!answer.is_correct && answer.signals.length > 0 && (
              <div className="learning-card">
                <h3>이 문제에서 놓친 위험 신호</h3>
                {answer.signals.map((code) => (
                  <div key={code}>
                    <strong>
                      <Icon name={SIGNALS[code]?.icon} size={17} />{" "}
                      {SIGNALS[code]?.name}
                    </strong>
                    <p>{SIGNALS[code]?.description}</p>
                    <p>{SIGNALS[code]?.tip}</p>
                  </div>
                ))}
                <p className="prewrap">
                  확인할 표현: {defangText(answer.question.body)}
                </p>
              </div>
            )}
            <p className="tip">{answer.tip}</p>
          </details>
        ))}
      </div>
      <div className="button-row">
        <Link className="button" to="/quiz">
          다시 풀기
        </Link>
        <Link className="button secondary" to="/my">
          나의 보안 통계
        </Link>
      </div>
    </div>
  );
}
