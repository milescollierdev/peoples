# Make the VivaScore scan the one and only facial scan

The owner has decided: **the VivaScore camera scan replaces the photo step completely, and the identity check is removed from the scan.**

## 1. Replace two files exactly

Replace the files with the attached versions, exactly as they are (drop the .txt ending, don't rewrite anything):
- `VivaScoreStep.jsx.txt` → `src/components/health/VivaScoreStep.jsx`
- `HealthScanReturn.jsx.txt` → `src/pages/HealthScanReturn.jsx`

What's new in them:
- VivaScoreStep can now create the FaceScan record itself, through a `createFaceScan` prop, right before the scan starts.
- They export `pendingFaceScanId()` and `VivaScoreHopScreen`.
- They show full-screen "Opening your face scan…" and "Scan complete" screens.

