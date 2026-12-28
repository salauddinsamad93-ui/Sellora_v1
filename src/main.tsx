import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { applyThemeModeToDocument, readStoredThemeMode } from "./lib/theme";

applyThemeModeToDocument(readStoredThemeMode());

createRoot(document.getElementById("root")!).render(<App />);
