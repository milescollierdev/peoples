// VivaScoreStep – measures pulse and blood pressure with the VivaScore camera scan and saves them
// onto an existing FaceScan record (backend function "vivascore", action "applyToFaceScan").
//
// Usage inside the Scan page:
//   <VivaScoreStep faceScanId={existingEmptyScan?.id}                       // optional: reuse a scan without readings
//                  createFaceScan={async () => (await base44.entities.FaceScan.create({ vitals: {} })).id}
//                  profile={{ ageInYears, heightInCm, weightInKg, gender }}   // any may be missing
//                  onComplete={(vitals, results) => reloadScan()} />
// If faceScanId is missing, createFaceScan() is called right before the scan starts.
// It handles both halves: before the scan (form + start) and after coming back from VivaScore
// (localStorage "healthScanPending" set by the /health-scan/return page).
import React, { useCallback, useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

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

const RANGES = {
  ageInYears: [13, 120, "Enter an age from 13 to 120."],
  heightInCm: [120, 220, "Enter a height from 120 to 220 cm (whole number)."],
  weightInKg: [30, 300, "Enter a weight from 30 to 300 kg (whole number)."],
};

function validate(form) {
  const errors = {};
  for (const [field, [min, max, msg]] of Object.entries(RANGES)) {
    const raw = String(form[field] ?? "").trim();
    if (!/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > max) errors[field] = msg;
  }
  if (form.gender !== "male" && form.gender !== "female") errors.gender = "Choose male or female.";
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
        text: "The face scan can't run inside a preview or embedded window. Open the app in its own browser tab (or on your phone) to scan.",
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
        setNotice({ text: "We couldn't start the scan. Please try again." });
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
      window.location.assign(r.data.redirectUrl); // same tab, at once, used once, never stored
      return;
    }
    setBusy(false);
    if (r.ok) setNotice({ text: r.data.message || "You can't do a face scan right now.", next: nextScanText(r.data) });
    else if (r.status === 400 && r.error?.field) setErrors({ [r.error.field]: r.error.message });
    else if (r.status === 401) base44.auth.redirectToLogin(window.location.href);
    else setNotice({ text: "We couldn't start the scan. Please try again." });
  }

  const input = "mt-1 w-full rounded-md border border-input bg-background px-3 py-2";
  const err = (f) => errors[f] && <p id={`${f}-error`} role="alert" className="mt-1 text-sm text-destructive">{errors[f]}</p>;
  const numField = (id, field, label, min, max) => (
    <div>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <input id={id} type="number" step="1" min={min} max={max} inputMode="numeric" className={input}
        value={form[field]} onChange={set(field)} aria-invalid={!!errors[field]} aria-describedby={`${field}-error`} />
      {err(field)}
    </div>
  );

  if (leaving) {
    return <VivaScoreHopScreen title="Opening your face scan…" text="Hold your phone at eye level in good, even light. You'll come straight back here when it's done." />;
  }

  return (
    <form onSubmit={start} noValidate className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Facial health scan</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          A one-minute camera scan of your face measures your pulse and blood pressure. Use good, even light, hold still and keep your face in the frame.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {numField("vs-age", "ageInYears", "Age", 13, 120)}
        {numField("vs-height", "heightInCm", "Height (cm)", 120, 220)}
        {numField("vs-weight", "weightInKg", "Weight (kg)", 30, 300)}
      </div>

      <fieldset>
        <legend className="text-sm font-medium">Sex assigned at birth</legend>
        <div className="mt-1 flex gap-6">
          {["female", "male"].map((g) => (
            <label key={g} className="flex items-center gap-2 text-sm">
              <input type="radio" name="vs-gender" value={g} checked={form.gender === g} onChange={set("gender")} />
              {g === "female" ? "Female" : "Male"}
            </label>
          ))}
        </div>
        {err("gender")}
      </fieldset>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.smoking} onChange={set("smoking")} /> Do you smoke?
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.bloodPressureMedication} onChange={set("bloodPressureMedication")} />
        Do you take blood-pressure medication?
      </label>
      <div>
        <label htmlFor="vs-diabetes" className="text-sm font-medium">Diabetes</label>
        <select id="vs-diabetes" className={input} value={form.diabetes} onChange={set("diabetes")}>
          <option value="no">No</option>
          <option value="type1">Type 1</option>
          <option value="type2">Type 2</option>
        </select>
      </div>

      <div role="status" aria-live="polite" className="text-sm">
        {limitLine && <p>Your next scan is available from {limitLine}</p>}
        {notice && (
          <div className="rounded-md bg-muted p-3">
            <p>{notice.text}</p>
            {notice.next && <p className="mt-1">Your next scan is available from {notice.next}</p>}
            {notice.link && (
              <a href={notice.link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-medium text-primary underline">
                Open the app in its own tab
              </a>
            )}
          </div>
        )}
      </div>

      <Button type="submit" className="w-full" disabled={busy || !!limitLine}>
        {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Starting…</> : "Start face scan"}
      </Button>
    </form>
  );
}

// ---------- after coming back from VivaScore ----------

function Finishing({ faceScanId, onComplete }) {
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
        <VivaScoreHopScreen title="Scan complete" text="Saving your pulse and blood pressure…" />
      )}
      {state === "slow" && (
        <>
          <p>Your new readings may take a few minutes to appear.</p>
          <Button type="button" variant="outline" onClick={run}>Check again</Button>
        </>
      )}
      {state === "error" && (
        <>
          <p role="alert">We couldn't load your readings. Please try again.</p>
          <Button type="button" variant="outline" onClick={run}>Try again</Button>
        </>
      )}
    </div>
  );
}
