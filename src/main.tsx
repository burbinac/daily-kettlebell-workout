import { createRoot } from "react-dom/client";
import App, { Logo } from "./App";
import { Root } from "./auth";

createRoot(document.getElementById("root")!).render(<Root app={<App />} logo={<Logo size={76} />} />);

// The recorded coach voice is large, so it is fetched after the app is on screen.
const voiceScript = document.createElement("script");
voiceScript.src = "voice-clips.js";
voiceScript.async = true;
document.head.appendChild(voiceScript);
