// VivaScoreStep – measures pulse and blood pressure with the VivaScore camera scan and saves them
// onto an existing FaceScan record (backend function "vivascore", action "applyToFaceScan").
//
// Usage inside the Scan page:
//   <VivaScoreStep faceScanId={existingEmptyScan?.id}                       // optional: reuse a scan without readings
//                  createFaceScan={async () => (await base44.entities.FaceScan.create({ vitals: {} })).id}
//                  profile={{ ageInYears, heightInCm, weightInKg, gender }}   // any may be missing
//                  onComplete={(vitals, results) => reloadScan()} />
// If faceScanId is missing, createFaceScan() is called right before the scan starts.
// It handles both halves: before the scan (form + start) and after the scan
// (localStorage "healthScanPending", set by the in-app scan page or by the /health-scan/return page).
import React, { useCallback, useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useScanText } from "@/components/health/scanStrings";
import vivaSwUrl from "../../vendor/viva-scan/sw.js?url";

const APP_LANGUAGE = "en-ZA";
const RETRY_OFFSETS_MS = [5_000, 15_000, 30_000];
const KEYS = ["healthScanPending", "healthScanStartedAt", "healthScanReturnedAt", "healthScanFaceScanId"];

// Scan state is kept in localStorage (not per-tab sessionStorage): the return from VivaScore can
// land in a new tab or a fresh page load, which would otherwise lose it. It expires after 2 hours.
const MAX_AGE_MS = 2 * 60 * 60 * 1000;
const ss = {
  get: (k) => {
    try {
      const raw = localStorage.getItem(k);
      if (raw === null) return null;
      const stamp = Number(localStorage.getItem("healthScanStateAt"));
      if (!stamp || Date.now() - stamp > MAX_AGE_MS) { ss.clear(); return null; } // no stamp = stale
      return raw;
    } catch { return null; }
  },
  set: (k, v) => {
    try { localStorage.setItem(k, v); localStorage.setItem("healthScanStateAt", String(Date.now())); } catch { /* ignore */ }
  },
  clear: () => {
    try { [...KEYS, "healthScanStateAt"].forEach((k) => { localStorage.removeItem(k); sessionStorage.removeItem(k); }); } catch { /* ignore */ }
  },
};

// VivaScore's scan page can't run inside a frame (e.g. the Base44 editor preview):
// its page then fails to reach its own API. Detect that before creating a session.
export function isInsideFrame() {
  try { return window.self !== window.top; } catch { return true; }
}

export function pendingFaceScanId() {
  return ss.get("healthScanPending") === "1" ? ss.get("healthScanFaceScanId") : null;
}

// Full-screen screen shown while the browser goes to VivaScore and while readings are saved.
export function VivaScoreHopScreen({ title, text }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background p-8 text-center" role="status" aria-live="polite">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
      <h2 className="text-xl font-semibold">{title}</h2>
      {text && <p className="max-w-xs text-sm text-muted-foreground">{text}</p>}
    </div>
  );
}

// True when the person is back from a completed VivaScore scan that still needs saving.
// If the stored scan-record id was lost, any faceScanId the page passes is accepted.
export function isVivaScorePending(faceScanId) {
  if (ss.get("healthScanPending") !== "1") return false;
  const stored = ss.get("healthScanFaceScanId");
  return !faceScanId || !stored || stored === faceScanId;
}

// ---------- in-app (embedded) scan ----------
// VivaScore's <viva-scan> (web embedded pack 1.0.0) runs on a small Peoples scan screen at
// <static folder>/viva/scan.html. Base44 only serves built files with hashed names, so the pack is
// kept in src/vendor/viva-scan/ (each file with an extra ".txt" so the build copies it unchanged),
// and a service worker (src/vendor/viva-scan/sw.js) serves them back under their original names in
// one folder, with the cross-origin isolation headers the camera engine needs. Only that folder is
// affected. The scan request goes over in sessionStorage (this tab only, removed when the scan
// starts), with the wording in the app's language. On success the scan screen sets the same
// "healthScanPending" keys as /health-scan/return and comes back to /scan, where <Finishing> saves
// the readings on the server. If anything here fails, the member goes to VivaScore's own page.
const VIVA_FILES = import.meta.glob("../../vendor/viva-scan/**/*.txt", { query: "?url", import: "default", eager: true });
const HANDOFF_KEY = "vivaScanHandoff";
const PAGE_STRINGS = [
  "faceScan", "preparing", "busyCheck", "busyLoad", "busyCamera", "busySubmit", "complete", "returning",
  "notCompleted", "hintCamera", "hintLight", "hintConnection", "hintNotAllowed", "tryAgain", "backToScan", "startFail",
];

function canEmbed() {
  try {
    return "serviceWorker" in navigator && window.isSecureContext && typeof sessionStorage !== "undefined"
      && !isInsideFrame() && Object.keys(VIVA_FILES).length > 0;
  } catch { return false; }
}

function vivaFileMap() {
  const map = {};
  for (const [key, url] of Object.entries(VIVA_FILES)) {
    const name = key.split("/vendor/viva-scan/")[1].replace(/\.txt$/, "");
    map[name] = new URL(url, window.location.href).href;
  }
  return map;
}

function whenActivated(reg) {
  return new Promise((resolve, reject) => {
    const worker = reg.installing || reg.waiting;
    if (!worker) { if (reg.active) resolve(); else reject(new Error("no worker")); return; }
    const timer = setTimeout(() => reject(new Error("timeout")), 15_000);
    worker.addEventListener("statechange", () => {
      if (worker.state === "activated") { clearTimeout(timer); resolve(); }
      if (worker.state === "redundant") { clearTimeout(timer); reject(new Error("redundant")); }
    });
  });
}

// Registers the scan service worker and returns the scan screen's address.
async function prepareEmbeddedScan() {
  const swUrl = new URL(vivaSwUrl, window.location.href);
  const scope = new URL("./viva/", swUrl).pathname;
  const reg = await navigator.serviceWorker.register(
    `${swUrl.pathname}?m=${encodeURIComponent(JSON.stringify(vivaFileMap()))}`, { scope },
  );
  await whenActivated(reg);
  return `${scope}scan.html`;
}

async function handOffToEmbeddedScan(data, s) {
  const strings = {};
  for (const k of PAGE_STRINGS) strings[k] = s(k);
  try {
    const page = await prepareEmbeddedScan();
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({
      request: data.request,
      fallbackUrl: data.redirectUrl, // VivaScore's own page, only if the in-app scan can't run on this device
      at: Date.now(),
      back: "/scan",
      strings,
    }));
    window.location.assign(page);
  } catch {
    try { sessionStorage.removeItem(HANDOFF_KEY); } catch { /* ignore */ }
    window.location.assign(data.redirectUrl);
  }
}

async function callVivaScore(action, payload = {}) {
  try {
    const res = await base44.functions.invoke("vivascore", { action, language: APP_LANGUAGE, ...payload });
    return res?.data ?? { ok: false, status: 502, error: { code: "vivascore_unavailable" } };
  } catch (e) {
    const status = e?.response?.status ?? e?.status;
    return { ok: false, status: status === 401 ? 401 : 502, error: { code: "network" } };
  }
}

function nextScanText(av) {
  if (!av || av.scanAllowed !== false || typeof av.nextScanAllowed !== "string") return null;
  const t = Date.parse(av.nextScanAllowed);
  if (Number.isNaN(t) || t - Date.now() <= 60_000) return null;
  return new Date(t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

// Error values are scanStrings keys, shown in the app's language.
const RANGES = {
  ageInYears: [13, 120, "errAge"],
  heightInCm: [120, 220, "errHeight"],
  weightInKg: [30, 300, "errWeight"],
};
const FIELD_ERROR_KEYS = { ageInYears: "errAge", heightInCm: "errHeight", weightInKg: "errWeight", gender: "errGender" };

function validate(form) {
  const errors = {};
  for (const [field, [min, max, msg]] of Object.entries(RANGES)) {
    const raw = String(form[field] ?? "").trim();
    if (!/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > max) errors[field] = msg;
  }
  if (form.gender !== "male" && form.gender !== "female") errors.gender = "errGender";
  return errors;
}

const toWhole = (v) => (v === null || v === undefined || v === "" ? "" : String(Math.round(Number(v))));

export default function VivaScoreStep({ faceScanId, createFaceScan, profile = {}, onComplete }) {
  const [mode] = useState(() => (isVivaScorePending(faceScanId) ? "finishing" : "start"));
  return mode === "finishing"
    ? <Finishing faceScanId={faceScanId || pendingFaceScanId()} onComplete={onComplete} />
    : <StartForm faceScanId={faceScanId} createFaceScan={createFaceScan} profile={profile} />;
}

// ---------- before the scan ----------

function StartForm({ faceScanId, createFaceScan, profile }) {
  const s = useScanText();
  const [form, setForm] = useState({
    ageInYears: toWhole(profile.ageInYears), heightInCm: toWhole(profile.heightInCm), weightInKg: toWhole(profile.weightInKg),
    gender: profile.gender === "male" || profile.gender === "female" ? profile.gender : "",
    smoking: false, bloodPressureMedication: false, diabetes: "no",
  });
  const [errors, setErrors] = useState({});
  const [availability, setAvailability] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let alive = true;
    callVivaScore("availability").then((r) => { if (alive && r.ok) setAvailability(r.data); });
    return () => { alive = false; };
  }, []);

  const limitLine = nextScanText(availability);
  const set = (field) => (e) => {
    const v = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [field]: v }));
    setErrors((er) => ({ ...er, [field]: undefined }));
  };

  async function start(e) {
    e.preventDefault();
    setNotice(null);
    if (isInsideFrame()) {
      setNotice({
        key: "frame",
        link: window.location.href,
      });
      return;
    }
    if (nextScanText(availability)) return;
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    let scanId = faceScanId;
    if (!scanId) {
      try {
        scanId = createFaceScan ? await createFaceScan() : null;
      } catch {
        scanId = null;
      }
      if (!scanId) {
        setBusy(false);
        setNotice({ key: "startFail" });
        return;
      }
    }
    const body = {
      ageInYears: Number(form.ageInYears), gender: form.gender,
      heightInCm: Number(form.heightInCm), weightInKg: Number(form.weightInKg),
      smoking: form.smoking, bloodPressureMedication: form.bloodPressureMedication, diabetes: form.diabetes,
    };
    const r = await callVivaScore("session", { profile: body, userAgent: navigator.userAgent, returnOrigin: window.location.origin });
    if (r.ok && r.data.scanAllowed === true && r.data.redirectUrl) {
      ss.set("healthScanStartedAt", new Date().toISOString());
      ss.set("healthScanFaceScanId", scanId);
      setLeaving(true);
      if (r.data.request && canEmbed()) {
        // In-app scan: our own scan screen on this site runs VivaScore's <viva-scan> element.
        handOffToEmbeddedScan(r.data, s);
        return;
      }
      window.location.assign(r.data.redirectUrl); // same tab, at once, used once, never stored
      return;
    }
    setBusy(false);
    if (r.ok) setNotice({ key: "notNow", next: nextScanText(r.data) });
    else if (r.status === 400 && r.error?.field) setErrors({ [r.error.field]: FIELD_ERROR_KEYS[r.error.field] || r.error.message || "startFail" });
    else if (r.status === 401) base44.auth.redirectToLogin(window.location.href);
    else setNotice({ key: "startFail" });
  }

  const input = "mt-1 w-full rounded-md border border-input bg-background px-3 py-2";
  const err = (f) => errors[f] && <p id={`${f}-error`} role="alert" className="mt-1 text-sm text-destructive">{s(errors[f])}</p>;
  const numField = (id, field, label, min, max) => (
    <div>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <input id={id} type="number" step="1" min={min} max={max} inputMode="numeric" className={input}
        value={form[field]} onChange={set(field)} aria-invalid={!!errors[field]} aria-describedby={`${field}-error`} />
      {err(field)}
    </div>
  );

  if (leaving) {
    return <VivaScoreHopScreen title={s("opening")} text={s("openingHint")} />;
  }

  return (
    <form onSubmit={start} noValidate className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">{s("title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {s("intro")}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {numField("vs-age", "ageInYears", s("age"), 13, 120)}
        {numField("vs-height", "heightInCm", s("height"), 120, 220)}
        {numField("vs-weight", "weightInKg", s("weight"), 30, 300)}
      </div>

      <fieldset>
        <legend className="text-sm font-medium">{s("sex")}</legend>
        <div className="mt-1 flex gap-6">
          {["female", "male"].map((g) => (
            <label key={g} className="flex items-center gap-2 text-sm">
              <input type="radio" name="vs-gender" value={g} checked={form.gender === g} onChange={set("gender")} />
              {s(g)}
            </label>
          ))}
        </div>
        {err("gender")}
      </fieldset>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.smoking} onChange={set("smoking")} /> {s("smoke")}
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.bloodPressureMedication} onChange={set("bloodPressureMedication")} />
        {s("bpMeds")}
      </label>
      <div>
        <label htmlFor="vs-diabetes" className="text-sm font-medium">{s("diabetes")}</label>
        <select id="vs-diabetes" className={input} value={form.diabetes} onChange={set("diabetes")}>
          <option value="no">{s("no")}</option>
          <option value="type1">{s("type1")}</option>
          <option value="type2">{s("type2")}</option>
        </select>
      </div>

      <div role="status" aria-live="polite" className="text-sm">
        {limitLine && <p>{s("nextScan", { when: limitLine })}</p>}
        {notice && (
          <div className="rounded-md bg-muted p-3">
            <p>{s(notice.key)}</p>
            {notice.next && <p className="mt-1">{s("nextScan", { when: notice.next })}</p>}
            {notice.link && (
              <a href={notice.link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-medium text-primary underline">
                {s("openOwnTab")}
              </a>
            )}
          </div>
        )}
      </div>

      <Button type="submit" className="w-full" disabled={busy || !!limitLine}>
        {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{s("starting")}</> : s("start")}
      </Button>
    </form>
  );
}

// ---------- after coming back from VivaScore ----------

function Finishing({ faceScanId, onComplete }) {
  const s = useScanText();
  const [state, setState] = useState("saving"); // saving | slow | error
  const check = useRef(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete; // parent may pass a new function each render

  const stop = useCallback(() => {
    const c = check.current;
    if (!c) return;
    c.stopped = true;
    clearTimeout(c.timer);
    document.removeEventListener("visibilitychange", c.onVisibility);
    check.current = null;
  }, []);

  const run = useCallback(() => {
    stop();
    const c = { stopped: false, running: false, t0: null, next: 0, timer: null, onVisibility: null };
    check.current = c;
    setState("saving");

    const schedule = () => {
      if (c.stopped || document.visibilityState === "hidden") return;
      const wait = Math.max(0, c.t0 + RETRY_OFFSETS_MS[c.next] - Date.now());
      c.timer = setTimeout(() => { if (document.visibilityState !== "hidden") runDue(); }, wait);
    };
    const runDue = () => {
      const now = Date.now();
      while (c.next < RETRY_OFFSETS_MS.length && c.t0 + RETRY_OFFSETS_MS[c.next] <= now) c.next++;
      call();
    };
    const call = async () => {
      c.running = true;
      const r = await callVivaScore("applyToFaceScan", { faceScanId });
      c.running = false;
      if (c.stopped) return;
      if (!r.ok) {
        if (r.status === 401) { stop(); base44.auth.redirectToLogin(window.location.href); return; } // keys kept
        stop(); ss.clear(); setState("error");
        return;
      }
      if (c.t0 === null) c.t0 = Date.now();
      if (r.data.applied) {
        stop(); ss.clear();
        onCompleteRef.current?.(r.data.vitals, r.data.results);
        return;
      }
      if (c.next >= RETRY_OFFSETS_MS.length) { stop(); ss.clear(); setState("slow"); return; }
      schedule();
    };
    c.onVisibility = () => {
      if (c.stopped || c.running || c.t0 === null) return;
      if (document.visibilityState === "hidden") { clearTimeout(c.timer); return; }
      if (c.t0 + RETRY_OFFSETS_MS[c.next] <= Date.now()) runDue(); else schedule();
    };
    document.addEventListener("visibilitychange", c.onVisibility);
    call();
  }, [faceScanId, stop]);

  useEffect(() => { run(); return stop; }, [run, stop]);

  return (
    <div role="status" aria-live="polite" className="space-y-3 text-sm">
      {state === "saving" && (
        <VivaScoreHopScreen title={s("complete")} text={s("saving")} />
      )}
      {state === "slow" && (
        <>
          <p>{s("slow")}</p>
          <Button type="button" variant="outline" onClick={run}>{s("checkAgain")}</Button>
        </>
      )}
      {state === "error" && (
        <>
          <p role="alert">{s("loadFail")}</p>
          <Button type="button" variant="outline" onClick={run}>{s("tryAgain")}</Button>
        </>
      )}
    </div>
  );
}
