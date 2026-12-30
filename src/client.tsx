import { StartClient } from "@tanstack/react-start/client";
import { hydrateRoot } from "react-dom/client";
import { setNonce } from "react-colorful";
import { syncThemeCookie } from "./lib/i18n";

const cspMeta =
    document.querySelector('meta[property="csp-nonce"]') ?? document.querySelector('meta[name="csp-nonce"]');

const cspNonce = cspMeta?.getAttribute("content") ?? "";

if (cspNonce) {
    setNonce(cspNonce);
}

syncThemeCookie();
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", syncThemeCookie);

hydrateRoot(document, <StartClient />);
