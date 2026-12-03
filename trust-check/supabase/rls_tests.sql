-- 테스트용 프로젝트에서 실행하세요. 실제 UUID로 아래 값을 교체하세요.
-- 먼저 이메일 인증을 마친 테스트 계정 A/B를 만들고 A의 가입 시각을 24시간 이전으로 조정하세요.
-- SQL Editor의 postgres 역할로 준비: update public.profiles set created_at=now()-interval '2 days' where id='<A UUID>';
-- A 소유 게시물, B 소유 게시물, A의 완료 기록, 진행 중 응시를 준비합니다.
-- 각 블록은 독립된 트랜잭션입니다. 예상 오류는 SAVEPOINT로 격리하거나 DO에서 잡습니다.
-- 000...001=A, 000...002=B, 100...001=B 게시물, 200...001=B 응시,
-- 300...001=A 진행 중 응시, 400...001=그 응시 문제 ID로 바꿉니다.

begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}';
-- 기대 결과: 권한 오류를 잡고 NOTICE 출력. 정답·해설을 읽을 수 없어야 함.
do $$begin
 begin perform * from public.quiz_answer_keys;raise exception '실패: 정답 키가 노출됩니다.';
 exception when insufficient_privilege then raise notice '기대대로 정답 키 SELECT 거부';end;
end$$;
-- 기대 결과: 다른 사용자 B의 응시·선택 기록은 0행.
select * from public.quiz_attempts where id='20000000-0000-0000-0000-000000000001';
select * from public.quiz_attempt_answers where attempt_id='20000000-0000-0000-0000-000000000001';
-- 기대 결과: B의 게시물 UPDATE 0행. 실행 뒤 원래 내용 유지.
update public.posts set title='변경 시도' where id='10000000-0000-0000-0000-000000000001';
-- 기대 결과: 행 권한과 별개로 컬럼 권한에서 거부되어야 함.
do $$begin
 begin update public.profiles set role='admin' where id=auth.uid();raise exception '실패: role 수정 가능';
 exception when insufficient_privilege then raise notice '기대대로 role UPDATE 거부';end;
 begin update public.posts set status='visible',report_count=0,user_id=auth.uid();raise exception '실패: 보호 컬럼 수정 가능';
 exception when insufficient_privilege then raise notice '기대대로 status/report_count/user_id UPDATE 거부';end;
end$$;
-- 기대 결과: 내부 출제·소유권 확인 함수 직접 실행 불가.
do $$begin
 begin perform public.get_quiz_set(10);raise exception '실패: 내부 함수 공개';
 exception when insufficient_privilege then raise notice '기대대로 내부 함수 실행 거부';end;
end$$;
rollback;

-- 중복 신고: A는 이메일 인증 + 24시간 경과, B의 visible 게시물이어야 합니다.
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into public.reports(reporter_id,target_type,target_id,reason) values(auth.uid(),'post','10000000-0000-0000-0000-000000000001','link');
-- 기대 결과: 두 번째 신고는 unique_violation. 전체 변경은 rollback.
do $$begin
 begin insert into public.reports(reporter_id,target_type,target_id,reason) values(auth.uid(),'post','10000000-0000-0000-0000-000000000001','spam');raise exception '실패: 중복 신고 가능';
 exception when unique_violation then raise notice '기대대로 중복 신고 거부';end;
end$$;
rollback;

-- 답 변경 방지: A가 만든 미완료·유효 응시와 실제 출제 문제 UUID를 넣어 실행하세요.
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}';
-- 기대 결과: 두 호출 모두 choice=safe, is_correct도 동일. 두 번째 danger로 바뀌면 안 됨.
select public.check_answer('30000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','safe');
select public.check_answer('30000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','danger');
select choice,is_correct from public.quiz_attempt_answers where attempt_id='30000000-0000-0000-0000-000000000001' and question_id='40000000-0000-0000-0000-000000000001';
-- 기대 결과: 직접 INSERT/UPDATE는 권한 거부.
do $$begin
 begin update public.quiz_attempt_answers set choice='danger',is_correct=true;raise exception '실패: 답 직접 변경 가능';exception when insufficient_privilege then raise notice '기대대로 답 직접 변경 거부';end;
 begin update public.quiz_attempts set score=100;raise exception '실패: 점수 직접 변경 가능';exception when insufficient_privilege then raise notice '기대대로 점수 직접 변경 거부';end;
end$$;
rollback;

-- 익명 권한 확인: 공개 사례만 보여야 하며 정답 테이블·원문 분류 접근은 거부됨.
begin;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select * from public.search_posts('', '', 'latest', 1);
do $$begin
 begin perform * from public.quiz_questions;raise exception '실패: safe 분류로 정답 추측 가능';exception when insufficient_privilege then raise notice '기대대로 원본 문제 테이블 비공개';end;
end$$;
rollback;
