# Blood pressure risk instead of blood pressure numbers

VivaScore deliberately switches blood pressure **numbers** off: without a cuff, app stores can treat displayed BP numbers as a medical device. Instead VivaScore returns a **blood pressure risk score** (plus other risk scores). The owner has decided to keep BP numbers off. Show the risk score instead.

## 1. Replace one file exactly
Replace `base44/functions/vivascore/entry.ts` with the attached `vivascore-entry.ts.txt`, exactly as it is (drop the .txt, don't rewrite anything).

The only change: after a scan, the FaceScan record's `vivascore_results` now keeps **every** reading VivaScore returned, including `BPRiskScore_Instant`, `HyperTentionRiskProb_Instant` and other risk scores. Before, only a few types were kept.

## 2. Results display (ScanVitals / VivaScoreResults / Home latest-scan card / VisitDetail)
- **Main tiles:** keep the Pulse tile. Replace the Blood pressure tile with this logic:
  - if `vitals.blood_pressure_systolic` **and** `vitals.blood_pressure_diastolic` exist, show "sys/dia mmHg" as now;
  - otherwise, if `vivascore_results` has `BPRiskScore_Instant`, show a **"Blood pressure risk"** tile with that item's `value` and its `status` badge;
  - otherwise show "Not measured".
- **Explanations:** add these one-line explanations to the existing explanation map, in plain words, used exactly:
  - BPRiskScore_Instant: "Your estimated risk of high blood pressure, based on this scan."
  - HyperTentionRiskProb_Instant: "The estimated chance of having high blood pressure."
  - CardiovascularDiseaseRisk_Instant / CardiovascularDiseaseRiskScore_Instant: "Your estimated risk of heart and blood vessel disease."
  - HeartAttackRisk_Instant: "Your estimated risk of a heart attack."
  - StrokeRisk_Instant: "Your estimated risk of a stroke."
  - DiabetesRiskProb_Instant: "The estimated chance of having diabetes."
  - MeanArterialPressure_Instant: **don't show this item at all**. It's a blood pressure number.
- **Ordering:** risk-score items go in a separate group under the vital-sign readings, headed **"Health risk estimates"**. Keep the existing "Wellness estimates from a camera scan. Not a medical diagnosis." line under everything.
- **Never show** any item whose type starts with `BPSystolic`, `BPDiastolic` or `MeanArterialPressure` unless both BP numbers are present in `vitals`.

## 3. Vitals trends (Profile)
- Rename the "Blood pressure" tab to **"BP risk"**. It plots `BPRiskScore_Instant` when its value parses as a number. Otherwise it lists date → value as a simple table.
- If any scans do have BP numbers in `vitals`, keep plotting them under a separate "Blood pressure" tab. Hide that tab when there's no such data.

## 4. Nurse summary and Ayo context (lib/vitals.js, symptomTriage)
- Include the BP risk score and the other risk estimates from `vivascore_results` (name, value, status) in the context, labelled as estimates.
- Never invent BP numbers. If none are stored, write "Blood pressure numbers not measured; BP risk: …".
- **Don't change** the nurse consult screens or `finalizeConsultation` beyond what they already read from vitals.js.

## Don't touch
`src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx`, NSFAS sign-in, memberships and payments, the nurse consult flow, and medication reminders.

When done, list every file you changed.
