# Fix batch 1: bugs from your audit

Fix these findings from your audit. Keep fixes small and local. **Don't touch** anything marked [PROTECTED] (NSFAS sign-in, memberships and payments, nurse consult flow, FaceIdGate, Plans, Trial, PaymentWall, PaymentMethods, PlanCard, Consult, ConsultRoom, CareRoom, CareTeam, IntakePanel, finalizeConsultation, analyzeFaceScan, nsfasFaceLogin) or the `vivascore` function.

## 0. Replace one file exactly
Replace `src/components/health/VivaScoreStep.jsx` with the attached `VivaScoreStep.jsx.txt`, exactly as it is (drop the .txt). It only stops reading old per-tab leftovers and treats scan state without a timestamp as expired (finding 66).

## App shell
- **#1** Move `/health-scan/return` **outside** ProtectedRoute: it makes no API calls. Then `/scan` handles sign-in as usual.
- **#2** AppEntry: treat `healthScanPending` as pending only if `localStorage.healthScanStateAt` exists and is under 2 hours old.
- **#3** OnboardingPreview: set `localStorage.hv_welcomed = '1'` before navigating home.
- **#4** PageNotFound:
  - Add `<meta name="prerender-status-code" content="404">`.
  - Use member-facing copy: "We couldn't find that page", with a "Go home" button. Remove the developer text.
- **#5** index.html:
  - title "Peoples · Get Well",
  - meta description "Scan, check your symptoms and see a nurse – all in one place.",
  - remove the Base44 favicon reference (no custom icon exists yet).

