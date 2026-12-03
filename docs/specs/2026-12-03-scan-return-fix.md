# Fix: the scan return lands on the onboarding screen and readings are never saved

## What happened
On the morning of 3 Dec, two VivaScore sessions started fine (logs show RequestSession 200 at 08:30 and 08:32 UTC). But no `applyToFaceScan` call followed, and the owner saw the "Peoples · Get Well · Swipe to continue" onboarding screen instead of the scan.

The return from VivaScore is a full page load, and on phones it can open in a new tab or a fresh browser context. Both the onboarding flag (`sessionStorage.hv_welcomed`) and the scan's pending state lived in **per-tab sessionStorage**, so both were empty on return.

## 1. Replace two files exactly
Replace these files with the attached versions, exactly as they are (drop the .txt ending, don't rewrite anything):
- `VivaScoreStep.jsx.txt` → `src/components/health/VivaScoreStep.jsx`
- `HealthScanReturn.jsx.txt` → `src/pages/HealthScanReturn.jsx`

What changed in them:
- Scan state now lives in **localStorage** with a 2-hour expiry.
- `isVivaScorePending(id)` accepts the page's id when the stored id was lost.

## 2. Onboarding gate (AppEntry / wherever `hv_welcomed` is read and written)
- Store `hv_welcomed` in **localStorage** instead of sessionStorage. When reading it, accept either, so existing tabs keep working.
- **Never** show the onboarding on `/health-scan/return`.
- **Never** show it on `/scan` while `localStorage.healthScanPending === "1"`.
- Everything else about onboarding stays the same.

