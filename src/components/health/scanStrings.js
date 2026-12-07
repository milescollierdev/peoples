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
  zu: {
    title: "Ukuskena impilo ngobuso",
    intro: "Ukuskena ubuso bakho ngekhamera okuthatha umzuzu owodwa kukala ukushaya kwenhliziyo nomfutho wegazi. Sebenzisa ukukhanya okuhle nokulinganayo, unganyakazi futhi ugcine ubuso bakho ngaphakathi kohlaka.",
    age: "Iminyaka", height: "Ubude (cm)", weight: "Isisindo (kg)",
    sex: "Ubulili ngesikhathi sokuzalwa", female: "Owesifazane", male: "Owesilisa",
    smoke: "Uyabhema?", bpMeds: "Uthatha imithi yomfutho wegazi?",
    diabetes: "Isifo sikashukela", no: "Cha", type1: "Uhlobo 1", type2: "Uhlobo 2",
    nextScan: "Ukuskena kwakho okulandelayo kuzotholakala kusukela ngo-{when}",
    openOwnTab: "Vula i-app kuthebhu yayo",
    starting: "Kuyaqala…", start: "Qala ukuskena ubuso",
    frame: "Ukuskena ubuso akusebenzi ngaphakathi kwewindi lokubuka kuqala noma elifakwe kwelinye. Vula i-app kuthebhu yayo yesiphequluli (noma kufoni yakho) ukuze uskene.",
    startFail: "Asikwazanga ukuqala ukuskena. Sicela uzame futhi.",
    notNow: "Awukwazi ukuskena ubuso manje.",
    opening: "Kuvulwa ukuskena kobuso bakho…",
    openingHint: "Bamba ifoni yakho ilingane namehlo endaweni ekhanya kahle. Uzobuyela lapha ngokushesha uma sekuqediwe.",
    complete: "Ukuskena kuqediwe",
    saving: "Kugcinwa ukushaya kwenhliziyo nomfutho wegazi…",
    slow: "Imiphumela yakho emisha ingathatha imizuzu embalwa ukuvela.",
    checkAgain: "Hlola futhi",
    loadFail: "Asikwazanga ukulayisha imiphumela yakho. Sicela uzame futhi.",
    tryAgain: "Zama futhi",
    errAge: "Faka iminyaka esuka ku-13 kuya ku-120.",
    errHeight: "Faka ubude obusuka ku-120 kuya ku-220 cm (inombolo ephelele).",
    errWeight: "Faka isisindo esisuka ku-30 kuya ku-300 kg (inombolo ephelele).",
    errGender: "Khetha owesilisa noma owesifazane.",
    returning: "Ubuyiselwa emiphumeleni yakho…",
    faceScan: "Ukuskena ubuso",
    notCompleted: "Ukuskena akuqedanga. Sicela uzame futhi.",
    hintCamera: "Qinisekisa ukuthi le sayithi ivunyelwe ukusebenzisa ikhamera nokuthi ayikho enye i-app eyisebenzisayo.",
    hintLight: "Zama futhi endaweni ekhanya kahle futhi unganyakazi.",
    backToScan: "Buyela ekuskeneni",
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
