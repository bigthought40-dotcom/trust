# TRUST CHECK

> 인터넷의 모든 정보를 믿어도 될까요? 믿기 전에, 한 번 더 확인하세요.

TRUST CHECK는 단순한 커뮤니티가 아니라, 실제 웹 보안에서 쓰는 원칙을 사용자 경험에 적용한 프로젝트입니다. 문자·SNS·뉴스에서 위험 신호를 찾고, 공식 경로로 확인하고, 퀴즈로 연습하고, 사례를 공유하며 학습 기록을 확인합니다. 사실 여부를 판정하지 않으며 외부 AI API를 사용하지 않습니다.

## 실행

Node.js 20.19+ 또는 22.12+를 권장합니다.

```sh
npm install
cp .env.example .env.local
npm run dev
```

브라우저에서 개발 서버가 출력하는 주소를 엽니다. 기본 포트는 3000입니다. 환경 변수를 비워도 홈·규칙 기반 정보 체크를 사용할 수 있습니다. 인증·퀴즈·게시판·통계는 실제 Supabase 설정이 있어야 사용할 수 있고, 설정이 없으면 안내 또는 오류를 표시합니다. 가짜 계정·점수·게시물을 대신 넣지 않습니다.

```sh
npm test
npm run build
npm run preview
```

React 18.3.1, Vite 6, React Router 6, JavaScript, CSS, Supabase JS 2.89.0, PostgreSQL PL/pgSQL, Supabase Auth·Storage, Vitest를 사용합니다. UI·그래프 라이브러리와 Edge Function은 사용하지 않습니다. Noto Sans KR은 Google Fonts에서 불러오며 차단 시 시스템 글꼴로 표시합니다. 글꼴을 자체 호스팅하려면 CSS와 CSP의 Google 허용 항목을 함께 바꾸세요.

## Supabase 설정 순서

1. 새 프로젝트를 만들고 리전을 선택합니다. 운영자는 개인정보의 국외 이전·위탁 조건을 검토합니다.
2. SQL Editor에서 `supabase/schema.sql` 전체를 한 번 실행합니다. 새 프로젝트용입니다. 테이블·인덱스의 일부는 `if not exists`지만 정책·트리거 생성까지 반복 실행하는 마이그레이션은 아닙니다. 재적용은 백업 후 버전별 마이그레이션으로 진행하세요.
3. `supabase/seed.sql`을 실행합니다. 32개 가상 문제(피싱 18, 허위정보 6, 안전 8)와 비공개 정답 키를 넣습니다. seed는 고정 ID의 upsert이므로 다시 실행할 수 있습니다. 운영 중 문제를 바꾸면 이전 회차 해설도 달라지므로 사용한 문제는 수정 대신 새 ID로 추가하세요.
4. Authentication → Providers → Email에서 이메일 가입과 **Confirm email**을 켭니다. Supabase 익명 로그인 기능은 필요 없습니다. 비회원 퀴즈는 anon 역할의 제한된 RPC를 사용합니다.
5. Authentication → Email Templates → Confirm signup에 `supabase/email-templates/confirm-signup.html`을 넣습니다. `{{ .Token }}`이 반드시 있어야 코드 입력 화면을 사용할 수 있습니다. JS SDK의 `verifyOtp({ email, token, type: 'email' })`, 재전송은 `resend({ type: 'signup', email })`을 사용합니다. 메일 토큰 길이·만료시간은 Auth 설정과 맞추세요. UI는 숫자 6~10자와 붙여넣기를 지원합니다.
6. 아래의 **커스텀 SMTP를 필수 설정**합니다. 기본 발송기는 허용 수신자·발송 횟수 제한 때문에 일반 사용자 가입 운영에 적합하지 않습니다.
7. Auth → Password security에서 최소 길이 8, 영문과 숫자 요구를 설정합니다. SDK/UI 검증만으로 직접 Auth API 호출을 막을 수 없습니다. 대시보드가 대·소문자 별도로만 설정할 수 있다면 양쪽을 요구하는 더 강한 정책을 선택하고 안내도 맞추세요. 지원 요금제에서는 유출 비밀번호 차단을 켭니다. 이메일 앞부분·닉네임 포함 금지는 클라이언트 검증이며 Auth의 기본 정책만으로 서버 강제가 되지 않는 한계가 있습니다.
8. Auth → Rate Limits에서 가입·로그인·OTP 검증·재전송·비밀번호 재설정의 상한을 설정합니다. 화면의 60초 재전송 제한은 우회할 수 있습니다. 코드 만료는 예를 들어 10분으로 설정하고 메일 안내와 맞춥니다.
9. Auth → URL Configuration: Site URL에 실제 배포 origin을 설정하고 Redirect URLs에 `https://배포도메인/verify`, `https://배포도메인/reset-password`와 개발 주소의 같은 경로를 추가합니다. 운영에서는 광범위한 와일드카드를 피하세요. PKCE 재설정 링크는 요청한 브라우저에서 열어야 verifier를 사용할 수 있습니다.
10. Storage에서 `report-images`가 private, 최대 5MB, 허용 MIME `image/webp`인지 확인합니다. schema가 버킷과 정책을 생성합니다. 다른 광범위한 storage 정책이 있으면 함께 적용되므로 제거 또는 범위를 검토하세요.
11. 이메일 인증을 마친 계정을 관리자 계정으로 지정합니다. SQL Editor에서만 아래 SQL을 실행하고 UUID를 실제 값으로 바꾸세요. 사용자의 metadata는 역할 판단에 사용하지 않습니다.

```sql
update public.profiles set role='admin' where id='관리자 계정 UUID';
```

12. 테스트 계정 A/B 및 신고 실험용 계정 3개를 만들고 `supabase/rls_tests.sql` 설명에 따라 실제 UUID를 교체해 실행합니다. 파일은 트랜잭션에서 역할·JWT를 바꿔 테스트하고 rollback합니다. UUID를 교체하지 않으면 소유권 테스트의 의미가 없습니다.
13. 아래 수동 체크리스트로 실제 인증·DB·Storage·360px 화면을 검증합니다. 운영 전에 `/privacy`의 운영 주체, 담당자, 비회원 문의 이메일, 위탁·국외 이전, 백업 보관 정책을 실제 조건으로 확정해 공개하세요. 임의의 연락처를 소스에 넣지 않았습니다.

### 커스텀 SMTP: Resend 예시

1. 발송 사업자에서 계정을 만들고 소유한 도메인을 등록합니다. DNS에 요구하는 SPF·DKIM 레코드를 넣고 검증합니다. DMARC도 설정합니다.
2. 발송 권한이 있는 SMTP 자격 증명을 발급합니다. SMTP 비밀번호/API 비밀키는 Supabase 대시보드에만 입력하고 `.env`나 프론트에 넣지 않습니다.
3. Supabase → Project Settings / Authentication → SMTP Settings에서 Custom SMTP를 켭니다. 호스트·포트·사용자·비밀번호는 **사업자가 현재 제공한 SMTP 값**을 복사합니다. Resend의 일반적인 값은 `smtp.resend.com`, 465(또는 사업자가 안내하는 TLS 포트), 사용자 `resend`, 비밀번호는 발급 API 키입니다. 발송자 주소는 검증 도메인의 주소를 쓰고 발송자 이름은 TRUST CHECK로 정합니다.
4. 테스트 메일을 보내 받은편지함·스팸함과 Auth 로그를 확인합니다. 수신 도메인이 다른 테스트 계정으로 가입·OTP·재전송·재설정을 확인합니다.
5. 사업자의 발송 한도와 Supabase Auth Rate Limits를 함께 조정합니다. 실제 운영에는 발송 모니터링·반송 처리가 필요합니다.

## 환경 변수

`.env.local` 또는 Vercel 프로젝트 설정에 입력합니다. 개발 서버는 변경 후 다시 시작합니다.

```dotenv
VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=대시보드의_anon_JWT_또는_sb_publishable_키
VITE_SITE_URL=https://실제배포도메인
```

`VITE_` 값은 빌드된 JS에 공개됩니다. service_role, secret key, DB 비밀번호, SMTP 비밀번호를 넣지 마세요. 클라이언트는 publishable 키 또는 role=anon인 JWT만 허용합니다. 이는 키 오입력 방지이며 RLS를 대체하지 않습니다.

## Vercel 배포

1. 프로젝트 소스를 Git 저장소에 올립니다. `.env*`와 `node_modules`가 제외되는지 확인합니다. `.env.example`만 추적합니다.
2. Vercel에서 저장소를 가져오고 Framework Preset Vite, Build Command `npm run build`, Output Directory `dist`를 선택합니다.
3. 위 3개 환경 변수를 등록합니다. Vite는 빌드 시 주입하므로 환경 변수 변경 후 다시 빌드·배포합니다.
4. 배포 주소를 VITE_SITE_URL과 Supabase Site URL / Redirect URLs에 반영합니다.
5. `vercel.json`의 CSP는 현재 `https://*.supabase.co`와 `wss://*.supabase.co`를 허용합니다. 운영에서는 `https://PROJECT_REF.supabase.co`와 `wss://PROJECT_REF.supabase.co`로 정확하게 좁히세요. 커스텀 도메인을 쓰면 해당 origin을 connect-src·img-src에 추가합니다.
6. /board/실제UUID, /my, /reset-password 직접 새로고침 시 SPA rewrite를 확인합니다. 응답 헤더에 CSP·nosniff·Referrer-Policy·Permissions-Policy·X-Frame-Options가 있는지 DevTools Network 또는 `curl -I`로 확인합니다.

빌드된 React UI는 inline style 속성과 inline script를 쓰지 않으며 외부 CSS·JS 파일로 출력됩니다. 그래서 `style-src 'unsafe-inline'`이 필요하지 않습니다. 개발 중 Vite HMR은 style 태그를 주입할 수 있지만 Vercel의 프로덕션 빌드와 다릅니다. 배포 후 콘솔의 CSP 오류를 확인하고, 스타일이 깨지면 무조건 unsafe-inline을 추가하지 말고 차단된 파일의 origin과 실제 빌드 HTML을 먼저 확인하세요. Google Fonts 허용은 스타일·글꼴용이며 스크립트 허용은 하지 않습니다.

### GitHub Pages 대안

GitHub Pages는 정적 호스팅이라 Auth·DB·Storage는 Supabase를 그대로 사용해야 합니다. `src/main.jsx`의 BrowserRouter를 HashRouter로 바꾸고 Vite `base`를 저장소 하위 경로에 맞춰야 합니다. 비밀번호 재설정 등 Auth 콜백도 실제 hash 경로와 PKCE 흐름을 별도 검증해야 합니다. Pages는 `vercel.json` 보안 헤더(CSP·frame-ancestors 등)를 적용할 수 없습니다. HTML meta CSP로 frame-ancestors를 대체할 수 없습니다. 따라서 이 프로젝트는 Vercel 배포를 기본으로 합니다.

## 설계 결정과 합리적으로 정한 사항

- `/check`는 순수 규칙 함수이며 서버 호출을 하지 않습니다. 규칙은 표현의 맥락·부정문·은유를 완전히 이해하지 못합니다. 점수는 거짓·사기의 확률이 아닙니다. 공식 같은 표현도 긍정 요소만으로 안전을 보장하지 않습니다.
- 14개 신호는 `src/lib/signals.js`의 사전을 분석·결과·통계에서 공유합니다. DB는 `valid_signals` CHECK로 같은 코드만 허용합니다. 퀴즈의 판단은 가상 문제의 교육용 정답이며 실제 사례를 판정하지 않습니다.
- 공개 테이블 설계에서 `kind='safe'`를 그대로 내보내면 정답을 추측할 수 있습니다. 그래서 **원본 quiz_questions SELECT도 차단**합니다. start RPC는 안전 문제의 kind를 화면 라벨용 phishing/misinfo로 바꾸고 실제 분류·해설·정답은 숨깁니다. 결과 RPC는 완료 후 원래 정보를 제공합니다. 필요한 공개 문항 정보는 RPC로만 받습니다.
- 출제 비율: 10문제는 5/3/2, 15문제는 7/5/3(피싱/허위정보/안전). DB는 각 유형에서 이전 회차 문제를 뒤로 미룹니다. 카테고리별 row_number를 섞어 연속 출제를 줄이고, 클라이언트는 받은 문제의 표시 순서만 Fisher–Yates로 섞습니다. 마지막 섞기로 같은 카테고리가 다시 인접할 수 있어 연속 금지는 보장하지 않습니다.
- 익명 claim_token은 32바이트 난수, DB에는 SHA-256만 저장합니다. 원본은 sessionStorage에 있으며 다른 탭·기기로 자동 동기화하지 않습니다. 완료 후 계정 연결은 버튼을 눌러야 실행됩니다. 익명 기록과 문항별 해설은 토큰 소유자만 접근합니다.
- 응시당 1시간, 회원 시간당 10회, 익명 전체 시간당 500회입니다. start RPC의 advisory lock으로 동시 생성 경쟁을 막습니다. DB RPC만으로 IP별 신뢰할 수 있는 상한을 만들 수 없어 익명 전체 상한을 사용합니다. 이는 타인의 이용까지 막힐 수 있는 제한된 완화책입니다.
- 답을 한 문제씩 서버에 고정하고 이미 답한 경우 원래 결과만 반환합니다. 만료 또는 완료 후 미응답에 새 답을 기록할 수 없습니다. 완료 점수는 서버가 계산하며 미응답·unknown은 정답 수에서 제외합니다. unknown 수는 오답과 별도로 표시합니다.
- 본문은 React 텍스트로 렌더링하고 URL은 defang합니다. 원문 전달은 router state이며 쿼리 문자열을 쓰지 않습니다. 앱은 분석 입력을 자동으로 게시하지 않습니다.
- RLS로 행, 컬럼 GRANT로 수정 가능한 칸을 제한합니다. 관리자는 수정 대신 검토 상태 변경·삭제만 할 수 있습니다. 자기 글의 내용 수정은 관리자여도 작성자 자격으로만 가능합니다.
- 공개 프로필 뷰는 id·nickname·created_at만, 검토 대기 뷰는 고정 문구·ID·분류·시각·댓글 수만 의도적으로 공개합니다. 원문 테이블의 RLS를 우회해 내용이나 작성자를 노출하지 않습니다. 관리자 로그에는 사유 입력이 필수입니다.
- 검색은 SECURITY INVOKER RPC이며 검색어는 최대 50자, `%`, `_`, `\`를 이스케이프합니다. 고정 정렬과 20개 페이지를 사용합니다. 검토 중인 원문은 검색 대상이 되지 않고 빈 검색어 목록에서만 고정 문구가 나옵니다.
- private Storage, 1시간 signed URL을 사용합니다. 숨김 후 **새 URL 발급은 차단**되지만 이미 발급된 URL은 만료까지 작동할 수 있습니다. 즉시 철회가 필요한 서비스는 짧은 TTL이나 프록시 방식을 별도 설계해야 합니다.
- 이미지 검증·재인코딩은 클라이언트이며 직접 API 업로드를 완전히 막지 못합니다. 버킷은 MIME 신고값·용량·폴더 소유권을 제한합니다. 자세한 한계는 SECURITY.md를 확인하세요.
- 3지선다와 만 14세 이상 가입을 채택하고 생년월일·분석 원문·프로필 이메일을 수집하지 않습니다.
- 프로필 닉네임 변경은 DB CHECK·대소문자 무시 unique index로 최종 검증합니다. 회원가입 전 500ms debounce 확인은 참고용입니다. 동시 가입 충돌은 DB가 막습니다.
- 최근 퀴즈는 sessionStorage에서 이어 풀며 현재 탭의 저장 정보가 사라지면 익명 응시를 복구할 수 없습니다. 응답을 서버가 기록했는데 네트워크가 끊기면 같은 선택을 다시 제출해 원래 결과를 받습니다.
- 계정 삭제 재확인은 password sign-in 후 DB의 최근 5분 last_sign_in_at 검사로 보강합니다. 이는 전용 재인증 nonce나 세션별 step-up과 동등하지 않습니다. OAuth 로그인은 이번 버전에서 제공하지 않습니다.
- 개인정보 담당자·운영자 연락처는 사용자가 제공하지 않아 임의로 만들지 않았습니다. `/privacy`는 운영 조건 확정 후 실제 정보를 공개해야 하는 구축용 정책입니다.

## 보관·삭제 작업

익명 기록 정리는 pg_cron이 이미 설치되어 있으면 schema에서 매시간 등록합니다. schema 실행 후 확장을 켰다면 SQL Editor에서 직접 등록하세요.

```sql
select cron.schedule(
 'trust-check-anonymous-cleanup',
 '0 * * * *',
 'select public.cleanup_anonymous_attempts()'
);
```

pg_cron이 없다면 운영자가 매시간 외부 작업 또는 SQL Editor에서 아래 SQL을 실행합니다. 키를 브라우저에 넣어 스케줄하지 마세요. 정리 작업이 없으면 자동 삭제되지 않으므로 실제 운영 전에 반드시 예약하세요.

```sql
select public.cleanup_anonymous_attempts();
```

익명 완료 기록은 완료 후 24시간, 미완료는 생성 후 24시간을 기준으로 지웁니다. 회원 기록은 탈퇴 시 cascade 삭제합니다. 기본 탈퇴는 게시물·댓글·이미지를 유지하고 작성자를 null로 바꿉니다. 전체 삭제 선택은 Storage API → DB 콘텐츠 → 계정 순서입니다. 이미 삭제한 파일은 DB 실패 때 복구되지 않습니다. 기본 유지 후 탈퇴한 사용자는 파일을 더 이상 직접 삭제할 수 없으므로 개인정보 요청 창구를 운영해야 합니다.

### 고아 이미지 정리

등록 실패 시 클라이언트가 먼저 업로드한 파일을 Storage API로 삭제합니다. 브라우저 종료 등으로 남은 파일은 다음 SQL로 **24시간 이상 지난 참조 없는 후보만 확인**합니다. SQL로 storage.objects 행을 삭제하지 마세요.

```sql
select o.name,o.created_at
from storage.objects o
left join public.post_images i on i.path=o.name
where o.bucket_id='report-images' and i.id is null
  and o.created_at < now()-interval '24 hours';
```

운영자는 후보가 진행 중인 작성이나 재시도에 쓰이지 않는지 확인하고 Storage 대시보드의 파일 삭제 기능(Storage API 사용)으로 실물을 지웁니다. 대량 정리는 신뢰할 수 있는 관리 도구에서 Storage API를 사용하세요. 프론트에는 서비스 비밀키를 넣지 않습니다.

## 퀴즈 문제 추가

`supabase/seed.sql`의 두 INSERT를 한 쌍으로 추가합니다. `quiz_questions`에는 표현·발신자·채널·카테고리·난이도만, `quiz_answer_keys`에는 correct_choice(`safe` 또는 `danger`), explanation, tip, signals, 안전한 문제의 safe_reason을 넣습니다. 기관은 가상 이름, 주소는 `.test`, `.example`, `example.com`만 사용합니다. AI 이미지 문제는 이미지 설명 카드로 작성합니다.

신호 코드: `URGENCY`, `FEAR`, `REWARD`, `IMPERSONATION`, `PERSONAL_INFO`, `SUSPICIOUS_LINK`, `APP_INSTALL`, `NO_SOURCE`, `NO_EVIDENCE`, `FAKE_STATS`, `OUTDATED`, `SENSATIONAL`, `SHARE_PRESSURE`, `AI_GENERATED`.

신호를 추가하면 JS 사전·규칙, DB CHECK, seed, 테스트를 함께 수정합니다. 문제 수별 각 kind 재고가 충분해야 start RPC가 실행됩니다. 안전한 문제에 대한 정답 설명은 최종 사실 보증이 아닌 가상 상황에서 확인 가능한 근거로 씁니다.

## 직접 확인할 수동 테스트 체크리스트

아래는 **🔍 직접 확인 필요** 항목이며 이 작업에서 실제 Supabase·브라우저 테스트를 수행했다고 주장하지 않습니다.

- [ ] Auth: 이메일 가입 → 숫자 OTP 수신·붙여넣기 → 인증 전 로그인 차단 → 인증 후 로그인. 재전송 60초 카운트와 대시보드 서버 한도를 각각 확인합니다.
- [ ] 로그인 오류를 존재하는 이메일/없는 이메일에서 비교해 같은 문구인지 확인합니다. 비밀번호 재설정도 같은 응답인지 확인하고 메일 링크에서 비밀번호 변경합니다.
- [ ] 새로고침·브라우저 재시작·모바일 앱 전환 후 로그인 유지와 로그아웃 후 보호 페이지 차단을 확인합니다. PKCE 요청과 콜백을 같은 브라우저에서 엽니다.
- [ ] 닉네임: 동일 값 동시 가입, 대소문자 차이, `ADMIN`, `admin_1`, `관리자2`, `운영_진`, 잘못된 문자와 길이를 가입·프로필 수정 양쪽에서 확인합니다.
- [ ] DevTools Network: start 응답에 정답·해설·실제 safe 분류 없음, quiz_answer_keys와 quiz_questions REST 직접 SELECT 거부, 한 번 제출한 답을 다른 값으로 다시 RPC해도 원래 답 유지. 직접 score·is_correct UPDATE 거부.
- [ ] 10/15문제의 안전 문제 최소 2개와 각 kind 비율을 관리자 SQL로 확인하고 직전 회차 중복이 가능한 한 줄었는지 비교합니다.
- [ ] 중도 완료·미응답·unknown 점수를 직접 계산해 서버 값과 비교합니다. 결과 재조회, 본인 회차 리뷰, 익명 완료 → 로그인 → 수동 연결, 틀린 토큰/24시간 지난 기록 연결 거부를 확인합니다.
- [ ] 응시 3회 미만 또는 유형/신호 5문제 미만일 때 데이터 부족 문구, unknown 별도 집계를 확인합니다.
- [ ] 글·이미지·댓글 생성 후 대시보드에서 실제 행·파일 확인, 수정·soft delete·검색·페이지네이션·댓글 수 확인. 다른 계정 요청과 보호 컬럼 직접 수정은 rls_tests.sql로 실험합니다.
- [ ] XSS: `<script>alert("xss")</script>`와 `<img src=x onerror=alert(1)>`를 게시글·댓글·체크에 넣고 실행 없이 문자로 표시되는지 확인합니다.
- [ ] 검색: 쉼표, 괄호, `%`, `_`, `\`가 포함된 검색어로 필터 구문이 되지 않고 글자 그대로 검색되는지 확인합니다.
- [ ] 이미지: 5MB 초과, SVG·GIF·HEIC, 확장자만 바꾼 파일 거부; JPEG 메타데이터 제거·WebP 변환·1600px 제한을 다운로드로 확인합니다. API 직접 MIME 위조는 서버 내용 검증 한계임을 별도 기록합니다.
- [ ] 숨긴 글의 이미지 **새 signed URL 발급** 거부와 기존 URL의 만료까지 접근 가능한 한계를 확인합니다. 다른 사용자 폴더 업로드·삭제가 거부되는지 확인합니다.
- [ ] 신고: 자기 신고·중복·미인증·가입 24시간 미만·하루 20건 초과 거부. 서로 다른 3명 신고 → under_review → 일반 사용자 원문/이미지 비공개·작성자/관리자 원문 접근 확인. 유지/숨김/삭제와 moderation_logs 확인. 유지 후 새 신고는 원문 공개 유지·관리자 경고만 표시되는지 확인합니다.
- [ ] 분당 글 3개·댓글 10개 제한을 동시 요청으로 확인합니다. 익명 전체 상한의 한계도 검토합니다.
- [ ] 계정 삭제: 비밀번호 오입력 거부. 기본 유지 선택 시 author null·이메일/프로필/퀴즈 삭제, 전체 삭제 시 실제 Storage 파일과 콘텐츠 삭제 확인. 중간 실패 후 재시도도 확인합니다.
- [ ] 360px에서 긴 제목·URL·닉네임·이미지·댓글·textarea·버튼·SVG 차트에 가로 스크롤이 없는지 확인합니다. 768px 메뉴의 ESC·바깥 클릭·포커스·스크롤 잠금도 확인합니다.
- [ ] 네트워크를 끊어 화면의 loading/error/retry와 버튼 중복 방지를 확인하고, 빈 DB에서 empty 표시, 완료 후 성공 알림을 확인합니다.
- [ ] 키보드 Tab·Shift+Tab, focus 표시, 모달 포커스 제한, input label, 최소 48px 터치 영역, WCAG AA 대비를 접근성 검사 도구로 확인합니다.
- [ ] Vercel에서 보안 헤더·CSP 콘솔·전체 라우트 새로고침·이미지 서명 갱신(페이지 재조회 시 갱신)을 확인합니다.

## 코드 점검 기록과 한계

✅ 코드로 확인함: 규칙 기반 분석 분리, React 텍스트 렌더링, 14개 신호와 DB 제약, 모든 테이블 RLS 선언, 보호 컬럼의 수정 권한 제외, 정답 테이블·원본 문제 테이블 비공개, 답변 잠금·서버 채점·토큰 해시, private 버킷 정책, redirect allowlist, 비밀키 미포함, 32개 가상 문제, 테스트·배포 설정·문서 파일을 제공합니다.

🔍 직접 확인 필요: SQL의 실제 프로젝트 적용·RLS 실행 효과·SMTP·OTP·세션·실제 업로드·서명 주소·360px 화면·버튼과 키보드 동작·보안 헤더는 위 방법으로 확인해야 합니다. 로컬 Vitest·Vite 빌드·SQL 파서 실행 결과는 `VERIFICATION.md`에 기록하며 이를 실제 Supabase 통합 검증으로 해석하지 않습니다.

## 보안 학습

[SECURITY.md](SECURITY.md)는 위협·대응·적용 위치·한계를, [LEARNING.md](LEARNING.md)는 직접 실험 방법과 면접 설명을 담습니다. SQL 함수의 `search_path`, 행 잠금, 실행 권한을 함께 읽어보세요.

## 추후 확장

- 행동형 문제: `accepted_choices[]`로 복수 안전 행동을 정의하고 unknown과 별도로 채점하는 설계.
- Edge Function으로 서버 이미지 디코딩·실제 형식 검사·재인코딩을 수행하고 검증 전 격리 버킷 사용.
- IP 기반 상한·CAPTCHA·익명 응시 생성 보호, 전용 재인증 nonce와 로그인 위험 감지.
- AI는 정보 확인의 보조 수단으로만 검토하며 사실 여부 판정기로 표현하지 않기.
- 운영 규모에 맞춘 검색 인덱스, 관리자 커서 페이지네이션, 보관 기간과 감사 로그 백업 정책.

실제 서비스 운영 전에 개인정보보호법 등 법률 검토가 필요할 수 있습니다. 특히 운영 주체·연락처·국외 이전·보관 기간은 실제 계약과 절차에 맞춰 확정해야 합니다.
