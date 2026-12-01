# Replace the AI-estimated vitals with real VivaScore measurements

The attached .txt files are finished, tested code. **Create each file at the exact path given, with the exact content, without rewriting it.** (They are .txt only because chat attachments can't be .ts/.jsx; drop the .txt.)

| Attachment | Create at |
|---|---|
| `vivascore-entry.ts.txt` | `base44/functions/vivascore/entry.ts` (new backend function named **vivascore**) |
| `VivaScoreProfile.jsonc.txt` | `base44/entities/VivaScoreProfile.jsonc` |
| `VivaScoreObservationCache.jsonc.txt` | `base44/entities/VivaScoreObservationCache.jsonc` |
| `VivaScoreStep.jsx.txt` | `src/components/health/VivaScoreStep.jsx` |
| `HealthScanReturn.jsx.txt` | `src/pages/HealthScanReturn.jsx` |

## Changes to existing code

1. **Entity security:** VivaScoreProfile and VivaScoreObservationCache: only admins may create, read, update or delete. Regular users have no access. The vivascore function uses the service role.

2. **FaceScan entity:** add these optional fields and change nothing else:
   - `vitals_source`: string, enum `["vivascore"]`
   - `vivascore_results`: array of objects `{ type: string, name: string, value: string, date: string, status: string }`
   - `vivascore_measured_at`: string, format date-time

3. **App.jsx:** add the route `/health-scan/return` → `HealthScanReturn`. It must not need the membership or trial checks, and must not appear in navigation. It only reads the query string and redirects to `/scan`.

4. **analyzeFaceScan function:** it must **no longer estimate** blood pressure, pulse or temperature from the photo. Remove those from the AI prompt and the response schema, and return `vitals: {}`. Keep everything else it does (identity check, photo quality, summary, health score, observations).

5. **Scan page (`src/pages/Scan.jsx`):**
   - After the photo check succeeds and the FaceScan record is created (with empty `vitals`), show a new stage, **"Measure your vitals"**, that renders:
     ```jsx
     <VivaScoreStep
       faceScanId={scan.id}
       profile={{ ageInYears: <age from ID number, as now>, heightInCm: <height_cm>, weightInKg: <weight_kg>, gender: undefined }}
       onComplete={() => /* reload the latest FaceScan, then show ScanResult as today */}
     />
     ```
     `import VivaScoreStep, { isVivaScorePending } from '@/components/health/VivaScoreStep';`
   - **When the Scan page loads:** if `isVivaScorePending()` is true and the latest FaceScan's id equals `sessionStorage.getItem('healthScanFaceScanId')`, go straight to the "Measure your vitals" stage for that FaceScan, skipping the photo step. VivaScoreStep then saves the readings and calls `onComplete`.
   - If the latest FaceScan has empty vitals (no `vitals_source`), show the "Measure your vitals" stage for it instead of an empty result.
   - Don't change membership, trial, MedicineOrder or cycle logic.

6. **ScanResult / ScanVitals / anywhere vitals are shown (including the nurse's CareRoom and VisitDetail):**
   - Remove **temperature** from display. VivaScore doesn't measure it.
   - Show pulse and blood pressure only when present, otherwise "Not measured".
   - When `vitals_source === "vivascore"`, label them "Measured by VivaScore camera scan".
   - Optionally list `vivascore_results` (name, value, status) under the vitals.

7. **symptomTriage and finalizeConsultation (nurse summary, possible conditions):** use `vitals` only when `vitals_source === "vivascore"`. Otherwise treat vitals as not available. Never use or mention temperature from a face scan.

8. **Don't** change the vivascore function, VivaScoreStep or HealthScanReturn. Don't add API keys anywhere. The secrets VIVASCORE_ACTIVE_ENVIRONMENT, VIVASCORE_UAT_API_KEY, VIVASCORE_UAT_API_SECRET, VIVASCORE_RETURN_URL and VIVASCORE_DEFAULT_LANGUAGE are added by the owner in Dashboard → Secrets.

When finished, list every file you created or changed.
