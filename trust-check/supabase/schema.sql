-- TRUST CHECK: 새 Supabase 프로젝트 SQL Editor에서 실행한다.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create or replace function public.valid_nickname(n text) returns boolean
language sql immutable set search_path = '' as $$
 select n ~ '^[가-힣A-Za-z0-9_]{2,12}$' and not (regexp_replace(lower(n),'[_[:space:]]','','g') ~ '(admin|administrator|root|system|관리자|운영자|운영진|trustcheck|트러스트체크)');
$$;
create or replace function public.valid_signals(s text[]) returns boolean
language sql immutable set search_path = '' as $$
 select s is not null and array_position(s,null) is null and s <@ array['URGENCY','FEAR','REWARD','IMPERSONATION','PERSONAL_INFO','SUSPICIOUS_LINK','APP_INSTALL','NO_SOURCE','NO_EVIDENCE','FAKE_STATS','OUTDATED','SENSATIONAL','SHARE_PRESSURE','AI_GENERATED']::text[];
$$;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 nickname text not null check(public.valid_nickname(nickname)),
 role text not null default 'user' check(role in ('user','admin')),
 privacy_agreed_at timestamptz not null, age_confirmed_at timestamptz not null,
 created_at timestamptz not null default now()
);
create unique index if not exists profiles_nickname_lower_unique on public.profiles(lower(nickname));
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.profiles where id=auth.uid() and role='admin');
$$;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if not public.valid_nickname(new.raw_user_meta_data->>'nickname') or coalesce(new.raw_user_meta_data->>'privacy_agreed','') <> 'true' or coalesce(new.raw_user_meta_data->>'age_confirmed','') <> 'true' then raise exception '닉네임과 필수 동의를 확인해 주세요.'; end if;
 -- user_metadata의 role은 사용자가 바꿀 수 있으므로 절대 읽지 않는다.
 insert into public.profiles(id,nickname,role,privacy_agreed_at,age_confirmed_at) values(new.id,new.raw_user_meta_data->>'nickname','user',now(),now());return new;
exception when unique_violation then raise exception '이미 사용 중인 닉네임입니다';
end;$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
create or replace function public.is_nickname_available(p_nickname text) returns boolean language sql stable security definer set search_path = '' as $$
 select public.valid_nickname(p_nickname) and not exists(select 1 from public.profiles where lower(nickname)=lower(p_nickname));
$$;
create table if not exists public.quiz_questions (
 id uuid primary key default gen_random_uuid(), kind text not null check(kind in ('phishing','misinfo','safe')),
 category text not null, channel text not null check(channel in ('sms','email','sns','news','messenger')),
 sender text not null, title text not null, body text not null, difficulty integer not null check(difficulty between 1 and 3)
);
create table if not exists public.quiz_answer_keys (
 question_id uuid primary key references public.quiz_questions on delete cascade,
 correct_choice text not null check(correct_choice in ('safe','danger')),
 signals text[] not null default '{}' check(public.valid_signals(signals)),
 explanation text not null, tip text not null, safe_reason text
);
create table if not exists public.quiz_attempts (
 id uuid primary key default gen_random_uuid(), user_id uuid references public.profiles on delete cascade,
 claim_token_hash text, question_count integer not null check(question_count in (10,15)),
 score integer check(score between 0 and 100), correct_count integer, grade text,
 created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '1 hour', completed_at timestamptz,
 check(user_id is not null or claim_token_hash is not null)
);
create table if not exists public.quiz_attempt_answers (
 attempt_id uuid references public.quiz_attempts on delete cascade, question_id uuid references public.quiz_questions,
 position integer not null, choice text check(choice in ('safe','danger','unknown')), is_correct boolean, answered_at timestamptz,
 primary key(attempt_id,question_id)
);
create table if not exists public.posts (
 id uuid primary key default gen_random_uuid(),user_id uuid references public.profiles on delete set null,
 title text not null check(char_length(btrim(title)) between 2 and 100),content text not null check(char_length(btrim(content)) between 10 and 5000),
 category text not null check(category in ('phishing','smishing','misinfo','ai','account','other')),
 status text not null default 'visible' check(status in ('visible','under_review','hidden','deleted')),
 report_count integer not null default 0, comment_count integer not null default 0, moderation_kept boolean not null default false,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table if not exists public.post_images (
 id uuid primary key default gen_random_uuid(),post_id uuid not null references public.posts on delete cascade,path text not null unique
);
create table if not exists public.comments (
 id uuid primary key default gen_random_uuid(),post_id uuid not null references public.posts on delete cascade,user_id uuid references public.profiles on delete set null,
 content text not null check(char_length(btrim(content)) between 1 and 500),
 status text not null default 'visible' check(status in ('visible','under_review','hidden','deleted')),
 report_count integer not null default 0,moderation_kept boolean not null default false,created_at timestamptz not null default now()
);
create table if not exists public.reports (
 id uuid primary key default gen_random_uuid(),reporter_id uuid not null references public.profiles on delete cascade,
 target_type text not null check(target_type in ('post','comment')),target_id uuid not null,
 reason text not null check(reason in ('misinfo','link','phishing','spam','personal','inappropriate','other')),
 description text not null default '' check(char_length(description)<=300),
 status text not null default 'pending' check(status in ('pending','resolved','dismissed')),created_at timestamptz not null default now(),
 check(reason<>'other' or char_length(btrim(description))>0),unique(reporter_id,target_type,target_id)
);
create table if not exists public.moderation_logs (
 id uuid primary key default gen_random_uuid(),admin_id uuid references public.profiles on delete set null,
 target_type text not null check(target_type in ('post','comment')),target_id uuid not null,
 action text not null check(action in ('keep','hide','delete')),reason text not null check(char_length(btrim(reason)) between 1 and 300),created_at timestamptz not null default now()
);
create index if not exists posts_status_category_created on public.posts(status,category,created_at desc);
create index if not exists posts_user on public.posts(user_id);
create index if not exists comments_post_created on public.comments(post_id,created_at);
create index if not exists reports_target on public.reports(target_type,target_id);
create index if not exists reports_status on public.reports(status);
create index if not exists quiz_attempts_user_created on public.quiz_attempts(user_id,created_at desc);

-- 모든 테이블에 RLS를 적용하고 뒤에서 컬럼 권한도 제한한다.
alter table public.profiles enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_answer_keys enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_attempt_answers enable row level security;
alter table public.posts enable row level security;
alter table public.post_images enable row level security;
alter table public.comments enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_logs enable row level security;
create policy profiles_own_read on public.profiles for select using(id=auth.uid() or public.is_admin());
create policy profiles_own_update on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy questions_public on public.quiz_questions for select using(true);
create policy attempts_own on public.quiz_attempts for select to authenticated using(user_id=auth.uid());
create policy answers_own on public.quiz_attempt_answers for select to authenticated using(exists(select 1 from public.quiz_attempts a where a.id=attempt_id and a.user_id=auth.uid()));
create policy posts_read on public.posts for select using(status='visible' or (user_id=auth.uid() and status<>'deleted') or public.is_admin());
create policy posts_insert on public.posts for insert to authenticated with check(user_id=auth.uid() and status='visible' and report_count=0 and comment_count=0 and not moderation_kept);
create policy posts_update on public.posts for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy images_read on public.post_images for select using(exists(select 1 from public.posts p where p.id=post_id));
create policy images_insert on public.post_images for insert to authenticated with check(exists(select 1 from public.posts p where p.id=post_id and p.user_id=auth.uid()) and split_part(path,'/',1)=auth.uid()::text);
create policy images_delete on public.post_images for delete to authenticated using(exists(select 1 from public.posts p where p.id=post_id and p.user_id=auth.uid()));
create policy comments_read on public.comments for select using((status='visible' and exists(select 1 from public.posts p where p.id=post_id and p.status='visible')) or (user_id=auth.uid() and status<>'deleted') or public.is_admin());
create policy comments_insert on public.comments for insert to authenticated with check(user_id=auth.uid() and status='visible' and report_count=0 and not moderation_kept and exists(select 1 from public.posts p where p.id=post_id and p.status='visible'));
create policy reports_read on public.reports for select to authenticated using(reporter_id=auth.uid() or public.is_admin());
create policy reports_insert on public.reports for insert to authenticated with check(reporter_id=auth.uid() and status='pending');
create policy logs_admin on public.moderation_logs for select to authenticated using(public.is_admin());

-- 공개용 뷰는 필요한 열만 의도적으로 공개한다. 역할·동의 시각은 포함하지 않는다.
create or replace view public.public_profiles as select id,nickname,created_at from public.profiles;
-- 검토 중인 원문은 RLS로 보호하고 목록용 고정 문구만 공개한다.
create or replace view public.review_placeholders as select id,'신고되어 검토 중인 게시물입니다'::text as title,category,created_at,comment_count from public.posts where status='under_review';

-- 글과 이미지 참조를 한 트랜잭션에서 저장한다. 호출자의 RLS와 권한이 적용된다.
create or replace function public.create_post(p_title text,p_content text,p_category text,p_image_paths text[]) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid; p text;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.';end if;
 if coalesce(cardinality(p_image_paths),0)>4 then raise exception '이미지는 최대 4장입니다.';end if;
 foreach p in array coalesce(p_image_paths,'{}') loop
  if p !~ ('^'||auth.uid()::text||'/[0-9a-f-]{36}\.webp$') or not exists(select 1 from storage.objects o where o.bucket_id='report-images' and o.name=p) then raise exception '이미지 경로를 확인해 주세요.';end if;
 end loop;
 insert into public.posts(user_id,title,content,category) values(auth.uid(),btrim(p_title),btrim(p_content),p_category) returning id into v_id;
 insert into public.post_images(post_id,path) select v_id,unnest(coalesce(p_image_paths,'{}'));return v_id;
end;$$;
create or replace function public.edit_post(p_id uuid,p_title text,p_content text,p_category text) returns void language plpgsql security invoker set search_path = '' as $$
begin
 update public.posts set title=btrim(p_title),content=btrim(p_content),category=p_category where id=p_id and user_id=auth.uid();if not found then raise exception '수정할 권한이 없습니다.';end if;
end;$$;
create or replace function public.stamp_post() returns trigger language plpgsql set search_path = '' as $$begin new.updated_at=now();return new;end;$$;
create trigger posts_stamp before update of title,content,category on public.posts for each row execute function public.stamp_post();

-- 프로필 행을 잠가 동시에 요청해도 작성 속도 제한을 넘지 못하게 한다.
create or replace function public.check_write_rate() returns trigger language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
 if auth.uid() is null or new.user_id is distinct from auth.uid() then raise exception '로그인이 필요합니다.';end if;
 perform 1 from public.profiles where id=auth.uid() for update;
 if tg_table_name='posts' then select count(*) into n from public.posts where user_id=auth.uid() and created_at>now()-interval '1 minute';if n>=3 then raise exception '게시물은 1분에 3개까지 작성할 수 있습니다.';end if;
 else select count(*) into n from public.comments where user_id=auth.uid() and created_at>now()-interval '1 minute';if n>=10 then raise exception '댓글은 1분에 10개까지 작성할 수 있습니다.';end if;end if;return new;
end;$$;
create trigger posts_rate before insert on public.posts for each row execute function public.check_write_rate();
create trigger comments_rate before insert on public.comments for each row execute function public.check_write_rate();
create or replace function public.update_comment_count() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_post uuid;
begin
 if tg_op='DELETE' then v_post=old.post_id;else v_post=new.post_id;end if;
 update public.posts set comment_count=(select count(*) from public.comments where post_id=v_post and status='visible') where id=v_post;return null;
end;$$;
create trigger comments_count after insert or update or delete on public.comments for each row execute function public.update_comment_count();

create or replace function public.search_posts(p_query text default '',p_category text default '',p_sort text default 'latest',p_page integer default 1) returns setof public.posts
language plpgsql stable security invoker set search_path = '' as $$
declare q text;
begin
 if char_length(coalesce(p_query,''))>50 or p_sort not in ('latest','popular') or p_page<1 then raise exception '검색 조건을 확인해 주세요.';end if;
 q=replace(replace(replace(coalesce(p_query,''),E'\\',E'\\\\'),'%',E'\\%'),'_',E'\\_');
 return query with allowed as (
 select p.* from public.posts p where p.status in ('visible','under_review') and (coalesce(p_category,'')='' or p.category=p_category) and (p.title ilike '%'||q||'%' escape E'\\' or p.content ilike '%'||q||'%' escape E'\\')
 union all
 select r.id,null::uuid,r.title,''::text,r.category,'under_review'::text,0,r.comment_count,false,r.created_at,r.created_at from public.review_placeholders r
 where q='' and (coalesce(p_category,'')='' or r.category=p_category) and not exists(select 1 from public.posts p where p.id=r.id)
 ) select a.* from allowed a order by case when p_sort='popular' then a.comment_count end desc,a.created_at desc limit 20 offset (p_page-1)*20;
end;$$;

create or replace function public.validate_report() returns trigger language plpgsql security definer set search_path = '' as $$
declare owner_id uuid; target_status text; n integer; min_age constant interval := interval '24 hours'; daily_limit constant integer := 20;
begin
 if auth.uid() is null or new.reporter_id is distinct from auth.uid() then raise exception '로그인이 필요합니다.';end if;
 perform 1 from public.profiles where id=auth.uid() for update;
 if not exists(select 1 from auth.users u join public.profiles p on p.id=u.id where u.id=auth.uid() and u.email_confirmed_at is not null and p.created_at<=now()-min_age) then raise exception '이메일 인증 후 가입한 지 24시간이 지난 계정만 신고할 수 있습니다.';end if;
 select count(*) into n from public.reports where reporter_id=auth.uid() and created_at>=date_trunc('day',now());if n>=daily_limit then raise exception '하루 신고 횟수를 초과했습니다.';end if;
 if new.target_type='post' then select user_id,status into owner_id,target_status from public.posts where id=new.target_id for update;
 else select user_id,status into owner_id,target_status from public.comments where id=new.target_id for update;end if;
 if not found or target_status not in ('visible','under_review') then raise exception '신고할 대상을 확인해 주세요.';end if;
 if owner_id=auth.uid() then raise exception '자신의 글은 신고할 수 없습니다.';end if;return new;
end;$$;
create trigger reports_validate before insert on public.reports for each row execute function public.validate_report();
create or replace function public.aggregate_reports() returns trigger language plpgsql security definer set search_path = '' as $$
declare n integer; v_type text; v_id uuid;
begin
 if tg_op='DELETE' then v_type=old.target_type;v_id=old.target_id;else v_type=new.target_type;v_id=new.target_id;end if;
 select count(distinct reporter_id) into n from public.reports where target_type=v_type and target_id=v_id and status='pending';
 if v_type='post' then update public.posts set report_count=n,status=case when n>=3 and not moderation_kept and status='visible' then 'under_review' else status end where id=v_id;
 else update public.comments set report_count=n,status=case when n>=3 and not moderation_kept and status='visible' then 'under_review' else status end where id=v_id;end if;return null;
end;$$;
create trigger reports_aggregate after insert or update or delete on public.reports for each row execute function public.aggregate_reports();
create or replace function public.delete_content(p_type text,p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.';end if;
 if p_type='post' then update public.posts set status='deleted' where id=p_id and user_id=auth.uid();
 elsif p_type='comment' then update public.comments set status='deleted' where id=p_id and user_id=auth.uid();else raise exception '잘못된 대상입니다.';end if;
 if not found then raise exception '삭제할 권한이 없습니다.';end if;
end;$$;
create or replace function public.moderate_content(p_type text,p_id uuid,p_action text,p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare s text;
begin
 if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다.';end if;
 if p_action not in ('keep','hide','delete') or p_type not in ('post','comment') then raise exception '잘못된 조치입니다.';end if;
 s=case p_action when 'keep' then 'visible' when 'hide' then 'hidden' else 'deleted' end;
 if p_type='post' then update public.posts set status=s,moderation_kept=(p_action='keep'),report_count=0 where id=p_id;
 else update public.comments set status=s,moderation_kept=(p_action='keep'),report_count=0 where id=p_id;end if;
 if not found then raise exception '대상이 없습니다.';end if;
 update public.reports set status=case when p_action='keep' then 'dismissed' else 'resolved' end where target_type=p_type and target_id=p_id and status='pending';
 insert into public.moderation_logs(admin_id,target_type,target_id,action,reason) values(auth.uid(),p_type,p_id,p_action,btrim(p_reason));
end;$$;

-- 내부 출제 함수: 실행 권한을 공개하지 않는다. 직전 회차를 뒤로 미룬다.
create or replace function public.get_quiz_set(p_count integer) returns setof public.quiz_questions language sql volatile security definer set search_path = '' as $$
 with previous as (select aa.question_id from public.quiz_attempt_answers aa where aa.attempt_id=(select a.id from public.quiz_attempts a where a.user_id=auth.uid() order by a.created_at desc limit 1)),
 ranked as (select q.*,row_number() over(partition by q.kind order by (q.id in (select question_id from previous)),random()) as rn from public.quiz_questions q),
 chosen as (select * from ranked where rn<=case kind when 'safe' then greatest(2,round(p_count*0.2)::int) when 'misinfo' then round(p_count*0.3)::int else p_count-greatest(2,round(p_count*0.2)::int)-round(p_count*0.3)::int end)
 select id,kind,category,channel,sender,title,body,difficulty from chosen order by row_number() over(partition by category order by random()),random();
$$;
create or replace function public.start_quiz_attempt(p_count integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare attempt uuid; token text; questions jsonb; n integer;
begin
 if p_count not in (10,15) then raise exception '10문제 또는 15문제를 선택해 주세요.';end if;
 -- 익명은 IP를 DB에서 신뢰할 수 없다. 전체 상한은 비용 완화일 뿐 사용자별 제한이 아니다.
 perform pg_catalog.pg_advisory_xact_lock(7012026);
 select count(*) into n from public.quiz_attempts where created_at>now()-interval '1 hour' and (case when auth.uid() is null then user_id is null else user_id=auth.uid() end);
 if n >= (case when auth.uid() is null then 500 else 10 end) then raise exception '응시 요청이 많습니다. 잠시 후 다시 시도해 주세요.';end if;
 -- safe 분류는 정답 자체를 알려주므로 출제 응답에서는 화면 라벨용 분류로 바꾼다.
 select jsonb_agg(to_jsonb(q)||jsonb_build_object('kind',case when q.kind='safe' then case when q.category in ('건강정보','정보 시점') then 'misinfo' else 'phishing' end else q.kind end)) into questions from public.get_quiz_set(p_count) q;
 if jsonb_array_length(coalesce(questions,'[]'))<>p_count then raise exception '문제 데이터가 부족합니다. seed.sql을 확인해 주세요.';end if;
 if auth.uid() is null then token=encode(extensions.gen_random_bytes(32),'hex');end if;
 insert into public.quiz_attempts(user_id,claim_token_hash,question_count) values(auth.uid(),case when token is not null then encode(extensions.digest(token,'sha256'),'hex') end,p_count) returning id into attempt;
 insert into public.quiz_attempt_answers(attempt_id,question_id,position) select attempt,(v->>'id')::uuid,ord::integer from jsonb_array_elements(questions) with ordinality as t(v,ord);
 return jsonb_build_object('attempt_id',attempt,'questions',questions,'claim_token',token);
end;$$;
create or replace function public.authorize_attempt(p_id uuid,p_token text) returns public.quiz_attempts language plpgsql security definer set search_path = '' as $$
declare a public.quiz_attempts;
begin
 select * into a from public.quiz_attempts where id=p_id for update;
 if not found then raise exception '응시 기록을 찾을 수 없습니다.';end if;
 if a.user_id is not null then if auth.uid() is distinct from a.user_id then raise exception '본인 기록만 확인할 수 있습니다.';end if;
 else if p_token is null or a.claim_token_hash is distinct from encode(extensions.digest(p_token,'sha256'),'hex') then raise exception '응시 확인 정보가 일치하지 않습니다.';end if;end if;
 return a;
end;$$;
create or replace function public.check_answer(p_attempt_id uuid,p_question_id uuid,p_choice text,p_claim_token text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.quiz_attempts; answer public.quiz_attempt_answers; k public.quiz_answer_keys;
begin
 a=public.authorize_attempt(p_attempt_id,p_claim_token);
 select * into answer from public.quiz_attempt_answers where attempt_id=a.id and question_id=p_question_id for update;
 if not found then raise exception '출제된 문제가 아닙니다.';end if;
 if p_choice not in ('safe','danger','unknown') or p_choice is null then raise exception '선택지를 확인해 주세요.';end if;
 select * into k from public.quiz_answer_keys where question_id=p_question_id;
 if answer.choice is null then
  if a.completed_at is not null or a.expires_at<now() then raise exception '완료되었거나 만료된 응시입니다.';end if;
  update public.quiz_attempt_answers set choice=p_choice,is_correct=(p_choice=k.correct_choice),answered_at=now() where attempt_id=a.id and question_id=p_question_id returning * into answer;
 end if;
 -- 이미 기록한 답은 갱신하지 않고 원래 선택의 결과를 돌려준다.
 return jsonb_build_object('choice',answer.choice,'is_correct',answer.is_correct,'correct_choice',k.correct_choice,'signals',k.signals,'explanation',k.explanation,'tip',k.tip,'safe_reason',k.safe_reason);
end;$$;
create or replace function public.finish_quiz_attempt(p_attempt_id uuid,p_claim_token text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.quiz_attempts;n integer;s integer;g text;
begin
 a=public.authorize_attempt(p_attempt_id,p_claim_token);
 if a.completed_at is null then
  select count(*) into n from public.quiz_attempt_answers where attempt_id=a.id and is_correct=true;
  s=round(n::numeric/a.question_count*100)::integer;
  g=case when s>=90 then '🛡️ 사이버 보안 탐정' when s>=70 then '🔐 보안 실천가' when s>=50 then '👀 정보 확인 연습생' else '🚨 주의가 필요해요' end;
  update public.quiz_attempts set score=s,correct_count=n,grade=g,completed_at=now() where id=a.id returning * into a;
 end if;return jsonb_build_object('attempt_id',a.id,'score',a.score,'correct_count',a.correct_count,'question_count',a.question_count,'grade',a.grade);
end;$$;
create or replace function public.get_attempt_result(p_attempt_id uuid,p_claim_token text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.quiz_attempts; rows jsonb;
begin
 a=public.authorize_attempt(p_attempt_id,p_claim_token);
 if a.completed_at is null then raise exception '먼저 퀴즈를 완료해 주세요.';end if;
 select jsonb_agg(jsonb_build_object('question',to_jsonb(q),'choice',aa.choice,'is_correct',coalesce(aa.is_correct,false),'correct_choice',k.correct_choice,'signals',k.signals,'explanation',k.explanation,'tip',k.tip,'safe_reason',k.safe_reason) order by aa.position) into rows
 from public.quiz_attempt_answers aa join public.quiz_questions q on q.id=aa.question_id join public.quiz_answer_keys k on k.question_id=q.id where aa.attempt_id=a.id;
 return jsonb_build_object('id',a.id,'user_id',a.user_id,'score',a.score,'correct_count',a.correct_count,'question_count',a.question_count,'grade',a.grade,'completed_at',a.completed_at,'answers',rows);
end;$$;
create or replace function public.claim_quiz_attempt(p_attempt_id uuid,p_claim_token text) returns void language plpgsql security definer set search_path = '' as $$
declare a public.quiz_attempts;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.';end if;
 a=public.authorize_attempt(p_attempt_id,p_claim_token);
 if a.user_id is not null or a.completed_at is null or a.completed_at<now()-interval '24 hours' then raise exception '연결할 수 있는 기록이 아닙니다.';end if;
 update public.quiz_attempts set user_id=auth.uid(),claim_token_hash=null where id=a.id;
end;$$;
create or replace function public.get_my_stats() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.';end if;
 with attempts as (select * from public.quiz_attempts where user_id=auth.uid() and completed_at is not null),
 answered as (select aa.*,q.category,k.signals from public.quiz_attempt_answers aa join attempts a on a.id=aa.attempt_id join public.quiz_questions q on q.id=aa.question_id join public.quiz_answer_keys k on k.question_id=q.id),
 cats as (select category as key,count(*) as total,count(*) filter(where is_correct) as correct,count(*) filter(where choice='unknown') as unknown from answered group by category),
 sigs as (select signal as key,count(*) as total,count(*) filter(where is_correct) as correct,count(*) filter(where choice='unknown') as unknown from answered cross join lateral unnest(signals) signal group by signal)
 select jsonb_build_object('count',(select count(*) from attempts),'average',(select round(avg(score)) from attempts),'best',(select max(score) from attempts),
 'recent',coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at desc) from (select id,score,grade,created_at from attempts order by created_at desc limit 10)t),'[]'),
 'categories',coalesce((select jsonb_agg(to_jsonb(c)) from cats c),'[]'),'signals',coalesce((select jsonb_agg(to_jsonb(s)) from sigs s),'[]'),
 'unknown',(select count(*) from answered where choice='unknown')) into result;return result;
end;$$;
create or replace function public.delete_my_account(p_delete_content boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null or not exists(select 1 from auth.users where id=auth.uid() and last_sign_in_at>now()-interval '5 minutes') then raise exception '비밀번호로 다시 로그인한 뒤 5분 안에 진행해 주세요.';end if;
 if p_delete_content then
  -- Storage API로 실제 파일을 먼저 지워야 한다. SQL로 객체 행만 삭제하지 않는다.
  if exists(select 1 from storage.objects where bucket_id='report-images' and split_part(name,'/',1)=auth.uid()::text) then raise exception '남은 이미지 파일을 먼저 삭제해 주세요.';end if;
  -- 실제 콘텐츠 삭제로 대상이 없어질 신고는 처리 완료로 남겨 대기열의 고아 신고를 막는다.
  update public.reports r set status='resolved' where r.status='pending' and (
   (r.target_type='post' and r.target_id in (select id from public.posts where user_id=auth.uid())) or
   (r.target_type='comment' and r.target_id in (select c.id from public.comments c where c.user_id=auth.uid() or c.post_id in (select id from public.posts where user_id=auth.uid())))
  );
  delete from public.comments where user_id=auth.uid();delete from public.posts where user_id=auth.uid();
 end if;
 delete from auth.users where id=auth.uid();
end;$$;
-- 익명은 완료 시점 기준 24시간, 미완료는 생성 기준 24시간 보관.
create or replace function public.cleanup_anonymous_attempts() returns bigint language plpgsql security definer set search_path = '' as $$
declare n bigint;begin delete from public.quiz_attempts where user_id is null and coalesce(completed_at,created_at)<now()-interval '24 hours';get diagnostics n=row_count;return n;end;$$;

-- private 버킷. Content-Type은 사용자 신고값이므로 서버 내용 검증과 같지 않다.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('report-images','report-images',false,5242880,array['image/webp']) on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/webp'];
create policy report_images_read on storage.objects for select to anon,authenticated using(bucket_id='report-images' and (split_part(name,'/',1)=auth.uid()::text or public.is_admin() or exists(select 1 from public.post_images i join public.posts p on p.id=i.post_id where i.path=name and p.status='visible')));
create policy report_images_upload on storage.objects for insert to authenticated with check(bucket_id='report-images' and split_part(name,'/',1)=auth.uid()::text and name ~ ('^'||auth.uid()::text||'/[0-9a-f-]{36}\.webp$'));
create policy report_images_delete on storage.objects for delete to authenticated using(bucket_id='report-images' and split_part(name,'/',1)=auth.uid()::text);

-- 기본 Supabase GRANT를 명시적으로 지운 뒤 필요한 칸만 연다.
revoke all on all tables in schema public from anon,authenticated;
grant usage on schema public to anon,authenticated;
grant select on public.public_profiles,public.review_placeholders,public.posts,public.post_images,public.comments to anon,authenticated;
grant select on public.profiles,public.quiz_attempts,public.quiz_attempt_answers,public.reports,public.moderation_logs to authenticated;
grant update(nickname) on public.profiles to authenticated;
grant insert(user_id,title,content,category) on public.posts to authenticated;
grant update(title,content,category) on public.posts to authenticated;
grant insert(post_id,path) on public.post_images to authenticated;
grant delete on public.post_images to authenticated;
grant insert(post_id,user_id,content) on public.comments to authenticated;
grant insert(reporter_id,target_type,target_id,reason,description) on public.reports to authenticated;
-- 정답 키, 점수, 선택 기록에 클라이언트 직접 쓰기 권한이 없다.
revoke execute on all functions in schema public from public,anon,authenticated;
grant execute on function public.valid_nickname(text),public.valid_signals(text[]),public.is_admin(),public.is_nickname_available(text) to anon,authenticated;
grant execute on function public.start_quiz_attempt(integer),public.check_answer(uuid,uuid,text,text),public.finish_quiz_attempt(uuid,text),public.get_attempt_result(uuid,text) to anon,authenticated;
grant execute on function public.search_posts(text,text,text,integer) to anon,authenticated;
grant execute on function public.create_post(text,text,text,text[]),public.edit_post(uuid,text,text,text),public.delete_content(text,uuid),public.moderate_content(text,uuid,text,text),public.claim_quiz_attempt(uuid,text),public.get_my_stats(),public.delete_my_account(boolean) to authenticated;
-- get_quiz_set / authorize_attempt / cleanup은 소유자만 실행한다.

-- invoker RPC 외에 REST 직접 요청도 동일한 이미지 개수·소유 경로 제약을 받는다.
create or replace function public.validate_image_reference() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
 perform 1 from public.posts where id=new.post_id and user_id=auth.uid() for update;
 if not found then raise exception '본인 게시물에만 이미지를 첨부할 수 있습니다.';end if;
 if (select count(*) from public.post_images where post_id=new.post_id)>=4 then raise exception '이미지는 최대 4장입니다.';end if;
 if new.path !~ ('^'||auth.uid()::text||'/[0-9a-f-]{36}\.webp$') or not exists(select 1 from storage.objects where bucket_id='report-images' and name=new.path) then raise exception '업로드한 이미지 경로를 확인해 주세요.';end if;return new;
end;$$;
revoke execute on function public.validate_image_reference() from public,anon,authenticated;
create trigger images_validate before insert on public.post_images for each row execute function public.validate_image_reference();
create or replace function public.save_post_edit(p_id uuid,p_title text,p_content text,p_category text,p_image_paths text[]) returns void language plpgsql security invoker set search_path = '' as $$
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.';end if;
 if coalesce(cardinality(p_image_paths),0)>4 then raise exception '이미지는 최대 4장입니다.';end if;
 perform public.edit_post(p_id,p_title,p_content,p_category);
 delete from public.post_images where post_id=p_id;
 insert into public.post_images(post_id,path) select p_id,unnest(coalesce(p_image_paths,'{}'));
end;$$;
revoke execute on function public.save_post_edit(uuid,text,text,text,text[]) from public,anon,authenticated;
grant execute on function public.save_post_edit(uuid,text,text,text,text[]) to authenticated;
-- 댓글 역시 원문을 내보내지 않고 검토 상태만 표시한다.
create or replace view public.review_comment_placeholders as select c.id,c.post_id,'신고되어 검토 중인 댓글입니다.'::text as content,c.created_at from public.comments c join public.posts p on p.id=c.post_id where c.status='under_review' and p.status='visible';
revoke all on public.review_comment_placeholders from public,anon,authenticated;
grant select on public.review_comment_placeholders to anon,authenticated;

-- pg_cron 확장을 대시보드에서 켠 경우 자동 등록한다. 없으면 README의 수동 SQL 사용.
do $schedule$
begin
 if exists(select 1 from pg_catalog.pg_extension where extname='pg_cron') then
  perform cron.schedule('trust-check-anonymous-cleanup','0 * * * *','select public.cleanup_anonymous_attempts()');
 end if;
end;
$schedule$;
