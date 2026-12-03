import { createContext, useContext, useState, useEffect } from "react";
import Icon from "./Icon";
const ToastContext = createContext();
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  function toast(message, type = "success") {
    const id = crypto.randomUUID();
    setItems((v) => [...v, { id, message, type }]);
    setTimeout(() => setItems((v) => v.filter((i) => i.id !== id)), 5500);
  }
  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className={"toast " + i.type}>
            {i.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);
export function Loading() {
  return (
    <div className="state" role="status">
      <span className="spinner" />
      불러오는 중입니다.
    </div>
  );
}
export function Empty({ children = "아직 기록이 없습니다." }) {
  return (
    <div className="state">
      <Icon name="file" size={30} />
      <p>{children}</p>
    </div>
  );
}
export function ErrorBox({ error, retry }) {
  return (
    <div className="notice error" role="alert">
      <Icon name="info" />
      <div>
        {error?.message || String(error)}
        {retry && (
          <button className="text-button" onClick={retry}>
            다시 시도
          </button>
        )}
      </div>
    </div>
  );
}
export function Notice({ children, tone = "" }) {
  return (
    <div className={"notice " + tone}>
      <Icon name="info" />
      <div>{children}</div>
    </div>
  );
}
export function PageHeading({ eyebrow, title, children }) {
  return (
    <header className="page-heading">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  );
}
export function useAsync(load, deps = []) {
  const [state, set] = useState({ loading: true, data: null, error: null });
  const [version, bump] = useState(0);
  useEffect(() => {
    let active = true;
    set((v) => ({ ...v, loading: true, error: null }));
    Promise.resolve()
      .then(load)
      .then((data) => active && set({ loading: false, data, error: null }))
      .catch((error) => active && set({ loading: false, data: null, error }));
    return () => {
      active = false;
    };
  }, [...deps, version]);
  return { ...state, reload: () => bump((v) => v + 1) };
}
export function Field({ label, id, error, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && (
        <small className="field-error" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
export function Modal({ title, children, onClose }) {
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const previous = document.activeElement;
    const key = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const nodes = [
          ...document.querySelectorAll(
            ".modal button,.modal input,.modal textarea,.modal select,.modal a",
          ),
        ].filter((n) => !n.disabled);
        if (!nodes.length) return;
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    document.querySelector(".modal button")?.focus();
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="section-top">
          <h2>{title}</h2>
          <button className="icon-button" aria-label="닫기" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
export const dateText = (d) =>
  new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium" }).format(new Date(d));
