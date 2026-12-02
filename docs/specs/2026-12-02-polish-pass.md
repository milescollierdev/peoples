# Polish pass: cleaner, smoother, more consistent

The aim is to make the whole app feel clean and fluid. **Change presentation only, not behaviour.** Every flow, rule, entity, function and route must work exactly as now.

## Don't touch (not even styling)
- **NSFAS sign-in:** NsfasSignInSheet, `nsfasFaceLogin`, and the admin skip.
- **Memberships and payments:** Plans, Trial, Membership, PaymentMethod, HealthPlan, prices, and the membership/trial logic.
- **Nurse consult flow:** CareRoom, CareTeam, ConsultRoom, Consult, IntakePanel, and `finalizeConsultation`.
- **VivaScore files:** `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, and `src/pages/HealthScanReturn.jsx`.

## 1. Consistent look
- Create one small set of shared styles/components and use it on every other screen:
  - page container and page header,
  - section heading,
  - card (one radius, border and padding),
  - primary and secondary buttons (from `@/components/ui/button`),
  - status badge,
  - list row.
- Keep the current colours, fonts and brand ("Peoples"). Unify spacing (one scale), corner radius and shadows.
- **Bottom navigation:** one tidy bar on member screens (Home, Scan, Symptoms, Pharmacy, Profile) with icons and labels. The active tab is highlighted, and it respects the phone's safe area. Hide it on sign-in/onboarding and inside the excluded screens if it doesn't already show there.

## 2. Smooth transitions and loading
- A gentle fade/slide (≤200 ms) when changing pages. Respect `prefers-reduced-motion` (no animation then).
- Replace full-screen spinners with **skeleton placeholders** shaped like the content (cards, rows), so nothing jumps when data arrives.
- Buttons show a small inline spinner and are disabled while their action runs. No double submits.

## 3. Friendly empty and error states
- One shared EmptyState: an icon, a one-line explanation and one clear next-step button (for example, "No scans yet" → "Start a facial health scan").
- One shared ErrorState: a plain-language message plus a **Try again** button that re-runs the load. Never show raw error text or stack traces to members.
- Use these on Home, Scan results, Symptoms, Pharmacy, Profile, VisitDetail and PrescriptionDetail.

