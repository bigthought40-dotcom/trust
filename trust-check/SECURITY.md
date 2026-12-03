# TRUST CHECK 보안 설계

이 문서는 보안 보증서가 아닙니다. ✅ 코드로 확인한 통제와 🔍 실제 프로젝트에서 검증할 사항을 구분합니다. 함수 실행 권한·RLS·트리거·컬럼 권한은 `supabase/schema.sql`을 함께 적용해야 효과가 있습니다.

## XSS

**위협 →** 게시물·댓글·입력에 스크립트나 이벤트 핸들러가 포함되어 다른 사람의 세션을 노릴 수 있습니다.

**대응 →** React 텍스트 노드만 사용하고 HTML 문자열 렌더링을 하지 않습니다. 줄바꿈은 white-space: pre-wrap, 하이라이트는 문자열 범위를 나눠 `<mark>`로 만듭니다. URL은 앵커가 아닌 defang된 텍스트입니다. CSP는 자체 script만 허용합니다.

**적용 위치 →** `src/pages/Check.jsx`, `Board.jsx`, `Quiz.jsx`, `src/lib/analyzer.js`, `defang.js`, `vercel.json`.

**남은 한계 →** React 기본 escaping은 위험한 DOM API를 새로 추가하면 무력화될 수 있습니다. 브라우저 확장·서드파티 패키지·XSS 발생 시 localStorage의 Auth 토큰 위험은 남습니다. 실제 배포에서 XSS 문장이 문자 그대로 나오는지, CSP 헤더가 있는지 직접 확인해야 합니다.

## SQL Injection·필터 인젝션

**위협 →** 검색어를 `.or()` 필터 문자열이나 동적 SQL에 합치면 사용자가 검색 조건 자체를 바꿀 수 있습니다.

**대응 →** 검색은 고정 인자의 `search_posts` RPC만 사용합니다. SECURITY INVOKER로 RLS를 적용하고 50자 제한, ILIKE `%`, `_`, `\` escape, 고정 정렬, 20개 페이지를 사용합니다. 다른 요청도 SDK의 파라미터 메서드를 사용하며 SQL에 EXECUTE 문자열 연결을 사용하지 않습니다.

**적용 위치 →** `src/pages/Board.jsx`, `src/lib/supabaseClient.js`, `schema.sql::search_posts`.

**남은 한계 →** 검색 인덱스·접근 횟수 제한은 큰 데이터셋에 맞춰 추가해야 합니다. 쉼표·괄호·와일드카드·역슬래시를 직접 검색하고 SQL 로그·실행 계획을 검토하세요.

## 권한 상승·콘텐츠 변조

**위협 →** 브라우저에서 role/status/user_id를 바꾸거나 다른 사용자의 행 ID로 API를 직접 호출할 수 있습니다.

**대응 →** 모든 테이블에 RLS를 선언합니다. 프로필은 UPDATE(nickname), 게시물은 UPDATE(title,content,category)만 허용합니다. 퀴즈 점수·선택 기록은 클라이언트 직접 쓰기가 없습니다. 관리자는 DB profiles.role과 is_admin()으로 다시 확인하고 관리자 조치는 로그를 남깁니다. handle_new_user는 metadata의 nickname과 동의만 검증하며 role은 항상 user로 넣습니다. 공개 프로필 뷰에는 역할·이메일·동의 시각이 없습니다.

**적용 위치 →** `schema.sql`의 RLS·GRANT·`handle_new_user`, `is_admin`, `moderate_content`; `AuthContext.jsx`, `Layout.jsx`.

**남은 한계 →** 화면의 관리자 버튼은 편의 기능입니다. SQL 소유자·Supabase 관리자·서비스 비밀키는 RLS보다 강하므로 접근 관리가 필요합니다. DEFİNER 함수는 search_path 고정, 스키마 명시, 필요한 역할에만 EXECUTE를 부여합니다. 트리거 전용 함수는 클라이언트 실행을 막습니다. 공개 투영 뷰는 의도적으로 RLS를 넘지만 제한한 열·고정 문구만 공개합니다. 기존 프로젝트의 광범위한 정책·GRANT를 섞으면 결과가 달라질 수 있습니다.

## 점수 조작·정답 선조회

**위협 →** 클라이언트 점수를 100으로 보내거나 정답을 본 뒤 답을 바꾸거나 익명 기록을 가로챌 수 있습니다.

**대응 →** 원본 문항과 정답 키는 직접 SELECT를 차단합니다. safe 분류도 출제 때 가립니다. start RPC가 출제 목록을 미리 기록하고 check_answer가 attempt·답변 행을 잠근 뒤 첫 선택만 저장합니다. 중복 제출은 원래 결과를 반환합니다. finish RPC만 기록된 답으로 점수를 계산합니다. 완료·만료 후 미응답에 답할 수 없습니다. 토큰은 256비트 난수이고 DB에는 SHA-256만 저장합니다. 본인 확인과 토큰 검사는 내부 authorize_attempt에서 합니다. 결과 RPC는 완료 후에만 전체 해설을 반환합니다.

**적용 위치 →** `schema.sql::get_quiz_set/start_quiz_attempt/authorize_attempt/check_answer/finish_quiz_attempt/get_attempt_result/claim_quiz_attempt`, `src/pages/Quiz.jsx`.

**남은 한계 →** 교육용 문제는 반복 학습으로 답을 기억할 수 있습니다. 이미 공개받은 해설의 캡처·공유를 막지는 않습니다. sessionStorage를 잃으면 익명 토큰을 복구할 수 없고 XSS·기기 탈취 시 토큰도 위험합니다. 익명 전체 상한은 봇별 상한이 아닙니다. SQL 및 실제 Network 응답에서 선노출·답 변경을 직접 검증해야 합니다.

## 이미지 공격

**위협 →** SVG 스크립트, 확장자 위장, EXIF 위치 정보, 대형 이미지, 악성 파일을 이미지라고 업로드할 수 있습니다.

**대응 →** 클라이언트에서 JPG/PNG/WebP 확장자+MIME+매직 바이트를 함께 확인하고 5MB 제한을 둡니다. canvas로 다시 그려 긴 변 1600px WebP로 변환하고 EXIF·원본 파일명을 제거합니다. UUID 파일명을 사용합니다. 버킷은 private, MIME image/webp, 최대 5MB이며 본인 폴더만 업로드·삭제할 수 있습니다. 이미지 참조는 글당 최대 4개, 본인 글·본인 경로·실제 객체 존재를 DB 트리거로 검사합니다.

**적용 위치 →** `src/lib/imageUtils.js`, `src/pages/Board.jsx`, `schema.sql`의 storage 정책·`validate_image_reference`, `vercel.json` nosniff.

**남은 한계 →** 버킷 MIME 제한은 업로더가 신고한 Content-Type만 검사합니다. 매직 바이트·재인코딩은 클라이언트이므로 API를 직접 호출하면 서버에서 실제 내용 검증을 하지 않습니다. 이미지로만 표시·SVG 미허용·private 버킷·nosniff가 완화책이며 서버 검증을 대신하지 않습니다. Storage origin의 응답 헤더는 Vercel 헤더와 별개이므로 실제 Supabase 응답도 확인하세요. 많은 픽셀의 이미지 디코딩은 브라우저 자원을 사용할 수 있습니다. 서버 검증은 향후 Edge Function의 격리·재인코딩 흐름으로 확장할 수 있습니다.

## 숨김 이미지·서명 URL

**위협 →** 숨긴 콘텐츠의 파일이 공개 버킷이나 오래 유지되는 링크로 계속 노출될 수 있습니다.

**대응 →** private 버킷에서 공개 글과 연결된 이미지, 업로더 본인, 관리자만 SELECT할 수 있습니다. 목록·상세는 createSignedUrls로 한 번에 1시간 URL을 발급합니다. 숨김·검토 중인 글은 일반 방문자의 새 URL 발급을 차단합니다.

**적용 위치 →** `schema.sql::report_images_read`, `imageUtils.js::signedImages`, `Board.jsx`.

**남은 한계 →** 이미 발급한 URL은 1시간 만료까지 유효할 수 있습니다. 원본 파일 다운로드·스크린샷도 취소할 수 없습니다. 이미지 URL이 만료되면 화면을 다시 불러 새 URL을 받아야 합니다. 탈퇴 후 콘텐츠 유지 시 업로더에게 직접 삭제 권한은 없어집니다.

## Open Redirect

**위협 →** 로그인 링크의 redirect를 외부 피싱 사이트로 바꿔 사용자를 유도할 수 있습니다.

**대응 →** `/` 시작, `//`·`/\` 금지, 콜론·백슬래시·제어문자·인코딩·query/hash를 거부하고 실제 앱 route allowlist만 허용합니다. 다른 입력은 홈으로 보냅니다.

**적용 위치 →** `src/lib/safeRedirect.js`, `Layout.jsx`, `AuthPages.jsx`, `src/tests/safeRedirect.test.js`.

**남은 한계 →** 새 route를 추가하면 allowlist도 함께 변경해야 합니다. Supabase의 별도 Redirect URLs 설정을 광범위하게 열면 그 설정의 위험이 남습니다.

## 계정 열거·인증·재인증

**위협 →** 오류 메시지로 이메일 존재 여부를 추측하거나, 클라이언트만 비밀번호를 검사해 약한 비밀번호를 가입시킬 수 있습니다.

**대응 →** 로그인 오류는 동일 문구, 재설정은 “가입된 이메일이라면…”으로 응답합니다. 이메일 OTP, PKCE, 세션 자동 갱신과 지속 저장을 사용합니다. 계정 삭제는 비밀번호 sign-in 후 서버의 최근 5분 last_sign_in_at을 확인합니다. 닉네임 형식·사칭·대소문자 중복은 DB가 최종 강제합니다.

**적용 위치 →** `AuthPages.jsx`, `AuthContext.jsx`, `validators.js`, `supabaseClient.js`, `schema.sql::valid_nickname/delete_my_account`, 이메일 템플릿.

**남은 한계 →** 네트워크 시간 차이·메일 전달 여부 등의 부수 채널까지 같게 만들지는 않습니다. 닉네임 중복 API는 공개 닉네임 존재를 알려주는 목적의 API입니다. 비밀번호의 이메일·닉네임 포함 금지는 클라이언트에서만 검사합니다. 최소 길이·문자 종류는 Auth 대시보드에서도 설정해야 합니다. last_sign_in_at은 사용자 전체 값이며 전용 세션별 step-up nonce와 같지 않습니다. 이메일 인증·SMTP·요금제별 정책·서버 rate limit은 운영자가 설정해야 합니다.

## 신고 악용

**위협 →** 여러 계정으로 신고해 타인의 글을 자동 삭제하거나 같은 사용자가 반복 신고할 수 있습니다.

**대응 →** 대상별 사용자 unique 제약, 자기 신고 차단, 인증된 가입 24시간 경과 계정, 하루 20건 제한을 DB가 강제합니다. 분산 트랜잭션 경쟁은 프로필·대상 행 잠금으로 줄입니다. 서로 다른 3명은 삭제 대신 under_review로 이동합니다. 원문은 작성자·관리자만 보고 일반 사용자는 고정 문구를 봅니다. 콘텐츠 상태와 신고 상태를 분리합니다. 관리자 유지 결정 후에는 자동 검토 상태 전환을 막고 새 신고를 관리자에게 보여줍니다. 처리 사유·관리자 ID를 감사 로그에 남깁니다.

**적용 위치 →** `schema.sql::validate_report/aggregate_reports/moderate_content`, `review_placeholders`, `review_comment_placeholders`, `src/pages/Admin.jsx`, `Board.jsx`.

**남은 한계 →** 인증된 계정을 여럿 확보하는 공격과 관리자 판단 오류까지 막지는 못합니다. 상수 min_age·daily_limit은 운영 상황에 맞춰 조정합니다. 탈퇴로 신고가 삭제되면 그 신고의 증거 보존이 줄어듭니다. 감사 로그의 별도 보관·대량 신고 분석은 운영 정책이 필요합니다.

## 클릭재킹·브라우저 권한

**위협 →** 투명 iframe으로 버튼을 누르게 하거나 불필요한 카메라·위치 권한을 사용할 수 있습니다.

**대응 →** CSP frame-ancestors 'none', X-Frame-Options DENY, object-src 'none', base-uri self, form-action self, Permissions-Policy로 camera/microphone/geolocation을 차단합니다. Referrer 정책과 nosniff를 추가합니다.

**적용 위치 →** `vercel.json`.

**남은 한계 →** 개발 서버와 GitHub Pages에는 Vercel 헤더가 자동 적용되지 않습니다. 실제 배포 응답과 iframe 삽입을 직접 검사해야 합니다. Supabase 파일 응답은 별도 origin입니다.

## 남용·속도 제한

**위협 →** 대량 글·댓글·인증 메일·익명 응시로 비용과 가용성이 손상될 수 있습니다.

**대응 →** DB는 회원당 분당 글 3개·댓글 10개, 회원 퀴즈 시간당 10회·익명 전체 시간당 500회를 제한합니다. 동시 요청을 행/advisory lock으로 조정합니다. 클라이언트 중복 제출 버튼을 비활성화하고 재전송 60초를 보여줍니다. Auth rate limit 설정을 README에 안내합니다.

**적용 위치 →** `schema.sql::check_write_rate/start_quiz_attempt/validate_report`, `AuthPages.jsx`, README.

**남은 한계 →** 익명 RPC의 DB 내부 정보만으로 IP를 안전하게 구분할 수 없습니다. 전체 상한은 공격자가 정상 이용까지 막을 수 있고 다중 계정도 별도 대응이 필요합니다. 클라이언트 cooldown은 우회 가능합니다. 대규모 운영에는 서버 경계에서 CAPTCHA·IP 제한·비용 경보가 필요합니다.

## 개인정보·계정 삭제

**위협 →** 분석 원문·위치·이메일·임시 글·익명 기록이 필요 이상으로 남거나 브라우저 기록·Referer에 노출될 수 있습니다.

**대응 →** 이메일은 auth.users만, 프로필에는 닉네임·필수 시각·역할만 둡니다. /check 입력은 서버에 보내지 않습니다. 제보는 router state로 전달하며 자동 등록하지 않습니다. 글 제출 전 개인정보 패턴 경고, 이미지 EXIF 제거, 초안 7일 만료·수동 삭제, 익명 24시간 정리, 탈퇴 두 선택지를 제공합니다. 이미지 실물은 Storage API로 먼저 지운 다음 auth.users를 삭제합니다.

**적용 위치 →** `Check.jsx`, `Board.jsx`, `My.jsx`, `validators.js`, `imageUtils.js`, `schema.sql::cleanup_anonymous_attempts/delete_my_account`, `Privacy.jsx`.

**남은 한계 →** 개인정보 패턴 검사는 완전하지 않습니다. 초안은 브라우저를 다시 열거나 작성 화면 타이머가 실행될 때 삭제되고 닫힌 브라우저에서는 스스로 사라지지 않습니다. 계정 삭제는 Storage와 DB 간 단일 트랜잭션이 아니므로 부분 실패가 가능합니다. 글 유지 탈퇴 후 사용자의 추가 요청 처리 창구가 필요합니다. pg_cron 없는 프로젝트는 외부 정리 작업을 반드시 설정해야 합니다. 운영자·담당자·문의 이메일·위탁/이전 정책은 배포자가 확정해야 합니다.

## 비밀키·공급망

**위협 →** 프론트 번들·Git 저장소에 서비스 비밀키를 넣거나 패키지를 무분별하게 갱신할 수 있습니다.

**대응 →** anon/publishable 키만 사용하고 프론트 클라이언트 생성 시 키 유형을 확인합니다. 환경 파일은 gitignore, 예시는 값 없이 제공합니다. 버전과 package-lock.json을 추적합니다. 서버 관리 권한은 SQL Editor에만 둡니다.

**적용 위치 →** `.env.example`, `.gitignore`, `supabaseClient.js`, `package.json`, `package-lock.json`.

**남은 한계 →** VITE 환경 변수는 공개 번들에 들어가므로 환경 변수라는 이유만으로 비밀이 되지 않습니다. 의존성 취약점·실제 운영 키 노출은 별도 점검해야 하며 공개 키의 안전성은 올바른 RLS에 의존합니다.

## 검증 경계

✅ 코드로 확인함: 위 통제를 구현한 코드·SQL과 단위 테스트가 있습니다. 로컬 빌드·테스트·SQL 구문 파서 결과는 VERIFICATION.md에 기록합니다.

🔍 직접 확인 필요: 실제 Supabase에 schema/seed 적용, RLS/GRANT 실험, SMTP·OTP·세션, 파일 응답 헤더·서명 URL, 운영 헤더, 360px·키보드·색 대비. README의 절차와 supabase/rls_tests.sql을 사용하세요. 브라우저와 실제 Supabase에서 검증했다고 주장하지 않습니다.
