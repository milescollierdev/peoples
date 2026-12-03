# Batch D: low-data mode and languages

The same ground rules apply. Never edit the three VivaScore files. The VivaScore scan page itself stays in its own language setting; leave it alone.

## 1. Low-data mode

Profile gets a setting "Save data (low-data mode)":
- Store it on the User record as `low_data` and mirror it to localStorage for instant start-up.
- Turn it ON automatically on first load if `navigator.connection?.saveData` is true or `effectiveType` is `2g`/`slow-2g`, then show a small toast: "Low-data mode is on. You can change it in Profile."

When it is ON:
- Use no decorative images or illustrations. Use text and icons only (lucide icons are fine), and no animations or transitions.
- The trends charts load only when the member taps "Show chart".
- Nurse/member video starts as audio only, with a "Turn on video" button. If Batch C's Daily is active, set its video off at join.
- Polling intervals are doubled. Never go faster than 20 seconds for member screens.
- Show a tiny "Low-data" pill in the header so people know why things look plainer.

Also, always:
- lazy-load routes (`React.lazy`), so members don't download the nurse portal, admin pages or legal pages until they open them;
- serve images with explicit width/height and `loading="lazy"`.

