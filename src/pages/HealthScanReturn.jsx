// Route /health-scan/return – VivaScore sends the browser here after the vitals scan
// (?sessionId=…&success=true|false[&errorCode=…]). Its full https address is the VIVASCORE_RETURN_URL secret.
// Makes no API call: it records the outcome and goes back to /scan, where VivaScoreStep saves the readings.
import React, { useEffect, useRef, useState } from "react";
import { VivaScoreHopScreen } from "@/components/health/VivaScoreStep";
import { useScanText } from "@/components/health/scanStrings";

// Values are scanStrings keys, shown in the app's language.
const HINTS = {
  CAMERA_ERROR: "hintCamera",
  LOW_SNR: "hintLight",
};

function readOutcome() {
  const q = new URLSearchParams(window.location.search);
  return { success: q.get("success") === "true", errorCode: q.get("errorCode") };
}

export default function HealthScanReturn() {
  const [outcome] = useState(readOutcome); // read before anything else
  const s = useScanText();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    window.history.replaceState(null, "", window.location.pathname);
    if (outcome.success) {
      try {
        // localStorage: survives a new tab or a fresh page load (see VivaScoreStep)
        localStorage.setItem("healthScanPending", "1");
        localStorage.setItem("healthScanReturnedAt", new Date().toISOString());
        localStorage.setItem("healthScanStateAt", String(Date.now()));
      } catch { /* ignore */ }
      window.location.replace("/scan");
    } else {
      try { localStorage.removeItem("healthScanPending"); sessionStorage.removeItem("healthScanPending"); } catch { /* ignore */ }
    }
  }, [outcome]);

  if (outcome.success) {
    return <VivaScoreHopScreen title={s("complete")} text={s("returning")} />;
  }
  const hint = outcome.errorCode ? HINTS[outcome.errorCode] : null;
  return (
    <main className="mx-auto max-w-lg p-6">
      <h1 className="text-2xl font-semibold">{s("faceScan")}</h1>
      <div role="alert" className="mt-4">
        <p>{s("notCompleted")}</p>
        {hint && <p className="mt-2 text-muted-foreground">{s(hint)}</p>}
      </div>
      <a href="/scan" className="mt-6 inline-block rounded-md bg-primary px-4 py-3 font-medium text-primary-foreground">
        {s("backToScan")}
      </a>
    </main>
  );
}
