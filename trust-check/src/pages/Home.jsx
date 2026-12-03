import { Link } from "react-router-dom";
import Icon from "../components/Icon";
import { ErrorBox, Loading, useAsync, dateText } from "../components/UI";
import { useAuth } from "../context/AuthContext";
import { query, rpc, configured } from "../lib/supabaseClient";
import { CATEGORIES } from "../lib/community";

// 창 모양은 장식이다. 닫기 아이콘을 가짜 버튼으로 만들지 않는다.
function WindowBar({ title, yellow = false }) {
  return (
    <div className={`window-bar${yellow ? " yellow" : ""}`}>
      <span className="window-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span>{title}</span>
      <span className="window-cross" aria-hidden="true">
        ×
      </span>
    </div>
  );
}

function NoteCharacter() {
  return (
    <svg
      className="note-character"
      viewBox="0 0 160 142"
      fill="none"
      role="img"
      aria-label="돋보기로 정보를 살펴보는 메모지 캐릭터"
    >
      <g stroke="#493D32" strokeWidth="4" strokeLinejoin="miter">
        <path
          d="M29 20H98V32H111V111H99V123H29V111H17V32H29V20Z"
          fill="#FFF6E2"
        />
        <path d="M40 35H87M40 47H74" stroke="#A8B89A" />
        <path d="M41 66V73M77 66V73M48 85V91H69V85" />
        <path d="M35 123V133H47M82 123V133H94" />
        <path
          d="M110 60H130V67H138V88H130V96H110V88H102V67H110V60Z"
          fill="#A8B89A"
        />
        <path d="M114 70H126V84H114V70Z" fill="#FFF6E2" strokeWidth="2" />
        <path d="M133 92 148 108 143 114 128 98" fill="#493D32" />
        <path d="M15 85H6V76M109 109H121V101" />
      </g>
      <path d="M31 78H41V82H31ZM78 78H88V82H78Z" fill="#A8B89A" />
      <path
        d="M143 27V41M136 34H150M9 9V19M4 14H14"
        stroke="#A8B89A"
        strokeWidth="3"
      />
    </svg>
  );
}

function CheckNote() {
  return (
    <aside className="check-note" aria-label="정보를 확인하는 세 가지 습관">
      <WindowBar title="확인노트.txt — 메모장" />
      <div className="check-note-body">
        <span className="note-caption">인터넷을 읽는 나만의 기준</span>
        <h2>
          급할수록,
          <br />
          <span>천천히 확인하기.</span>
        </h2>
        <ul className="note-checks">
          <li>
            <span aria-hidden="true">□</span> 이름만 보고 믿지 않기
          </li>
          <li>
            <span aria-hidden="true">□</span> 출처와 날짜 살펴보기
          </li>
          <li>
            <span aria-hidden="true">□</span> 공식 경로에서 직접 확인하기
          </li>
        </ul>
        <div className="note-bottom">
          <span className="paper-label">출처 · 날짜 · 공식 경로</span>
          <NoteCharacter />
        </div>
      </div>
      <span className="note-tape" aria-hidden="true" />
    </aside>
  );
}

export default function Home() {
  const { user, profile } = useAuth();
  // 기존 공개 사례 조회와 본인 통계를 그대로 사용한다. 디자인용 가짜 기록은 넣지 않는다.
  const posts = useAsync(
    () =>
      configured
        ? query((s) =>
            s
              .from("posts")
              .select("id,title,category,created_at,comment_count")
              .eq("status", "visible")
              .order("created_at", { ascending: false })
              .limit(3),
          )
        : Promise.resolve([]),
    [],
  );
  const stats = useAsync(
    () => (user ? rpc("get_my_stats") : Promise.resolve(null)),
    [user?.id],
  );

  return (
    <div className="retro-home">
      <section className="retro-hero">
        <div className="hero-checker" aria-hidden="true" />
        <div className="retro-hero-inner">
          <div className="retro-hero-copy">
            <span className="paper-label hero-label">나의 정보 확인 노트</span>
            <h1>
              인터넷의 모든 정보를
              <br />
              <span>믿어도 될까요?</span>
            </h1>
            <p className="hero-description">
              익숙한 이름, 급한 요청, 그럴듯한 이야기.
              <br />
              TRUST CHECK에서 위험 신호를 직접 확인해보세요.
            </p>
            <Link className="button hero-start" to="/check">
              <Icon name="search" size={20} />
              정보 체크 시작하기
            </Link>
            <p className="hero-small-note">
              <Icon name="shield" size={17} /> 사실을 단정하지 않고, 확인할
              부분을 함께 살펴요.
            </p>
          </div>
          <CheckNote />
        </div>
        <div className="hero-bottom-line">
          <span>작은 확인이 만드는 안전한 디지털 일상</span>
          <span aria-hidden="true">TRUST CHECK · CHECK BEFORE YOU TRUST</span>
        </div>
      </section>

      <div className="home-content">
        <section className="retro-start" aria-labelledby="start-title">
          <div className="section-top">
            <div>
              <span className="eyebrow">확인하고, 연습하고</span>
              <h2 id="start-title">오늘은 무엇을 확인할까요?</h2>
            </div>
            <p className="section-side-note">누구나 가볍게 시작할 수 있어요.</p>
          </div>
          <div className="retro-tool-grid">
            <article className="retro-check-tool">
              <WindowBar title="정보 확인 작업실" />
              <div className="tool-body">
                <div className="tool-icon">
                  <Icon name="search" size={30} />
                </div>
                <div>
                  <span className="tool-caption">궁금한 내용을 가져오세요</span>
                  <h3>정보 신뢰도 체크</h3>
                  <p>문자·SNS·뉴스·공지에 위험 신호가 있는지 확인해보세요.</p>
                  <div
                    className="source-labels"
                    aria-label="분석할 수 있는 정보 유형"
                  >
                    <span>문자</span>
                    <span>SNS</span>
                    <span>뉴스</span>
                    <span>공지</span>
                  </div>
                  <Link className="button" to="/check">
                    정보 체크하기
                  </Link>
                  <small className="tool-privacy">
                    <Icon name="lock" size={14} />
                    입력 내용은 브라우저 안에서만 분석해요.
                  </small>
                </div>
              </div>
            </article>
            <article className="retro-quiz-tool">
              <WindowBar title="보안 습관 연습장" yellow />
              <div className="quiz-tool-body">
                <div className="quiz-tool-heading">
                  <span className="tool-caption">실제 상황처럼, 차근차근</span>
                  <Icon name="book" size={30} />
                </div>
                <h3>피싱·허위정보 테스트</h3>
                <p>
                  실제 상황처럼 문제를 풀고 나의 보안 판단력을 확인해보세요.
                </p>
                <div className="quiz-tool-footer">
                  <span>
                    10문제 / 15문제
                    <br />
                    <small>비회원도 참여할 수 있어요.</small>
                  </span>
                  <Link className="button secondary" to="/quiz">
                    퀴즈 풀기
                  </Link>
                </div>
              </div>
            </article>
          </div>
        </section>

        <section className="habit-strip" aria-labelledby="habit-title">
          <div className="habit-heading">
            <span className="eyebrow">확인 습관</span>
            <h2 id="habit-title">
              이 세 가지를
              <br />
              기억하세요.
            </h2>
          </div>
          <ol className="habit-list">
            <li>
              <Icon name="pause" size={24} />
              <div>
                <h3>멈추기</h3>
                <p>급하게 클릭하거나 답장하지 않기</p>
              </div>
            </li>
            <li>
              <Icon name="globe" size={24} />
              <div>
                <h3>공식 경로로 직접 확인</h3>
                <p>문자 속 링크 대신 공식 사이트나 앱 이용하기</p>
              </div>
            </li>
            <li>
              <Icon name="flag" size={24} />
              <div>
                <h3>신고하기</h3>
                <p>의심스러운 사례는 신고하거나 공유하기</p>
              </div>
            </li>
          </ol>
        </section>

        <section className="retro-community" aria-labelledby="community-title">
          <div className="section-top">
            <div>
              <span className="eyebrow">함께 쓰는 확인 노트</span>
              <h2 id="community-title">최근 공유된 사례</h2>
              <p className="section-description">
                피싱·스미싱 등 확인이 필요한 사례를 함께 살펴보세요.
              </p>
            </div>
            <Link className="subtle-link" to="/board">
              커뮤니티 전체 보기 <span aria-hidden="true">+</span>
            </Link>
          </div>
          <div className="case-notebook">
            <WindowBar title="우리의 사례 모음" />
            {posts.loading ? (
              <Loading />
            ) : posts.error ? (
              <ErrorBox error={posts.error} retry={posts.reload} />
            ) : posts.data?.length ? (
              <div className="case-rows">
                {posts.data.map((p) => (
                  <Link className="case-row" key={p.id} to={"/board/" + p.id}>
                    <span className={"badge " + p.category}>
                      {CATEGORIES[p.category]}
                    </span>
                    <h3>{p.title}</h3>
                    <span className="case-date">{dateText(p.created_at)}</span>
                    <span className="case-comments">
                      댓글 {p.comment_count}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="case-empty">
                <Icon name="file" size={33} />
                <div>
                  <h3>
                    {configured
                      ? "아직 공유된 사례가 없어요."
                      : "최근 공유된 사례가 표시됩니다."}
                  </h3>
                  <p>
                    {configured
                      ? "개인정보를 가린 뒤, 확인이 필요했던 경험을 나눠주세요."
                      : "Supabase 연결 후 공개된 실제 사례가 이곳에 표시됩니다."}
                  </p>
                </div>
                <Link className="button secondary" to="/board">
                  커뮤니티 둘러보기
                </Link>
              </div>
            )}
          </div>
        </section>

        <section className="learning-record" aria-labelledby="record-title">
          <div className="record-label">
            <Icon name="chart" size={26} />
            <span>나의 학습 기록</span>
          </div>
          <div className="record-content">
            <h2 id="record-title">
              {user
                ? `${profile?.nickname || "회원"}님의 퀴즈 기록`
                : "점수와 놓친 신호를 확인하세요."}
            </h2>
            {user ? (
              stats.loading ? (
                <Loading />
              ) : stats.error ? (
                <ErrorBox error={stats.error} retry={stats.reload} />
              ) : (
                <>
                  <p>
                    {stats.data?.count
                      ? `최근 점수 ${stats.data.recent[0]?.score}점 · 총 ${stats.data.count}회 학습`
                      : "아직 완료한 퀴즈가 없습니다. 퀴즈를 풀면 기록을 확인할 수 있어요."}
                  </p>
                  <div className="record-links">
                    {stats.data?.recent?.slice(0, 3).map((a) => (
                      <Link key={a.id} to={"/my/attempts/" + a.id}>
                        {dateText(a.created_at)} · {a.score}점
                      </Link>
                    ))}
                  </div>
                </>
              )
            ) : (
              <p>로그인하고 퀴즈 기록과 나만의 보안 통계를 모아보세요.</p>
            )}
          </div>
          <Link className="button" to={user ? "/my" : "/login"}>
            {user ? "나의 보안 확인" : "로그인하고 기록하기"}
          </Link>
        </section>
        <p className="home-disclaimer">
          <Icon name="info" size={17} />
          <span>
            규칙 기반 위험 신호 분석은 추가 확인을 돕는 참고 정보입니다. 정보의
            사실 여부를 판정하지 않습니다.
          </span>
        </p>
      </div>
    </div>
  );
}
