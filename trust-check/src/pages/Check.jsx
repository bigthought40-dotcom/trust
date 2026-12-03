import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { analyze, highlightParts } from "../lib/analyzer";
import { EXAMPLES } from "../lib/rules";
import { defangText } from "../lib/defang";
import { Notice, PageHeading, useToast } from "../components/UI";
import Icon from "../components/Icon";
export default function Check() {
  const [text, setText] = useState(""),
    [result, setResult] = useState(null),
    [busy, setBusy] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate(),
    toast = useToast();
  function submit(e) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    requestAnimationFrame(() => {
      setResult(analyze(text));
      setBusy(false);
      toast("위험 신호 분석이 완료되었습니다.");
    });
  }
  function share() {
    if (user) navigate("/board/new", { state: { prefill: text } });
    else {
      toast("로그인한 뒤 개인정보를 지우고 직접 제보해 주세요.");
      navigate("/login?redirect=/check");
    }
  }
  return (
    <div className="container narrow">
      <PageHeading eyebrow="INFORMATION CHECK" title="정보 신뢰도 체크">
        문자부터 SNS 게시글까지, 추가 확인이 필요한 위험 신호를 찾아보세요.
      </PageHeading>
      <div className="workspace-grid">
        <section className="panel">
          <div className="section-top">
            <h2>
              <Icon name="search" /> 정보 입력
            </h2>
            <span className="badge neutral">브라우저 내 분석</span>
          </div>
          <Notice>
            개인정보, 전화번호, 주소, 계좌번호 등을 입력하지 마세요.
          </Notice>
          <form onSubmit={submit}>
            <label className="input-label" htmlFor="check-text">
              확인하고 싶은 내용을 붙여넣어 주세요.
            </label>
            <textarea
              id="check-text"
              rows="9"
              maxLength={5000}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setResult(null);
              }}
              placeholder="의심되는 문자, SNS 글, 뉴스 또는 공지를 입력하세요."
              required
            />
            <div className="input-bottom">
              <span>
                <Icon name="lock" size={14} /> 입력 내용은 서버로 전송하거나
                저장하지 않습니다.
              </span>
              <output>{text.length.toLocaleString()} / 5000</output>
            </div>
            <div className="button-row">
              <button className="button" disabled={busy || !text.trim()}>
                <Icon name="search" size={19} />
                {busy ? "분석 중…" : "분석하기"}
              </button>
              <button
                className="button secondary"
                type="button"
                onClick={() => {
                  setText("");
                  setResult(null);
                }}
              >
                지우기
              </button>
            </div>
          </form>
          <div className="examples">
            <span>어떤 내용을 넣어야 할지 모르겠다면?</span>
            <div className="chip-row">
              {EXAMPLES.map((example) => (
                <button
                  key={example.label}
                  className="chip"
                  onClick={() => {
                    setText(example.text);
                    setResult(null);
                  }}
                >
                  {example.label}
                </button>
              ))}
            </div>
            <small>모든 예시는 학습을 위해 만든 가상의 내용입니다.</small>
          </div>
        </section>
      </div>
      {result ? (
        <section className="results" aria-live="polite">
          <div className={"risk-summary " + result.level.className}>
            <div>
              <span className="eyebrow">위험 신호 분석 결과</span>
              <h2>
                <Icon name={result.level.icon} size={25} /> {result.level.label}
              </h2>
              <p>
                확인이 필요한 위험 신호{" "}
                <strong>{result.findings.length}개</strong>가 발견되었습니다.
              </p>
            </div>
            <div className="score">
              <strong>{result.score}</strong>
              <span>/ 100</span>
            </div>
          </div>
          <Notice>
            이 점수는 사실 여부를 판정하는 점수가 아니라, 추가 확인이 필요한
            위험 신호를 기준으로 계산됩니다.
          </Notice>
          <div className="panel">
            <h2>원문에서 발견한 표현</h2>
            <p className="original-text">
              {highlightParts(text, result.findings).map((p, i) =>
                p.mark ? (
                  <mark key={i}>{defangText(p.text)}</mark>
                ) : (
                  <span key={i}>{defangText(p.text)}</span>
                ),
              )}
            </p>
            <small>
              주소는 클릭할 수 없도록 바꾸어 표시합니다. 일부 신호는 표현의
              유무에 따라 계산됩니다.
            </small>
          </div>
          <div className="result-columns">
            <section className="panel">
              <h2>추가로 살펴볼 신호</h2>
              {result.findings.length ? (
                result.findings.map((f) => (
                  <article className="finding" key={f.id}>
                    <span>
                      <Icon name={f.icon} size={23} />
                    </span>
                    <div>
                      <h3>{f.name} 관련 신호가 발견되었습니다.</h3>
                      <p>{f.description}</p>
                      <p className="tip">{f.tip}</p>
                    </div>
                  </article>
                ))
              ) : (
                <p>
                  현재 규칙에서 뚜렷한 신호를 찾지 못했습니다. 안전을 보증하는
                  결과는 아닙니다.
                </p>
              )}
            </section>
            <section className="panel">
              <h2>긍정적으로 볼 수 있는 요소</h2>
              {result.positives.length ? (
                <ul className="check-list">
                  {result.positives.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              ) : (
                <p>출처와 근거를 더 확인해 보세요.</p>
              )}
              <Notice>
                공식처럼 보여도 사칭일 수 있습니다. 표현과 형식만으로 신뢰하지
                마세요.
              </Notice>
              <h2 className="space-top">직접 확인할 항목</h2>
              <ol className="steps-list">
                {result.checklist.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ol>
            </section>
          </div>
          {result.urls.length > 0 && (
            <section className="panel">
              <h2>발견한 주소</h2>
              {result.urls.map((u, i) => (
                <div className="url-row" key={i}>
                  <code>{u.display}</code>
                  <ul>
                    {u.reasons.length ? (
                      u.reasons.map((reason) => <li key={reason}>{reason}</li>)
                    ) : (
                      <li>
                        추가 특징을 찾지 못했지만 공식 주소인지 별도로
                        확인하세요.
                      </li>
                    )}
                  </ul>
                </div>
              ))}
            </section>
          )}
          <div className="result-cta">
            <p>
              다른 사람도 확인할 수 있도록 사례를 나눠보세요.
              <br />
              <small>
                자동 등록되지 않습니다. 개인정보를 지우고 직접 제출해 주세요.
              </small>
            </p>
            <button className="button secondary" onClick={share}>
              <Icon name="flag" size={18} /> 이 사례 제보하기
            </button>
          </div>
        </section>
      ) : (
        <div className="check-help">
          <Icon name="shield" size={32} />
          <h3>분석 결과를 확인하는 방법</h3>
          <p>
            14가지 위험 신호를 규칙에 따라 살펴봅니다.
            <br />
            정보의 사실 여부는 공식 경로에서 직접 확인해 주세요.
          </p>
          <Link to="/quiz">퀴즈로 위험 신호 익히기</Link>
        </div>
      )}
    </div>
  );
}
