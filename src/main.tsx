import { createRoot } from "react-dom/client";
import App, { Logo } from "./App";
import { Root } from "./auth";
import { loadCoach } from "./coach";
import { loadVoiceClips } from "./voice-loader";

createRoot(document.getElementById("root")!).render(<Root app={<App />} logo={<Logo size={76} />} />);

loadVoiceClips(loadCoach());
