// Face-scan wording in the app's five languages (used by VivaScoreStep and HealthScanReturn).
// Draft translation: needs review by a first-language speaker before launch.
// Follows the language chosen in the app (src/lib/i18n.js); falls back to English.
import { useT } from "@/lib/i18n";

const STRINGS = {
  en: {
    title: "Facial health scan",
    intro: "A one-minute camera scan of your face measures your pulse and blood pressure. Use good, even light, hold still and keep your face in the frame.",
    age: "Age", height: "Height (cm)", weight: "Weight (kg)",
    sex: "Sex assigned at birth", female: "Female", male: "Male",
    smoke: "Do you smoke?", bpMeds: "Do you take blood-pressure medication?",
    diabetes: "Diabetes", no: "No", type1: "Type 1", type2: "Type 2",
    nextScan: "Your next scan is available from {when}",
    openOwnTab: "Open the app in its own tab",
    starting: "Starting…", start: "Start face scan",
    frame: "The face scan can't run inside a preview or embedded window. Open the app in its own browser tab (or on your phone) to scan.",
    startFail: "We couldn't start the scan. Please try again.",
    notNow: "You can't do a face scan right now.",
    opening: "Opening your face scan…",
    openingHint: "Hold your phone at eye level in good, even light. You'll come straight back here when it's done.",
    complete: "Scan complete",
    saving: "Saving your pulse and blood pressure…",
    slow: "Your new readings may take a few minutes to appear.",
    checkAgain: "Check again",
    loadFail: "We couldn't load your readings. Please try again.",
    tryAgain: "Try again",
    errAge: "Enter an age from 13 to 120.",
    errHeight: "Enter a height from 120 to 220 cm (whole number).",
    errWeight: "Enter a weight from 30 to 300 kg (whole number).",
    errGender: "Choose male or female.",
    returning: "Taking you back to your results…",
    faceScan: "Face scan",
    notCompleted: "The scan wasn't completed. Please try again.",
    hintCamera: "Check that this site may use the camera and that no other app is using it.",
    hintLight: "Try again in good, even light and hold still.",
    backToScan: "Back to the scan",
  },
};

export function scanText(lang, key, vars) {
  const value = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  if (!vars) return value;
  return value.replace(/\{(\w+)\}/g, (m, name) => (vars[name] == null ? m : String(vars[name])));
}

// Hook: re-renders when the app language changes.
export function useScanText() {
  const { lang } = useT();
  return (key, vars) => scanText(lang, key, vars);
}
