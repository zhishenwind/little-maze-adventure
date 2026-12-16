import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";
import { startOffline } from "./offline";
import OfflineNotice from "./OfflineNotice";
import avatar from "./assets/yiyi-avatar.png";
import type { Preferences } from "./preferences";

function readSaved(key: string) {
  try {
    const value = Number(localStorage.getItem("little-maze-" + key));
    return Number.isFinite(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}
const preferences: Preferences = {
  completed: readSaved("completed"),
  muted: readSaved("muted") === 1,
  save(key, value) {
    try {
      localStorage.setItem("little-maze-" + key, String(value));
    } catch {
      /* Play still works without storage. */
    }
  },
};

startOffline();
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App
      preferences={preferences}
      personal={{ name: "小牛伊一", photo: avatar }}
    >
      <OfflineNotice />
    </App>
  </React.StrictMode>,
);
