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

## 2. Scan page (`src/pages/Scan.jsx`)

- **Remove the photo step entirely:** no ScanCapture, no UploadPrivateFile, and no call to `analyzeFaceScan` from this page.
- New flow: intro → body metrics form if height/weight are missing (as now) → **VivaScoreStep** → result.
- Render it like this:
  ```jsx
  import VivaScoreStep, { pendingFaceScanId } from '@/components/health/VivaScoreStep';

  <VivaScoreStep
    faceScanId={openScanWithoutReadings?.id}          // latest FaceScan in the current open visit that has no vitals_source, else undefined
    createFaceScan={async () => (await base44.entities.FaceScan.create({ vitals: {} /* + any required fields with neutral values, no identity values */ })).id}
    profile={{ ageInYears: age ?? undefined, heightInCm: me?.height_cm, weightInKg: me?.weight_kg, gender: undefined }}
    onComplete={finishVitals}                          // reload the FaceScan and show the result
  />
  ```
- **On page load:** if `pendingFaceScanId()` returns an id (the person is coming back from VivaScore), go straight to the VivaScoreStep stage and pass that id as `faceScanId`. VivaScoreStep then saves the readings and calls `onComplete`.
- If the latest FaceScan in the open visit already has `vitals_source === "vivascore"`, show the result as now.
- Keep membership, trial, MedicineOrder and cycle logic unchanged.

