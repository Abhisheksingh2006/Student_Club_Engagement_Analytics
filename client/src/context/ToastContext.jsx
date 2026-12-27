import { createContext, useCallback, useContext, useRef, useState } from "react";

const ToastContext = createContext(null);

const ICONS = {
  success: "✓",
  error: "✕",
  info: "ℹ",
};

let nextId = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef({});

  const dismiss = useCallback((id) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    window.setTimeout(() => {
      setToasts((list) => list.filter((t) => t.id !== id));
      delete timers.current[id];
    }, 240);
  }, []);

  const push = useCallback(
    (type, message, title) => {
      const id = nextId++;
      const toast = {
        id,
        type: type === "error" ? "error" : type === "info" ? "info" : "success",
        message: String(message || ""),
        title:
          title ||
          (type === "error" ? "Something went wrong" : type === "info" ? "Heads up" : "Success"),
      };
      setToasts((list) => [...list.slice(-3), toast]);
      timers.current[id] = window.setTimeout(() => dismiss(id), 4200);
      return id;
    },
    [dismiss]
  );

  const api = {
    success: (m, t) => push("success", m, t),
    error: (m, t) => push("error", m, t),
    info: (m, t) => push("info", m, t),
    dismiss,
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast toast-${t.type}${t.leaving ? " leaving" : ""}`}
            onClick={() => dismiss(t.id)}
          >
            <span className="t-ico" aria-hidden>
              {ICONS[t.type]}
            </span>
            <div className="t-body">
              <b>{t.title}</b>
              <span>{t.message}</span>
            </div>
            <button
              className="t-close"
              aria-label="Dismiss notification"
              onClick={(e) => {
                e.stopPropagation();
                dismiss(t.id);
              }}
            >
              ×
            </button>
            <span
              className="t-progress"
              style={{ animationDuration: "4.2s" }}
              aria-hidden
            />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
