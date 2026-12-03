# Fix batch 1: bugs from your audit

Fix these findings from your audit. Keep fixes small and local. **Don't touch** anything marked [PROTECTED] (NSFAS sign-in, memberships and payments, nurse consult flow, FaceIdGate, Plans, Trial, PaymentWall, PaymentMethods, PlanCard, Consult, ConsultRoom, CareRoom, CareTeam, IntakePanel, finalizeConsultation, analyzeFaceScan, nsfasFaceLogin) or the `vivascore` function.

## 0. Replace one file exactly
Replace `src/components/health/VivaScoreStep.jsx` with the attached `VivaScoreStep.jsx.txt`, exactly as it is (drop the .txt). It only stops reading old per-tab leftovers and treats scan state without a timestamp as expired (finding 66).

