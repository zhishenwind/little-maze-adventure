import { createRoot } from "react-dom/client";
import App from "../App";
import "../styles.css";
import "./style.css";
import { connect } from "./container";

function viewport() {
  document.documentElement.style.setProperty(
    "--maze-height",
    window.innerHeight + "px",
  );
}
viewport();
window.addEventListener("resize", viewport);

const notice = document.getElementById("save-status")!;
void connect((message) => {
  notice.textContent = message;
}).then((preferences) => {
  createRoot(document.getElementById("root")!).render(
    <App preferences={preferences} />,
  );
});
