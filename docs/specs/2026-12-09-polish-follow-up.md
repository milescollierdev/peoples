# Polish pass: follow-up

I checked the preview after your changes. Sideways scrolling, back arrows, Home journey, the Missed visit card, the nurse top bar and "Needs attention" all look right. Three things are left:

1. **Nurse cards still say "Member".** In the nurse portal (desktop), the "Needs attention" card (Mon 07 Dec 13:05) and the "Recently seen" cards still show the title **"Member"**, not the patient's name. The summary text underneath does name the patient ("Miles Collier reports a sore throat…"), so the data exists. Find why the name lookup falls back to "Member" (wrong field, the nurse role can't read that record, or the lookup runs before the data loads) and fix it, so every card shows the patient's full name with age and sex when known. Show "Member" only if there really is no name. Tell me what the cause was.

2. **Two member lines still in English** (in isiXhosa):
   - Pharmacy: the status line under the order's status heading, e.g. "Handed to you at your address" under "Ihanjisiwe". The timeline steps below it are translated, but this summary line isn't.
   - Scan page: the line under the start button: "You can withdraw consent or ask us to delete your data any time in Profile → My data." If this line lives in one of the four protected VivaScore files, **don't edit it**; just tell me which file it's in.
   Add them to all five locale files.

3. **Review before sending a prescription:** you said the medicines can't be listed because the script is written when the visit closes. The nurse still types or picks the medicines in the close-visit form before pressing the button, so show **what the nurse has entered in that form** (medicine, strength, directions) in the review panel. Read it from the form state, not from a saved script. Display only: don't change how or when the script is created, and never change what the nurse entered.

Same rules: don't touch the four VivaScore files, no AppSwitch changes, no record changes or deletions. Report what you changed per item.
