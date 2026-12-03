import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./components/UI";
import "./styles.css";
try {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (key?.startsWith("tc-draft-")) {
      try {
        const draft = JSON.parse(localStorage.getItem(key));
        if (!draft?.at || Date.now() - draft.at >= 7 * 86400000)
          localStorage.removeItem(key);
      } catch {
        localStorage.removeItem(key);
      }
    }
  }
} catch {
  /* 저장소가 차단된 브라우저에서도 공개 화면은 열 수 있다. */
}
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
