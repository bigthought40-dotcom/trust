import { useState } from "react";
import { Link } from "react-router-dom";
import { query, rpc } from "../lib/supabaseClient";
import { REASONS, STATUS } from "../lib/community";
import { defangText } from "../lib/defang";
import {
  PageHeading,
  Loading,
  Empty,
  ErrorBox,
  useAsync,
  useToast,
  Modal,
  Field,
  dateText,
} from "../components/UI";
export default function Admin() {
  const [filter, setFilter] = useState("pending"),
    [action, setAction] = useState(null),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false);
  const toast = useToast();
  const data = useAsync(async () => {
    const reports = await query((s) =>
      s
        .from("reports")
        .select("*")
        .eq("status", filter)
        .order("created_at", { ascending: false })
        .limit(200),
    );
    const postIds = [
        ...new Set(
          reports
            .filter((r) => r.target_type === "post")
            .map((r) => r.target_id),
        ),
      ],
      commentIds = [
        ...new Set(
          reports
            .filter((r) => r.target_type === "comment")
            .map((r) => r.target_id),
        ),
      ];
    const [posts, comments, logs] = await Promise.all([
      postIds.length
        ? query((s) => s.from("posts").select("*").in("id", postIds))
        : [],
      commentIds.length
        ? query((s) => s.from("comments").select("*").in("id", commentIds))
        : [],
      query((s) =>
        s
          .from("moderation_logs")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(30),
      ),
    ]);
    const ids = [
      ...new Set([...posts, ...comments].map((v) => v.user_id).filter(Boolean)),
    ];
    const profiles = ids.length
      ? await query((s) =>
          s.from("public_profiles").select("id,nickname").in("id", ids),
        )
      : [];
    return {
      reports,
      posts,
      comments,
      logs,
      names: Object.fromEntries(profiles.map((p) => [p.id, p.nickname])),
    };
  }, [filter]);
  async function moderate(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await rpc("moderate_content", {
        p_type: action.type,
        p_id: action.id,
        p_action: action.action,
        p_reason: reason,
      });
      toast("검토 결과가 기록되었습니다.");
      setAction(null);
      setReason("");
      data.reload();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="container">
      <PageHeading eyebrow="MODERATION" title="신고와 콘텐츠 검토">
        모든 관리자 조치는 DB 권한 검사 후 감사 로그에 기록됩니다.
      </PageHeading>
      <div className="chip-row">
        {[
          ["pending", "처리 대기"],
          ["resolved", "처리 완료"],
          ["dismissed", "기각·유지"],
        ].map(([value, label]) => (
          <button
            key={value}
            className={"chip " + (filter === value ? "active" : "")}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {data.loading ? (
        <Loading />
      ) : data.error ? (
        <ErrorBox error={data.error} retry={data.reload} />
      ) : (
        <>
          <section className="report-list">
            {data.data.reports.length ? (
              data.data.reports.map((r) => {
                const target = (
                  r.target_type === "post"
                    ? data.data.posts
                    : data.data.comments
                ).find((p) => p.id === r.target_id);
                return (
                  <article className="panel report-card" key={r.id}>
                    <div className="section-top">
                      <span className="badge neutral">
                        {r.target_type === "post" ? "게시물" : "댓글"} ·{" "}
                        {r.status}
                      </span>
                      <small>{dateText(r.created_at)}</small>
                    </div>
                    <h2>{REASONS[r.reason]}</h2>
                    <p>{r.description || "추가 설명 없음"}</p>
                    <div className="report-target">
                      <h3>{target?.title || "대상 댓글"}</h3>
                      <p className="prewrap">
                        {defangText(
                          target?.content || "원문이 삭제되었습니다.",
                        )}
                      </p>
                      <p>
                        작성자:{" "}
                        {data.data.names[target?.user_id] || "탈퇴한 사용자"} ·
                        신고 {target?.report_count ?? 0}회 ·{" "}
                        {STATUS[target?.status] || "삭제됨"}
                      </p>
                      {target?.moderation_kept && (
                        <p className="field-error">
                          이전에 유지된 대상에 새 신고가 접수되었습니다. 자동
                          숨김 없이 검토가 필요합니다.
                        </p>
                      )}
                      {target && (
                        <Link
                          to={
                            "/board/" +
                            (r.target_type === "post"
                              ? target.id
                              : target.post_id)
                          }
                        >
                          게시물에서 보기
                        </Link>
                      )}
                    </div>
                    <div className="button-row">
                      {[
                        ["keep", "유지"],
                        ["hide", "숨김"],
                        ["delete", "삭제"],
                      ].map(([value, label]) => (
                        <button
                          className={
                            "button " +
                            (value === "delete" ? "danger" : "secondary")
                          }
                          key={value}
                          disabled={!target}
                          onClick={() =>
                            setAction({
                              type: r.target_type,
                              id: r.target_id,
                              action: value,
                            })
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </article>
                );
              })
            ) : (
              <Empty>해당 상태의 신고가 없습니다.</Empty>
            )}
          </section>
          <section className="panel">
            <h2>최근 관리자 조치</h2>
            {data.data.logs.length ? (
              data.data.logs.map((l) => (
                <article className="log-row" key={l.id}>
                  <strong>
                    {l.action} · {l.target_type}
                  </strong>
                  <p>{l.reason}</p>
                  <small>
                    {dateText(l.created_at)} · 관리자 ID {l.admin_id || "탈퇴"}
                  </small>
                </article>
              ))
            ) : (
              <Empty>아직 조치 기록이 없습니다.</Empty>
            )}
          </section>
        </>
      )}
      {action && (
        <Modal title="관리자 조치 기록" onClose={() => setAction(null)}>
          <form onSubmit={moderate}>
            <Field label="조치 사유 (필수)" id="moderation-reason">
              <textarea
                id="moderation-reason"
                minLength={1}
                maxLength={300}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </Field>
            <button className="button full" disabled={busy || !reason.trim()}>
              {busy ? "기록 중…" : "조치 적용 및 기록"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
