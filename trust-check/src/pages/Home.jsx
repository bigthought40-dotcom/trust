import { Link } from "react-router-dom";
import Icon from "../components/Icon";
import { Empty, ErrorBox, Loading, useAsync, dateText } from "../components/UI";
import { useAuth } from "../context/AuthContext";
import { query, rpc, configured } from "../lib/supabaseClient";
import { CATEGORIES } from "../lib/community";
function TrustIllustration() {
  return (
    <div
      className="trust-illustration"
      aria-label="정보를 차분히 확인하는 방패와 문서 일러스트"
      role="img"
    >
      <div className="orbit orbit-one" />
      <div className="orbit orbit-two" />
      <span className="orbit-dot dot-one" />
      <span className="orbit-dot dot-two" />
      <div className="floating-label label-secure">
        <span className="mini-icon">
          <Icon name="lock" size={16} />
        </span>
        안전한 정보 습관
      </div>
      <div className="document document-back">
        <span />
        <span />
        <span />
      </div>
      <div className="document document-front">
        <div className="document-top">
          <span className="document-symbol">
            <Icon name="file" size={20} />
          </span>
          <span className="tiny-lines">
            <i />
            <i />
          </span>
          <Icon name="search" size={22} />
        </div>
        <div className="doc-line long" />
        <div className="doc-line medium" />
        <div className="doc-highlight">
          <span />
          <span />
        </div>
        <div className="doc-line long" />
        <div className="doc-line short" />
        <div className="doc-bottom">
          <span />
          <span />
        </div>
      </div>
      <div className="hero-shield">
        <svg viewBox="0 0 170 195" fill="none">
          <defs>
            <linearGradient
              id="shield-gradient"
              x1="20"
              y1="20"
              x2="150"
              y2="180"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#4c84ff" />
              <stop offset="1" stopColor="#184abb" />
            </linearGradient>
          </defs>
          <path
            d="M85 6 160 33v58c0 49-75 96-75 96S10 140 10 91V33L85 6Z"
            fill="url(#shield-gradient)"
            stroke="#82aaff"
            strokeWidth="4"
          />
          <path
            d="M85 25 144 46v44c0 34-59 76-59 76S26 124 26 90V46l59-21Z"
            stroke="white"
            strokeOpacity=".23"
            strokeWidth="2"
          />
          <path
            d="m54 93 22 22 43-47"
            stroke="white"
            strokeWidth="12"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="floating-label label-check">
        <span className="small-check">✓</span>믿기 전에, 한 번 더
      </div>
      <span className="illustration-plus plus-one">+</span>
      <span className="illustration-plus plus-two">+</span>
    </div>
  );
}
export default function Home() {
  const { user, profile } = useAuth();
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
    <>
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="hero-kicker">
              <span /> 더 안전한 디지털 일상을 위해
            </span>
            <h1>
              인터넷의 모든 정보를
              <br />
              <span>믿어도 될까요?</span>
            </h1>
            <p>
              멈추고, 확인하고, 함께 배우세요.
              <br />
              TRUST CHECK에서 위험 신호를 직접 확인해보세요.
            </p>
            <div className="hero-actions">
              <Link className="button" to="/check">
                <Icon name="search" size={19} />
                정보 체크 시작하기
              </Link>
              <Link className="hero-secondary" to="/quiz">
                나의 보안 판단력 알아보기
              </Link>
            </div>
            <div className="hero-reassurance">
              <Icon name="shield" size={17} /> 사실을 단정하지 않고, 확인하는
              힘을 기릅니다.
            </div>
          </div>
          <TrustIllustration />
        </div>
      </section>
      <div className="home-content">
        <section className="start-section">
          <div className="section-top">
            <div>
              <span className="eyebrow">CHECK & LEARN</span>
              <h2>의심에서 시작하는 안전한 습관</h2>
              <p className="section-description">
                정보를 확인하고, 일상 속 위험 신호를 알아보는 연습을 해보세요.
              </p>
            </div>
            <span className="section-side-note">
              <Icon name="spark" size={16} /> 누구나 무료로 시작할 수 있어요
            </span>
          </div>
          <div className="feature-grid">
            <Link className="feature-card check-card" to="/check">
              <span className="feature-icon">
                <Icon name="search" size={30} />
              </span>
              <div className="feature-card-content">
                <span className="card-eyebrow">믿기 전, 먼저 확인해요</span>
                <h3>정보 신뢰도 체크</h3>
                <p>
                  문자·SNS·뉴스·공지에
                  <br className="desktop-break" /> 위험 신호가 있는지
                  확인해보세요.
                </p>
                <span className="feature-link">
                  정보 체크하기 <span className="round-plus">+</span>
                </span>
              </div>
              <div className="mini-message" aria-hidden="true">
                <span />
                <span />
                <i>
                  <Icon name="search" size={23} />
                </i>
              </div>
            </Link>
            <Link className="feature-card quiz-card" to="/quiz">
              <span className="feature-icon">
                <Icon name="book" size={30} />
              </span>
              <div className="feature-card-content">
                <span className="card-eyebrow">일상처럼, 실전처럼</span>
                <h3>피싱·허위정보 테스트</h3>
                <p>
                  실제 상황처럼 문제를 풀고
                  <br className="desktop-break" /> 나의 보안 판단력을
                  확인해보세요.
                </p>
                <span className="feature-link">
                  퀴즈 도전하기 <span className="round-plus">+</span>
                </span>
              </div>
              <div className="mini-quiz" aria-hidden="true">
                <span>?</span>
                <i>✓</i>
              </div>
            </Link>
          </div>
        </section>
        <section className="principles">
          <div className="principles-heading">
            <span className="eyebrow">REMEMBER</span>
            <h2>
              이 세 가지만
              <br className="desktop-break" /> 기억하세요.
            </h2>
          </div>
          <div className="principle">
            <span className="principle-icon">
              <Icon name="pause" />
            </span>
            <div>
              <h3>멈추기</h3>
              <p>
                급하게 클릭하거나
                <br />
                답장하지 않기
              </p>
            </div>
          </div>
          <div className="principle">
            <span className="principle-icon">
              <Icon name="globe" />
            </span>
            <div>
              <h3>공식 경로로 직접 확인</h3>
              <p>
                문자 속 링크 대신
                <br />
                공식 사이트나 앱 이용하기
              </p>
            </div>
          </div>
          <div className="principle">
            <span className="principle-icon">
              <Icon name="flag" />
            </span>
            <div>
              <h3>신고하기</h3>
              <p>
                의심스러운 사례는
                <br />
                신고하거나 공유하기
              </p>
            </div>
          </div>
        </section>
        <section className="community-section">
          <div className="section-top">
            <div>
              <span className="eyebrow">TOGETHER, SAFER</span>
              <h2>함께 확인하는 최근 사례</h2>
              <p className="section-description">
                누군가의 공유가, 다른 누군가의 안전이 됩니다.
              </p>
            </div>
            <Link className="subtle-link" to="/board">
              커뮤니티 전체 보기 <span>+</span>
            </Link>
          </div>
          {posts.loading ? (
            <Loading />
          ) : posts.error ? (
            <ErrorBox error={posts.error} retry={posts.reload} />
          ) : posts.data?.length ? (
            <div className="post-grid">
              {posts.data.map((p) => (
                <Link className="post-card" key={p.id} to={"/board/" + p.id}>
                  <span className={"badge " + p.category}>
                    {CATEGORIES[p.category]}
                  </span>
                  <h3>{p.title}</h3>
                  <div className="post-meta">
                    <span>{dateText(p.created_at)}</span>
                    <span>댓글 {p.comment_count}</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="community-empty">
              <div className="empty-icon">
                <Icon name="users" size={28} />
              </div>
              <div>
                <h3>
                  {configured
                    ? "첫 번째 사례를 나눠주세요"
                    : "함께 만드는 더 안전한 인터넷"}
                </h3>
                <p>
                  {configured
                    ? "아직 공개된 사례가 없습니다. 개인정보를 가린 뒤 경험을 나눠보세요."
                    : "Supabase를 연결하면 커뮤니티의 공개 사례가 여기에 표시됩니다."}
                </p>
              </div>
              <Link className="button secondary" to="/board">
                커뮤니티 둘러보기
              </Link>
            </div>
          )}
        </section>
        {user ? (
          <section className="member-banner">
            <div>
              <span className="eyebrow">MY SECURITY</span>
              <h2>
                {profile?.nickname || "회원"}님의 안전한 습관이 쌓이고 있어요.
              </h2>
              {stats.loading ? (
                <Loading />
              ) : stats.error ? (
                <ErrorBox error={stats.error} />
              ) : (
                <p>
                  {stats.data?.count
                    ? `최근 점수 ${stats.data.recent[0]?.score}점 · 총 ${stats.data.count}회 학습`
                    : "첫 퀴즈를 풀고 나의 학습 기록을 시작해 보세요."}
                </p>
              )}
              {stats.data?.recent?.slice(0, 3).map((a) => (
                <Link
                  className="activity-link"
                  to={"/my/attempts/" + a.id}
                  key={a.id}
                >
                  {dateText(a.created_at)} 퀴즈 · {a.score}점
                </Link>
              ))}
            </div>
            <Link className="button" to="/my">
              나의 보안 확인
            </Link>
          </section>
        ) : (
          <section className="member-banner">
            <span className="banner-icon">
              <Icon name="chart" size={32} />
            </span>
            <div>
              <h2>나의 보안 감각, 얼마나 자랐을까요?</h2>
              <p>로그인하고 퀴즈 기록과 나만의 보안 통계를 확인해보세요.</p>
            </div>
            <Link className="button" to="/login">
              나의 보안 기록 시작하기
            </Link>
          </section>
        )}
        <div className="home-disclaimer">
          <Icon name="info" size={17} />
          <span>
            TRUST CHECK는 규칙 기반 위험 신호 분석 도구입니다. 결과는 추가
            확인을 돕기 위한 참고 정보입니다.
          </span>
        </div>
      </div>
    </>
  );
}
