import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase, rpc, query, configured } from "../lib/supabaseClient";
import { CATEGORIES, REASONS, STATUS } from "../lib/community";
import { defangText } from "../lib/defang";
import { hasPersonalInfo, validatePost } from "../lib/validators";
import { uploadImages, removeImages, signedImages } from "../lib/imageUtils";
import {
  PageHeading,
  Loading,
  ErrorBox,
  Empty,
  Notice,
  Modal,
  Field,
  useAsync,
  useToast,
  dateText,
} from "../components/UI";
import Icon from "../components/Icon";
async function namesFor(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return {};
  const data = await query((s) =>
    s.from("public_profiles").select("id,nickname").in("id", unique),
  );
  return Object.fromEntries(data.map((v) => [v.id, v.nickname]));
}
async function imagesForPosts(ids) {
  if (!ids.length) return {};
  const rows = await query((s) =>
    s.from("post_images").select("post_id,path").in("post_id", ids),
  );
  const signed = await signedImages(rows.map((v) => v.path));
  return Object.fromEntries(
    rows.map((v) => [
      v.post_id,
      signed.find((s) => s.path === v.path)?.signedUrl,
    ]),
  );
}
export function Board() {
  const [search, setSearch] = useState(""),
    [filters, setFilters] = useState({
      p_query: "",
      p_category: "",
      p_sort: "latest",
      p_page: 1,
    });
  const { user } = useAuth();
  const data = useAsync(async () => {
    const posts = await rpc("search_posts", filters);
    const [names, images] = await Promise.all([
      namesFor(posts.map((p) => p.user_id)),
      imagesForPosts(
        posts.filter((p) => p.status === "visible").map((p) => p.id),
      ),
    ]);
    return { posts, names, images };
  }, [filters]);
  return (
    <div className="container">
      <PageHeading
        eyebrow="SECURITY COMMUNITY"
        title="함께 나누면, 더 안전해져요"
      >
        일상에서 만난 위험 신호와 정보 확인 경험을 공유해 주세요.
      </PageHeading>
      <Notice>
        개인정보를 가리고, 확인하지 않은 내용을 사실처럼 단정하지 마세요. 본문
        속 주소는 클릭할 수 없도록 표시됩니다.
      </Notice>
      <div className="board-toolbar">
        <form
          className="search-form"
          onSubmit={(e) => {
            e.preventDefault();
            setFilters((v) => ({ ...v, p_query: search, p_page: 1 }));
          }}
        >
          <label className="sr-only" htmlFor="board-search">
            제목과 내용 검색
          </label>
          <input
            id="board-search"
            maxLength={50}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="어떤 사례가 궁금하세요?"
          />
          <button className="button secondary" aria-label="검색">
            <Icon name="search" size={20} />
          </button>
        </form>
        <Link
          className="button"
          to={user ? "/board/new" : "/login?redirect=/board/new"}
        >
          사례 공유하기
        </Link>
      </div>
      <div className="category-toolbar">
        <div className="chip-row">
          {[["", "전체"], ...Object.entries(CATEGORIES)].map(
            ([code, label]) => (
              <button
                key={code}
                className={
                  "chip " + (filters.p_category === code ? "active" : "")
                }
                onClick={() =>
                  setFilters((v) => ({ ...v, p_category: code, p_page: 1 }))
                }
              >
                {label}
              </button>
            ),
          )}
        </div>
        <label className="sort-select">
          <span className="sr-only">정렬</span>
          <select
            value={filters.p_sort}
            onChange={(e) =>
              setFilters((v) => ({ ...v, p_sort: e.target.value, p_page: 1 }))
            }
          >
            <option value="latest">최신순</option>
            <option value="popular">인기순</option>
          </select>
        </label>
      </div>
      {data.loading ? (
        <Loading />
      ) : data.error ? (
        <ErrorBox error={data.error} retry={data.reload} />
      ) : !data.data.posts.length ? (
        <Empty>
          {filters.p_query
            ? "검색 결과가 없습니다."
            : "아직 공유된 사례가 없습니다."}
        </Empty>
      ) : (
        <div className="board-list">
          {data.data.posts.map((p) => (
            <Link key={p.id} className="board-item" to={"/board/" + p.id}>
              <div className="board-item-content">
                <span className={"badge " + p.category}>
                  {CATEGORIES[p.category]}
                </span>
                {p.status !== "visible" && (
                  <span className="badge neutral">{STATUS[p.status]}</span>
                )}
                <h2>{p.title}</h2>
                <p>
                  {p.status === "under_review"
                    ? "신고되어 검토 중인 게시물입니다."
                    : defangText(p.content.slice(0, 130))}
                </p>
                <div className="post-meta">
                  <span>{data.data.names[p.user_id] || "탈퇴한 사용자"}</span>
                  <span>{dateText(p.created_at)}</span>
                  <span>댓글 {p.comment_count}</span>
                </div>
              </div>
              {data.data.images[p.id] && (
                <img
                  className="board-thumbnail"
                  src={data.data.images[p.id]}
                  alt="첨부 사례 이미지"
                  loading="lazy"
                />
              )}
            </Link>
          ))}
        </div>
      )}
      <div className="pagination">
        <button
          className="button secondary"
          disabled={filters.p_page <= 1 || data.loading}
          onClick={() => setFilters((v) => ({ ...v, p_page: v.p_page - 1 }))}
        >
          이전
        </button>
        <span aria-live="polite">{filters.p_page} 페이지</span>
        <button
          className="button secondary"
          disabled={data.loading || !data.data || data.data.posts.length < 20}
          onClick={() => setFilters((v) => ({ ...v, p_page: v.p_page + 1 }))}
        >
          다음
        </button>
      </div>
    </div>
  );
}
export function ReportModal({ target, onClose, onSuccess }) {
  const { user } = useAuth();
  const [reason, setReason] = useState("misinfo"),
    [description, setDescription] = useState(""),
    [busy, setBusy] = useState(false);
  const toast = useToast();
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await query((s) =>
        s
          .from("reports")
          .insert({
            reporter_id: user.id,
            target_type: target.type,
            target_id: target.id,
            reason,
            description,
          }),
      );
      toast("신고가 접수되었습니다. 관리자가 검토합니다.");
      onSuccess?.();
      onClose();
    } catch (e) {
      toast(
        e.code === "23505" ? "이미 신고한 대상입니다." : e.message,
        "error",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="확인이 필요한 내용을 알려주세요" onClose={onClose}>
      <form onSubmit={submit}>
        <Notice>
          이메일 인증 후 가입한 지 24시간이 지난 계정만 하루 20건까지 신고할 수
          있습니다.
        </Notice>
        <Field label="신고 사유" id="report-reason">
          <select
            id="report-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            {Object.entries(REASONS).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={"추가 설명" + (reason === "other" ? " (필수)" : "")}
          id="report-description"
        >
          <textarea
            id="report-description"
            rows="4"
            maxLength={300}
            required={reason === "other"}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <small>{description.length} / 300</small>
        </Field>
        <button className="button full" disabled={busy}>
          {busy ? "접수 중…" : "신고 접수"}
        </button>
      </form>
    </Modal>
  );
}
export function BoardDetail() {
  const { id } = useParams();
  const { user, profile } = useAuth();
  const [comment, setComment] = useState(""),
    [busy, setBusy] = useState(false),
    [report, setReport] = useState(null),
    [zoom, setZoom] = useState(null);
  const toast = useToast(),
    navigate = useNavigate();
  const data = useAsync(async () => {
    const p = await query((s) =>
      s.from("posts").select("*").eq("id", id).maybeSingle(),
    );
    if (!p) {
      const placeholder = await query((s) =>
        s.from("review_placeholders").select("*").eq("id", id).maybeSingle(),
      );
      return placeholder
        ? { post: { ...placeholder, status: "under_review" }, restricted: true }
        : null;
    }
    const [comments, images] = await Promise.all([
      query((s) =>
        s.from("comments").select("*").eq("post_id", id).order("created_at"),
      ),
      query((s) => s.from("post_images").select("path").eq("post_id", id)),
    ]);
    const pending = await query((s) =>
      s.from("review_comment_placeholders").select("*").eq("post_id", id),
    );
    comments.push(
      ...pending
        .filter((c) => !comments.some((v) => v.id === c.id))
        .map((c) => ({ ...c, status: "under_review" })),
    );
    comments.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const names = await namesFor([
      p.user_id,
      ...comments.map((c) => c.user_id),
    ]);
    const signed = await signedImages(images.map((i) => i.path));
    return { post: p, comments, names, images: signed };
  }, [id, user?.id]);
  async function remove(type, targetId) {
    if (!window.confirm("삭제할까요? 일반 목록에서 더 이상 표시되지 않습니다."))
      return;
    setBusy(true);
    try {
      await rpc("delete_content", { p_type: type, p_id: targetId });
      toast("삭제되었습니다.");
      if (type === "post") navigate("/board");
      else data.reload();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  }
  async function addComment(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await query((s) =>
        s
          .from("comments")
          .insert({ post_id: id, user_id: user.id, content: comment.trim() }),
      );
      setComment("");
      toast("댓글이 등록되었습니다.");
      data.reload();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  }
  if (data.loading) return <Loading />;
  if (data.error)
    return (
      <div className="container">
        <ErrorBox error={data.error} retry={data.reload} />
      </div>
    );
  if (!data.data)
    return (
      <div className="container">
        <Empty>게시물을 찾을 수 없거나 접근할 수 없습니다.</Empty>
        <Link to="/board">목록으로</Link>
      </div>
    );
  const { post: p, restricted, comments, names, images } = data.data;
  return (
    <div className="container narrow">
      <Link className="back-link" to="/board">
        커뮤니티 목록
      </Link>
      <article className="panel post-detail">
        <span className={"badge " + p.category}>{CATEGORIES[p.category]}</span>
        <span className="badge neutral">{STATUS[p.status]}</span>
        <h1>{p.title}</h1>
        {restricted ? (
          <Notice>
            신고되어 검토 중인 게시물입니다. 검토가 끝날 때까지 본문과 이미지를
            표시하지 않습니다.
          </Notice>
        ) : (
          <>
            <div className="post-meta">
              <span>{names[p.user_id] || "탈퇴한 사용자"}</span>
              <span>{dateText(p.created_at)}</span>
              {p.updated_at !== p.created_at && <span>수정됨</span>}
            </div>
            <p className="post-body prewrap">{defangText(p.content)}</p>
            <div className="post-images">
              {images.map((i) => (
                <button
                  key={i.path}
                  className="image-button"
                  onClick={() => setZoom(i.signedUrl)}
                  aria-label="첨부 이미지 확대"
                >
                  <img
                    src={i.signedUrl}
                    alt="작성자가 첨부한 사례 이미지"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
            <div className="post-actions">
              {user?.id === p.user_id ? (
                <>
                  <Link
                    className="button secondary"
                    to={"/board/" + id + "/edit"}
                  >
                    수정
                  </Link>
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => remove("post", id)}
                  >
                    삭제
                  </button>
                </>
              ) : (
                user && (
                  <button
                    className="text-button"
                    onClick={() => setReport({ type: "post", id })}
                  >
                    <Icon name="flag" size={16} /> 신고
                  </button>
                )
              )}
              {profile?.role === "admin" && (
                <Link className="text-button" to="/admin">
                  관리자 검토
                </Link>
              )}
            </div>
          </>
        )}
      </article>
      {!restricted && (
        <section className="panel">
          <h2>댓글 {p.comment_count}</h2>
          {comments.length ? (
            comments.map((c) => (
              <article key={c.id} className="comment">
                <div className="section-top">
                  <strong>{names[c.user_id] || "탈퇴한 사용자"}</strong>
                  <span className="muted">
                    {dateText(c.created_at)} · {STATUS[c.status]}
                  </span>
                </div>
                <p className="prewrap">{defangText(c.content)}</p>
                <div className="comment-actions">
                  {user?.id === c.user_id ? (
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() => remove("comment", c.id)}
                    >
                      삭제
                    </button>
                  ) : (
                    user && (
                      <button
                        className="text-button"
                        onClick={() => setReport({ type: "comment", id: c.id })}
                      >
                        신고
                      </button>
                    )
                  )}
                </div>
              </article>
            ))
          ) : (
            <Empty>첫 번째 댓글을 남겨보세요.</Empty>
          )}
          {p.status === "visible" ? (
            user ? (
              <form className="comment-form" onSubmit={addComment}>
                <Field label="댓글 작성" id="comment">
                  <textarea
                    id="comment"
                    maxLength={500}
                    rows="3"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    required
                  />
                  <small>
                    {comment.length} / 500 · 개인정보를 입력하지 마세요.
                  </small>
                </Field>
                <button className="button" disabled={busy || !comment.trim()}>
                  {busy ? "등록 중…" : "댓글 등록"}
                </button>
              </form>
            ) : (
              <Notice>
                <Link
                  to={"/login?redirect=" + encodeURIComponent("/board/" + id)}
                >
                  로그인
                </Link>
                하고 댓글을 남겨보세요.
              </Notice>
            )
          ) : (
            <Notice>공개 상태인 게시물에만 댓글을 작성할 수 있습니다.</Notice>
          )}
        </section>
      )}
      {report && (
        <ReportModal
          target={report}
          onClose={() => setReport(null)}
          onSuccess={data.reload}
        />
      )}
      {zoom && (
        <Modal title="첨부 이미지" onClose={() => setZoom(null)}>
          <img className="zoom-image" src={zoom} alt="확대한 사례 이미지" />
        </Modal>
      )}
    </div>
  );
}
export function BoardEditor() {
  const { id } = useParams();
  const { user } = useAuth();
  const location = useLocation(),
    navigate = useNavigate(),
    toast = useToast();
  const key = "tc-draft-" + user.id + (id ? "-" + id : "");
  const [form, setForm] = useState({
      title: "",
      content: location.state?.prefill || "",
      category: "phishing",
    }),
    [files, setFiles] = useState([]),
    [existing, setExisting] = useState([]),
    [removed, setRemoved] = useState([]),
    [busy, setBusy] = useState(false),
    [savedAt, setSavedAt] = useState(null),
    [ready, setReady] = useState(false),
    [loadError, setLoadError] = useState(null);
  const fileInput = useRef();
  useEffect(() => {
    let live = true;
    async function load() {
      try {
        if (id) {
          const p = await query((s) =>
            s
              .from("posts")
              .select("*")
              .eq("id", id)
              .eq("user_id", user.id)
              .single(),
          );
          const imgs = await query((s) =>
            s.from("post_images").select("path").eq("post_id", id),
          );
          if (!live) return;
          setForm({ title: p.title, content: p.content, category: p.category });
          setExisting(await signedImages(imgs.map((i) => i.path)));
        }
        try {
          const draft = JSON.parse(localStorage.getItem(key));
          if (draft && Date.now() - draft.at < 7 * 86400000) {
            if (!location.state?.prefill) setForm(draft.form);
            setSavedAt(draft.at);
          } else localStorage.removeItem(key);
        } catch {
          localStorage.removeItem(key);
        }
        if (live) setReady(true);
      } catch (e) {
        if (live) setLoadError(e);
      }
    }
    load();
    return () => {
      live = false;
    };
  }, [id]);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      try {
        const at = Date.now();
        localStorage.setItem(key, JSON.stringify({ form, at }));
        setSavedAt(at);
      } catch {
        toast("이 브라우저에서 임시 저장을 사용할 수 없습니다.", "error");
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [form, ready]);
  useEffect(() => {
    const timer = setInterval(() => {
      try {
        const draft = JSON.parse(localStorage.getItem(key));
        if (draft && Date.now() - draft.at >= 7 * 86400000) {
          localStorage.removeItem(key);
          setSavedAt(null);
        }
      } catch {}
    }, 60000);
    return () => clearInterval(timer);
  }, [key]);
  const change = (e) =>
    setForm((v) => ({ ...v, [e.target.name]: e.target.value }));
  async function submit(e) {
    e.preventDefault();
    const invalid = validatePost(form.title, form.content, form.category);
    if (invalid) {
      toast(invalid, "error");
      return;
    }
    if (
      hasPersonalInfo(form.title + " " + form.content) &&
      !window.confirm(
        "개인정보가 포함된 것 같아요. 가린 뒤 올려주세요. 이미 가린 학습용 정보임을 확인하고 제출할까요?",
      )
    )
      return;
    setBusy(true);
    let uploaded = [];
    try {
      uploaded = await uploadImages(files, user.id);
      const paths = [...existing.map((i) => i.path), ...uploaded];
      let postId = id;
      if (id)
        await rpc("save_post_edit", {
          p_id: id,
          p_title: form.title,
          p_content: form.content,
          p_category: form.category,
          p_image_paths: paths,
        });
      else
        postId = await rpc("create_post", {
          p_title: form.title,
          p_content: form.content,
          p_category: form.category,
          p_image_paths: paths,
        });
      localStorage.removeItem(key);
      if (removed.length) {
        try {
          await removeImages(removed);
        } catch {
          toast(
            "글은 저장되었지만 일부 이전 이미지 삭제에 실패했습니다. 계정 설정 또는 Storage에서 확인해 주세요.",
            "error",
          );
        }
      }
      toast(id ? "게시물이 수정되었습니다." : "게시물이 등록되었습니다.");
      navigate("/board/" + postId, { replace: true });
    } catch (e) {
      try {
        await removeImages(uploaded);
      } catch {
        toast(
          "업로드 파일 정리에 실패했습니다. README의 고아 파일 정리를 확인해 주세요.",
          "error",
        );
      }
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  }
  if (loadError)
    return (
      <div className="container">
        <ErrorBox error={loadError} />
      </div>
    );
  if (!ready) return <Loading />;
  return (
    <div className="container narrow">
      <PageHeading
        eyebrow="SHARE A CASE"
        title={id ? "사례 수정하기" : "경험을 나누고, 함께 확인해요"}
      >
        개인정보를 가리고, 사실로 단정하기보다 확인이 필요한 부분을 적어주세요.
      </PageHeading>
      <Notice>
        캡처에 내 번호나 이름이 보이지 않는지 확인하세요. 임시 글은 이
        브라우저에 최대 7일 동안 저장됩니다.
      </Notice>
      <form className="panel editor" onSubmit={submit}>
        <Field label="카테고리" id="category">
          <select
            id="category"
            name="category"
            value={form.category}
            onChange={change}
          >
            {Object.entries(CATEGORIES).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="제목" id="title">
          <input
            id="title"
            name="title"
            minLength={2}
            maxLength={100}
            value={form.title}
            onChange={change}
            required
          />
          <small>{form.title.length} / 100</small>
        </Field>
        <Field label="내용" id="content">
          <textarea
            id="content"
            name="content"
            minLength={10}
            maxLength={5000}
            rows="12"
            value={form.content}
            onChange={change}
            required
          />
          <small>{form.content.length} / 5000</small>
        </Field>
        <Field label="이미지 (최대 4장)" id="images">
          <input
            ref={fileInput}
            id="images"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const next = [...e.target.files];
              if (next.length + existing.length > 4) {
                toast("이미지는 최대 4장입니다.", "error");
                e.target.value = "";
                setFiles([]);
                return;
              }
              setFiles(next);
            }}
          />
          <small>
            JPG·PNG·WebP, 장당 5MB 이하. WebP로 변환하고 위치 정보 등 EXIF를
            제거합니다.
          </small>
        </Field>
        <div className="edit-image-list">
          {existing.map((img) => (
            <div key={img.path}>
              <img src={img.signedUrl} alt="기존 첨부 이미지" />
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  setExisting((v) => v.filter((i) => i.path !== img.path));
                  setRemoved((v) => [...v, img.path]);
                }}
              >
                첨부 제거
              </button>
            </div>
          ))}
          {files.map((f, i) => (
            <div key={i}>
              <span>{f.name}</span>
              <button
                className="text-button"
                type="button"
                onClick={() => {
                  setFiles((v) => v.filter((_, index) => index !== i));
                  fileInput.current.value = "";
                }}
              >
                선택 해제
              </button>
            </div>
          ))}
        </div>
        <div className="draft-bar">
          <small aria-live="polite">
            {savedAt
              ? "임시 저장: " + new Date(savedAt).toLocaleTimeString("ko-KR")
              : "임시 저장 없음"}
          </small>
          <button
            className="text-button"
            type="button"
            onClick={() => {
              localStorage.removeItem(key);
              setSavedAt(null);
              toast(
                "임시 저장을 삭제했습니다. 내용을 다시 수정하면 새로 저장됩니다.",
              );
            }}
          >
            임시 저장 삭제
          </button>
        </div>
        <div className="button-row">
          <button className="button" disabled={busy}>
            {busy
              ? "이미지 처리 및 저장 중…"
              : id
                ? "수정하기"
                : "사례 공유하기"}
          </button>
          <Link
            className="button secondary"
            to={id ? "/board/" + id : "/board"}
          >
            취소
          </Link>
        </div>
      </form>
    </div>
  );
}
