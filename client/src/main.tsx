import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Prevent PWA installation prompts
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  return false;
});

createRoot(document.getElementById("root")!).render(<App />);
