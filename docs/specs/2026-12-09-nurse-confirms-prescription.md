# The nurse decides the prescription; the AI only suggests

## The problem today
When a nurse closes a visit, the assistant writes the prescription (medicines, strengths, directions) at that moment, from the intake and the conversation. The close-visit form has no medicine fields, so no qualified person sees or decides the medicines before the script is issued. That isn't safe and isn't a valid prescription. From now on **the nurse prescribes**. The AI may only suggest, and nothing reaches the member or the pharmacy until the nurse has checked and confirmed every line.

## 1. A "Medicines" step in the close-visit flow
Add a **Medicines** step to the nurse's close-visit flow, **before** the review panel:
- When the nurse opens this step, the assistant drafts a **suggested** list from the intake, symptom chat and visit notes. It has a clear label: **"Suggested by Ayo – check every line before prescribing."** The draft is created here, no longer when the visit closes.
- Each line shows: medicine name, strength, form, dose and directions (how much, how often, how long), quantity, and the "On formulary" badge (BonCore Acute / BonCap Chronic, information only).
- The nurse must handle **each suggested line individually**: **Accept**, **Edit** or **Remove**. There is no "accept all". The Continue button stays disabled until every suggested line has been accepted, edited or removed, with a line saying how many are left ("2 suggestions still to check").
- **Add medicine:** the nurse can add their own lines. The medicine search uses the active formularies (name, active ingredient, NAPPI), with free text allowed for anything not listed.
- **No medicines needed:** a clear option for visits where nothing is prescribed. It skips the list and the visit closes with no script.
- If the member has any recorded allergies or current medicines, show them at the top of this step.
- If the AI suggestion fails or is slow (more than about 15 seconds), show "No suggestion available, add medicines yourself" and let the nurse continue. The AI must never block the nurse.

## 2. Safety checks run on the nurse's list
- The existing anti-inflammatory (NSAID) warning for dehydration or high blood pressure, and the "On formulary" check, now run live on the nurse's **confirmed lines**, not on an AI-written script. The nurse still has to acknowledge the NSAID warning before continuing.
- No automatic substitutions anywhere. The app never changes what the nurse entered.

## 3. Review and sign
The review panel (already built) now shows the **final list exactly as the nurse confirmed it**, line by line, plus the patient's name and any warnings that were acknowledged. To finish:
- A checkbox: **"I have checked these medicines and I am prescribing them."**
- Below it, the nurse's name, SANC registration number and prescribing authorisation (see section 5).
- The button **"Prescribe and close visit"** is enabled only when the box is ticked. If there are no medicines, the button reads **"Close visit (no medicines)"**.

## 4. The script = exactly what the nurse confirmed
- The prescription/script record is created **only** after the nurse signs, and **only** from the nurse's confirmed lines. The AI must not add, reword or reorder medicines, strengths or directions at this point.
- Translations of the directions for the member's language are for display only. Keep the nurse's original wording on the script and show it under the translation, as today.
- Store on the script: `prescribed_by` (nurse id), prescriber name, SANC number, prescribing authorisation, `confirmed_at`, the AI suggestion as it was shown (`ai_suggestion` snapshot), and for each line whether it was accepted as suggested, edited, or added by the nurse. This is the audit trail: who decided what.
- The script printout and the member's prescription screen show **"Prescribed by [nurse name], SANC [number]"**.
- Existing scripts stay as they are: no changes and no deletions.

## 5. Nurse registration details
- Add to the nurse profile (editable by admins in **Nurse roster**, and visible to the nurse): **SANC registration number** and **prescribing authorisation** (free text, e.g. "Section 56(6) authorisation no. …").
- If a nurse has none on file, they can still complete the step, but the review panel shows an amber warning: "Your SANC number and prescribing authorisation aren't on file. Ask an admin to add them." The script then shows "Prescriber registration not on file". Don't block, because we're still testing. Making this required is a launch item, not part of this change.

## Rules
- Do not edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`.
- No AppSwitch changes, no deletions, no changes to existing visits or scripts.
- Nurse-facing text in English and in the nurse's chosen language, like the rest of the portal.

## Report back
1. Which files and entities changed, and the new fields.
2. Confirmation that no script can be created anywhere in the app without a nurse's signed confirmation. Search for every place a script/prescription record is created and list them.
3. Walk me through a test: open a visit, open Medicines, what Ayo suggests, edit one line, remove one, add one, sign, and what the member and the printout then show.
