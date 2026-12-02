# Polish pass: cleaner, smoother, more consistent

The aim is to make the whole app feel clean and fluid. **Change presentation only, not behaviour.** Every flow, rule, entity, function and route must work exactly as now.

## Don't touch (not even styling)
- **NSFAS sign-in:** NsfasSignInSheet, `nsfasFaceLogin`, and the admin skip.
- **Memberships and payments:** Plans, Trial, Membership, PaymentMethod, HealthPlan, prices, and the membership/trial logic.
- **Nurse consult flow:** CareRoom, CareTeam, ConsultRoom, Consult, IntakePanel, and `finalizeConsultation`.
- **VivaScore files:** `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, and `src/pages/HealthScanReturn.jsx`.

