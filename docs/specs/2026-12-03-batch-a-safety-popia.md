# Batch A: safety, POPIA and compliance

The owner has asked for these features. They are building blocks for launch.

## Ground rules for every batch
- Do not edit these three files at all:
  - `base44/functions/vivascore/entry.ts`
  - `src/components/health/VivaScoreStep.jsx`
  - `src/pages/HealthScanReturn.jsx`
  
  If something needs to happen around the scan, do it in Scan.jsx or a wrapper.
- Keep the existing look: the ui-kit (Card, SectionHeading, StatusBadge, ListRow, ErrorState, Skeletons, ConfirmDialog), the Peoples branding, and plain, friendly words.
- Big tap targets. Make it idiot-proof: every screen has loading, empty and error states.
- Anything that a launch decision might need to switch off goes in the existing AppSwitch / Launch checklist system, with a clear label and description. Add it to the DEFAULTS in both helpers.

