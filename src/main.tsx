import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { friend } from "./game/store";
import { initAnalytics, trackEvent } from "./lib/analytics";

initAnalytics();
if (friend) trackEvent("friend_link_viewed", { bugs: friend.bugs, memories: friend.memories, ideas: friend.ideas.length });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
