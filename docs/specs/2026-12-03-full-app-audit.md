# Full app audit: report only, change nothing

The owner wants "Peoples" to be extremely easy to use and idiot-proof. Before any fixes, please read the **whole** codebase and write a findings report. **Don't change any files in this step.**

## Look for
1. **Bugs:** anything that can crash or render blank, including:
   - undefined access (for example `x.y` when x can be null),
   - missing `await`,
   - unhandled promise rejections,
   - wrong props,
   - imports that don't resolve,
   - effects that loop or run twice with side effects,
   - stale state, and race conditions (double taps creating duplicate records).
2. **Dead ends:** screens with no clear way forward or back, buttons that do nothing, links to routes that don't exist, and states where a member is stuck (for example a care-path step that can never complete).
3. **Data problems:**
   - entity reads not scoped to the current user,
   - records created twice,
   - dates and timezones shown wrongly (members are in South Africa, UTC+2),
   - numbers shown with too many decimals,
   - empty values shown as "undefined", "null" or "NaN".
4. **Forms:**
   - missing validation, or unclear error messages,
   - inputs that accept nonsense (negative weight, letters in numbers, future birth dates),
   - no disabled/loading state while saving,
   - lost input on error.
5. **Confusing UX:**
   - jargon, unclear button labels, or more than one primary action per screen,
   - no feedback after an action (saved / sent / done),
   - destructive actions without confirmation,
   - tiny or cramped mobile layouts (target 360–430 px wide),
   - text that assumes medical knowledge.
6. **Copy:** spelling, inconsistent names (HealthVerify vs Peoples), and inconsistent tone.
7. **Security and privacy:**
   - entities readable by other members,
   - admin-only actions reachable by members,
   - secrets or personal data written to the console.

## Report format
- A numbered list grouped by **page/file**. Each finding has: severity (**critical / high / medium / low**), the exact file and line or area, what goes wrong for a member, and the suggested fix.
- Mark each finding **[PROTECTED]** if it's in NSFAS sign-in, memberships and payments (Plans, Trial, PaymentWall, PaymentMethods, PlanCard, Membership and HealthPlan logic), or the nurse consult flow (CareRoom, CareTeam, ConsultRoom, Consult, IntakePanel, finalizeConsultation). Those will **not** be changed now. Just list them.
- Also mark **[VIVASCORE]** for findings in `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx` or `src/pages/HealthScanReturn.jsx`. Those files are maintained separately.
- End with the top 10 fixes you'd make first.
