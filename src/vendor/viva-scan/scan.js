// Peoples – in-app VivaScore face scan (virtual page <static>/viva/scan.html, served by ./sw.js).
// Hand-written for Peoples; follows the VivaScore web embedded pack 1.0.0 (agent-pack/client-side).
//
// 1. Checks the page is cross-origin isolated (the camera engine needs it). If not, it falls back
//    to VivaScore's own page.
// 2. Reads the one-time scan request the Scan page left in sessionStorage ("vivaScanHandoff").
// 3. Mounts <viva-scan> and handles every outcome from the pack's table.
// 4. On success sets the same keys as /health-scan/return and goes back to /scan, where the readings
//    are saved by the server (vivascore "applyToFaceScan"). No results are read in the browser.

const HANDOFF_KEY = "vivaScanHandoff";
const MAX_HANDOFF_AGE_MS = 10 * 60 * 1000;

const $ = (id) => document.getElementById(id);
let strings = {};
const t = (key, fallback) => strings[key] || fallback;

function readHandoff() {
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    if (!raw) return null;
    const h = JSON.parse(raw);
    if (!h || typeof h.request !== "string" || !h.request || Date.now() - Number(h.at) > MAX_HANDOFF_AGE_MS) {
      sessionStorage.removeItem(HANDOFF_KEY);
      return null;
    }
    return h;
  } catch { return null; }
}

function showMessage({ title, text, spinner = false, action = null }) {
  $("scan-container").replaceChildren();
  $("scan-busy").hidden = true;
  $("message").hidden = false;
  $("spinner").hidden = !spinner;
  $("msg-title").textContent = title || "";
  $("msg-text").textContent = text || "";
  $("actions").hidden = !action;
  if (action) { $("retry").textContent = action.label; $("retry").href = action.href; }
}

function goBack(path) { window.location.replace(path || "/scan"); }

// ---------- 1. cross-origin isolation ----------
// This page is served by the scan service worker (registered by the Scan page), which adds the
// COOP/COEP headers. If the page is not isolated anyway, the scan can't run here.
function isIsolated() { return Boolean(window.crossOriginIsolated); }

// ---------- 3. the scan ----------

const BUSY_KEYS = { "session-check": "busyCheck", "asset-load": "busyLoad", "camera-start": "busyCamera", "result-submit": "busySubmit" };

function hintFor(code) {
  switch (code) {
    case "CAMERA_ERROR": return t("hintCamera", "Check that this site may use the camera and that no other app is using it.");
    case "CONNECTION_ERROR": return t("hintConnection", "Check your internet connection, then try again.");
    case "SESSION_NOT_ALLOWED": return t("hintNotAllowed", "This scan can't be done right now. Please try again later.");
    case "LIVENESS_ERROR": case "LOW_SNR": case "INTERNAL_ERROR": case "SDK_STATE_FAILED": case "UNKNOWN_ERROR":
      return t("hintLight", "Try again in good, even light and hold still.");
    default: return "";
  }
}

function markCompleted() {
  // Same keys as /health-scan/return (see VivaScoreStep).
  try {
    localStorage.setItem("healthScanPending", "1");
    localStorage.setItem("healthScanReturnedAt", new Date().toISOString());
    localStorage.setItem("healthScanStateAt", String(Date.now()));
  } catch { /* ignore */ }
}

function startScan(handoff) {
  const container = $("scan-container");
  const busy = $("scan-busy");
  const el = document.createElement("viva-scan"); // one new element per scan
  el.setAttribute("request", handoff.request);
  el.setAttribute("completion-mode", "event");
  el.setAttribute("embed-optimizations", "false"); // start the camera at once (the member already tapped Start)
  let finished = false;

  el.addEventListener("busystart", (e) => {
    const key = BUSY_KEYS[e.detail?.reason];
    busy.textContent = key ? t(key, "Please wait…") : "Please wait…";
    busy.hidden = false;
  });
  el.addEventListener("busyend", () => { busy.hidden = true; });

  let fatalCode = null;
  el.addEventListener("scanfatal", (e) => {
    fatalCode = e.detail?.errorCode || null;
    // A request that can't be decoded ends with scanfatal only (no scancompleted).
    if (fatalCode === "INVALID_REQUEST" && !e.detail?.sessionId) finish(false, fatalCode);
  });
  el.addEventListener("scancompleted", (e) => finish(Boolean(e.detail?.success), e.detail?.errorCode || fatalCode));

  function finish(success, code) {
    if (finished) return;
    finished = true;
    el.remove(); // releases the camera
    busy.hidden = true;
    if (success) {
      markCompleted();
      showMessage({ title: t("complete", "Scan complete"), text: t("returning", "Taking you back to your results…"), spinner: true });
      goBack(handoff.back);
      return;
    }
    if (code === "USER_CANCELLED") { goBack(handoff.back); return; }
    if (code === "TOKEN_EXPIRED" || code === "INVALID_REQUEST" || code === "MISSING_TOKEN") {
      // The one-time request is used up: a new scan needs a new session from the Scan page.
      showMessage({ title: t("notCompleted", "The scan wasn't completed. Please try again."), text: "",
        action: { label: t("tryAgain", "Try again"), href: handoff.back || "/scan" } });
      return;
    }
    showMessage({
      title: t("notCompleted", "The scan wasn't completed. Please try again."),
      text: hintFor(code),
      action: { label: t("tryAgain", "Try again"), href: handoff.back || "/scan" },
    });
  }

  $("message").hidden = true;
  container.replaceChildren(el); // the scan starts when the element is connected
}

// ---------- start ----------

async function main() {
  const handoff = readHandoff();
  strings = (handoff && handoff.strings) || {};
  document.title = "Peoples · " + t("faceScan", "Face scan");
  $("title").textContent = t("faceScan", "Face scan");
  $("back").href = (handoff && handoff.back) || "/scan";

  if (!handoff) { goBack("/scan"); return; } // opened directly, or the request expired

  showMessage({ title: t("preparing", "Getting your scan ready…"), spinner: true });

  if (!isIsolated()) {
    // This device can't run the in-app scan: use VivaScore's own page, which returns to /health-scan/return.
    try { sessionStorage.removeItem(HANDOFF_KEY); } catch { /* ignore */ }
    if (typeof handoff.fallbackUrl === "string" && handoff.fallbackUrl.startsWith("https://")) {
      window.location.replace(handoff.fallbackUrl);
    } else {
      goBack(handoff.back);
    }
    return;
  }

  try {
    await import("./viva-scan.js"); // VivaScore's component, unchanged
    await customElements.whenDefined("viva-scan");
  } catch {
    showMessage({ title: t("startFail", "We couldn't start the scan. Please try again."), text: "",
      action: { label: t("tryAgain", "Try again"), href: handoff.back || "/scan" } });
    try { sessionStorage.removeItem(HANDOFF_KEY); } catch { /* ignore */ }
    return;
  }

  try { sessionStorage.removeItem(HANDOFF_KEY); } catch { /* ignore */ }
  startScan(handoff);
}

main();
