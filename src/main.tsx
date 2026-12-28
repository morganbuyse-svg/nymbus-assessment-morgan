import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/bricolage-grotesque/400.css";
import "@fontsource/bricolage-grotesque/500.css";
import "@fontsource/bricolage-grotesque/600.css";
import "@fontsource/bricolage-grotesque/700.css";
import "../design-reference/tokens.css";
import { App } from "./App";
import { PhoneFrame, markFramedCopy, useShowPhoneFrame } from "./ui/PhoneFrame";
import "./styles/reduced-motion.css";

markFramedCopy();
/** The app, or the app inside a phone on an iPad or a desktop. Phones and the framed copy get the plain app. */
function Root() {
  return useShowPhoneFrame() ? <PhoneFrame /> : <App />;
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
