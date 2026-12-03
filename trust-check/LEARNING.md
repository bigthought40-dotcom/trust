# TRUST CHECK로 배우는 웹 보안

화면에서 버튼을 숨기는 것과 서버에서 권한을 막는 것은 다릅니다. 아래 실험은 자신이 관리하는 테스트 Supabase 프로젝트와 테스트 계정에서 진행하세요. 실제 개인정보 대신 가상 값을 사용합니다.

## 1. RLS: 어떤 행을 볼 수 있을까?

1. **공격 예시:** 내 퀴즈 기록 URL의 ID를 친구의 ID로 바꿔 친구 기록을 읽으려 합니다.
2. **이 프로젝트의 방어:** DB가 auth.uid()와 기록의 user_id를 비교합니다. 브라우저가 어떤 ID를 보내든 내 기록만 SELECT할 수 있습니다. 공개 글은 visible만 보여주고 검토 중인 원문은 작성자와 관리자에게만 허용합니다.
3. **관련 위치:** `supabase/schema.sql`의 attempts_own, answers_own, posts_read, comments_read 정책. `src/components/Layout.jsx`의 Protected는 화면 안내용이고 서버 보안은 RLS입니다.
4. **실험:** A/B 계정을 만들고 B 기록의 ID로 A에서 조회합니다. rls_tests.sql의 JWT sub를 A로 바꿔 조회 결과가 0행인지 확인합니다. 관리자 SQL Editor는 RLS를 우회할 수 있어 역할 전환 없이 검사하면 의미가 없습니다.
5. **면접 설명:** “브라우저가 보내는 사용자 ID를 믿지 않고, DB의 인증 컨텍스트로 소유자를 확인했습니다. 보호 라우트는 UX이고 RLS가 실제 데이터 경계입니다.”

## 2. 컬럼 권한: 어느 칸을 바꿀 수 있을까?

1. **공격 예시:** 자기 게시물을 수정하면서 status를 visible로, report_count를 0으로 바꾸거나 자기 role을 admin으로 바꿉니다.
2. **방어:** RLS는 행만 제한하므로 UPDATE 가능한 열을 따로 정합니다. profiles는 nickname, posts는 title/content/category만 열어둡니다. 상태는 전용 함수로, 역할은 SQL Editor에서만 변경합니다.
3. **관련 위치:** schema.sql 하단 `GRANT UPDATE`, `moderate_content`, `handle_new_user`.
4. **실험:** authenticated 역할로 자기 프로필 role과 자기 글 status를 UPDATE합니다. 권한 오류여야 합니다. nickname 수정은 가능해야 합니다.
5. **면접 설명:** “자기 행이라는 이유로 모든 열을 수정하게 하지 않았습니다. 행은 RLS, 열은 GRANT로 나눠 제한했습니다.”

## 3. 인증과 세션

1. **공격 예시:** 이메일 확인 없이 다른 사람 이메일로 가입하거나 재설정 뒤 외부 사이트로 이동하게 합니다. user_metadata의 role을 바꾸어 권한을 얻으려 할 수도 있습니다.
2. **방어:** 이메일 OTP로 소유를 확인합니다. Supabase가 토큰을 발급·갱신하고 getSession/onAuthStateChange로 화면을 동기화합니다. PKCE는 인증 요청을 시작한 브라우저와 콜백을 묶습니다. metadata는 권한에 사용하지 않습니다.
3. **관련 위치:** AuthContext.jsx, AuthPages.jsx, supabaseClient.js, schema.sql의 handle_new_user, 이메일 템플릿.
4. **실험:** Confirm email을 켜고 미인증 로그인을 시도합니다. 인증 뒤 새로고침·재시작·앱 전환을 해보세요. metadata에 role=admin을 넣어도 profiles.role은 user여야 합니다. 실제 메일 테스트에는 커스텀 SMTP가 필요합니다.
5. **면접 설명:** “인증 토큰 관리와 갱신은 검증된 Auth SDK에 맡기고, 초기 세션 확인 동안 화면 깜빡임을 막았습니다. 사용자가 수정할 수 있는 metadata는 권한의 근거로 쓰지 않았습니다.”

## 4. XSS: 글이 코드가 되지 않게 하기

1. **공격 예시:** 댓글에 `<img src=x onerror=alert(1)>`를 넣어 다른 사람 브라우저에서 실행시킵니다.
2. **방어:** HTML을 해석하지 않고 React 텍스트로 출력합니다. 줄바꿈은 CSS로, 강조는 `<mark>` 요소와 텍스트 조각으로 만듭니다. URL을 자동 링크로 바꾸지 않습니다.
3. **관련 위치:** Board.jsx, Check.jsx, Quiz.jsx, analyzer.js::highlightParts, styles.css의 prewrap.
4. **실험:** 위 문장과 `<script>alert("xss")</script>`를 게시물·댓글·체크에 넣습니다. 경고창 없이 문자로 보여야 합니다. DevTools에서 생성된 DOM도 확인하세요.
5. **면접 설명:** “사용자의 문자열이 HTML 실행 경로로 들어가지 않게 했습니다. CSP도 추가했지만 텍스트 렌더링을 대신하는 방어로 생각하지 않았습니다.”

## 5. SQL·필터 인젝션

1. **공격 예시:** 검색어에 쉼표·괄호를 넣어 SDK의 필터 문자열 구조를 바꾸거나 `%`로 모든 결과를 요청합니다.
2. **방어:** 검색어를 조건 문자열로 합치지 않고 RPC의 인자로 보냅니다. SQL은 정적이며 ILIKE의 특수 문자를 escape합니다. INVOKER 함수이므로 호출자의 RLS가 적용됩니다.
3. **관련 위치:** Board.jsx::Board, schema.sql::search_posts.
4. **실험:** `공지,카드`, `(제목)`, `%`, `_`, `\`를 검색합니다. SQL 오류나 RLS 우회가 없어야 하며 문자 자체가 있는 글을 검색해야 합니다.
5. **면접 설명:** “SQL 문자열만 조심하는 것이 아니라 REST 필터 문자열도 사용자 입력으로 조립하지 않았습니다. 검색 RPC와 정적 SQL, escape와 RLS를 함께 사용했습니다.”

## 6. 서버 채점과 답변 잠금

1. **공격 예시:** 브라우저에서 score=100을 보내거나, 해설을 본 다음 선택을 정답으로 바꿉니다.
2. **방어:** 점수 인자를 받지 않습니다. DB가 출제 목록을 저장하고 첫 답만 기록합니다. 행 잠금으로 동시에 두 답을 보내는 경쟁도 조정합니다. 정답 키와 해설은 별도 비공개 테이블입니다. safe라는 문항 분류도 정답 단서라 출제 때 가립니다.
3. **관련 위치:** schema.sql의 quiz_answer_keys, start_quiz_attempt, check_answer, finish_quiz_attempt, authorize_attempt. Quiz.jsx.
4. **실험:** 첫 답을 safe로 낸 뒤 같은 문항에 danger로 RPC합니다. 저장값과 반환값이 처음 선택이어야 합니다. 점수·is_correct 직접 UPDATE는 거부되어야 합니다. 익명은 잘못된 claim_token으로 접근해 보세요.
5. **면접 설명:** “클라이언트는 선택 코드만 보내고 서버가 채점합니다. 해설 공개 시점을 답변 기록 이후로 제한하고, 한 번 기록된 답은 변경하지 않습니다.”

## 7. 이미지 검증과 한계

1. **공격 예시:** 실행 파일 이름만 jpg로 바꾸거나 SVG를 올립니다. 사진 EXIF에 집 위치가 남을 수 있습니다.
2. **방어:** 확장자·MIME·앞부분 매직 바이트를 비교하고 실제 디코딩 후 canvas로 다시 그립니다. 1600px WebP와 UUID 이름만 저장합니다. private 버킷은 5MB·image/webp·본인 폴더만 허용합니다.
3. **관련 위치:** imageUtils.js, schema.sql의 버킷·storage 정책·validate_image_reference.
4. **실험:** 확장자만 바꾼 파일, SVG/GIF/HEIC, 5MB 초과 파일을 올립니다. 정상 사진은 다운받아 WebP·크기·EXIF 제거를 확인합니다. 테스트 프로젝트에서 직접 API로 Content-Type을 거짓 신고하면 서버 내용 검증이 없다는 한계도 비교하세요.
5. **면접 설명:** “클라이언트에서 재인코딩해 EXIF와 파일 위장 위험을 줄였습니다. 다만 서버 MIME 제한은 신고값만 확인하므로 실제 서버 내용 검증은 별도 확장이 필요하다고 기록했습니다.”

## 8. Open Redirect

1. **공격 예시:** 친구에게 `/login?redirect=//evil.example` 링크를 보내 로그인 뒤 외부 사이트로 가게 합니다.
2. **방어:** 앱 경로만 허용합니다. 이중 슬래시·백슬래시·스킴·제어문자·인코딩을 거부하고 route 패턴을 확인합니다.
3. **관련 위치:** safeRedirect.js, AuthPages.jsx, Layout.jsx, safeRedirect.test.js.
4. **실험:** `//evil.example`, `/\evil.example`, `https://evil.example`, 허용되지 않은 route를 넣으면 홈으로 가야 합니다. `/board/new` 같은 정상 route는 유지되어야 합니다.
5. **면접 설명:** “문자열이 슬래시로 시작한다는 검사만으로는 부족했습니다. 위험 문자 차단과 실제 내부 라우트 allowlist를 함께 사용했습니다.”

## 9. 계정 열거

1. **공격 예시:** 여러 이메일로 로그인을 시도하며 ‘없는 계정’ 응답만 모아 가입자를 찾습니다.
2. **방어:** 로그인은 같은 오류 문구, 재설정은 이메일 존재와 무관한 안내를 사용합니다. Auth rate limit도 설정합니다.
3. **관련 위치:** AuthPages.jsx::Login/ForgotPassword, README의 Auth 설정.
4. **실험:** 존재하는 테스트 이메일과 존재하지 않는 이메일에서 문구를 비교합니다. 응답 시간·메일 여부 같은 모든 부수 채널까지 같아지는 것은 아니라는 점도 기록하세요.
5. **면접 설명:** “인증 실패 원인을 과도하게 공개하지 않았습니다. 동일한 안내와 서버 요청 제한을 함께 사용해 계정 목록 추측을 어렵게 했습니다.”

## 10. 신고 시스템을 공격 도구로 만들지 않기

1. **공격 예시:** 같은 사람이 반복 신고하거나 여러 계정이 마음에 들지 않는 글을 자동 삭제시키려 합니다.
2. **방어:** 사용자·대상별 unique, 자기 신고 차단, 이메일 인증·가입 24시간·하루 20건을 DB가 확인합니다. 세 명은 삭제가 아니라 검토 대기입니다. 관리자의 유지 결정은 이후 자동 숨김보다 우선하며 조치를 로그에 남깁니다.
3. **관련 위치:** reports 제약, validate_report, aggregate_reports, moderate_content, Admin.jsx, Board.jsx.
4. **실험:** 오래된 인증 계정 3개로 같은 글을 각각 신고합니다. 일반 계정에는 고정 검토 문구, 작성자·관리자에게는 원문이 보여야 합니다. 유지 처리 후 새 계정의 신고는 관리자 알림만 생성해야 합니다.
5. **면접 설명:** “신고 횟수는 검토를 시작하는 신호로만 사용했습니다. 콘텐츠 상태와 신고 처리 상태를 분리하고 관리자 결정을 존중해 신고가 삭제 공격으로 쓰일 위험을 줄였습니다.”

## 11. 개인정보 최소화와 삭제

1. **공격 예시:** DB가 유출되었을 때 불필요하게 복제한 이메일·생년월일·분석 원문까지 함께 노출됩니다. 입력을 URL query에 넣으면 기록·로그에도 남습니다.
2. **방어:** 이메일은 Auth만, 프로필에는 닉네임과 필수 필드만 저장합니다. 분석은 브라우저에서만 하고 제보 초안은 router state로 전달합니다. 익명 기록은 24시간, 초안은 7일 만료입니다. 계정 삭제 시 콘텐츠 유지와 전체 삭제를 고르게 합니다.
3. **관련 위치:** Check.jsx, My.jsx, Board.jsx, Privacy.jsx, schema.sql의 profiles·cleanup_anonymous_attempts·delete_my_account.
4. **실험:** 체크 입력 중 Network에 분석 원문이 전송되지 않는지 확인합니다. 제보 이동 때 주소창에 원문이 없어야 합니다. 탈퇴 두 방식에서 Auth·DB·Storage의 결과를 비교하고, 정리 작업이 실제 예약되었는지 확인하세요.
5. **면접 설명:** “보호할 데이터를 줄이는 것도 보안이라고 생각했습니다. 수집·복제·전달·보관을 각각 줄이고 사용자에게 콘텐츠 삭제 선택권을 제공했습니다.”

## 12. CSP와 보안 헤더

1. **공격 예시:** 외부 script를 삽입하거나 iframe 위에 투명 버튼을 겹쳐 클릭을 유도합니다.
2. **방어:** 자체 script만 허용하고 Supabase 연결·이미지 origin을 제한합니다. object-src none, frame-ancestors none, nosniff, Referrer-Policy, 불필요한 센서 권한 차단을 설정합니다.
3. **관련 위치:** vercel.json, styles.css, index.html.
4. **실험:** Vercel 배포 응답 헤더와 브라우저 콘솔을 봅니다. 다른 페이지에서 iframe으로 넣으면 차단되어야 합니다. CSP를 너무 엄격하게 해 정상 API·글꼴·이미지가 막히지 않는지도 확인합니다. 개발 Vite와 GitHub Pages에는 같은 헤더가 적용되지 않습니다.
5. **면접 설명:** “브라우저가 허용할 자원을 명시해 공격 표면을 줄였습니다. CSP는 최후의 방어층으로 사용하고 렌더링·권한 검사와 함께 검증했습니다.”

## 스스로 설명해 볼 질문

- RLS가 있어도 role 컬럼의 UPDATE 권한을 따로 막는 이유는 무엇인가요?
- private 버킷에서 이미 발급한 signed URL은 글을 숨기자마자 무효가 될까요?
- 클라이언트 매직 바이트 검사와 서버 검증은 어떻게 다른가요?
- metadata의 role과 DB의 role은 왜 신뢰 수준이 다를까요?
- 점수 계산을 서버로 옮기는 것만으로 해설을 본 뒤 답 변경을 막을 수 있을까요?
- 작성 화면을 닫은 뒤 localStorage의 7일 삭제는 언제 실제로 실행될까요?

정답을 외우기보다 코드를 찾아 실행하고, 막히는 지점과 남은 한계를 자신의 말로 설명해 보세요. 실제 서비스 검증은 README의 수동 체크리스트와 rls_tests.sql로 진행합니다.
