# Address search with suggestions and a map

Members type their address. As they type, South African address suggestions appear, like Google Maps or Uber. When they pick one, a map shows the spot with a pin they can drag to fine-tune it.

## 1. Find every address field first
Before building, list every place the app asks for or shows an address. For example: Profile (home address), pharmacy delivery, consultation booking, emergency or "near me", nurse home visits, sign-up.

Every one of them must use the new component below. Report the list in your reply.

## 2. One reusable component: `src/components/address/AddressInput.jsx`
- **Search box** with the label "Address" (translated, see §6).
  - After 3 or more characters, show up to 5 suggestions in a dropdown under the box. Wait about 250 ms after typing stops before searching.
  - Suggestions are limited to **South Africa**, and biased towards the member's current location when the browser has given it.
  - Keyboard: arrow keys move through the suggestions, Enter picks one, Esc closes the list. Screen-reader friendly (combobox pattern).
  - Show a small spinner while loading. Show "No matches. Keep typing or drop a pin on the map" if nothing is found.
- **Picking a suggestion** fills the structured fields (§4) and shows the map.
- **Map** under the box, about 220 px high, rounded like the other cards.
  - It shows a pin on the chosen spot. The member can **drag the pin** or tap the map to move it. Many South African homes have no exact match in map data, so the pin is what counts for delivery and nurse visits.
  - When the pin moves, look up the nearest address (reverse geocode) and update the text. Keep the member's own typed street line if they edited it.
- **"Use my current location"** button: asks the browser for location, drops the pin there and fills the address. If permission is refused, show a friendly message.
- **Extra fields** under the map:
  - "Unit / complex / building" (optional);
  - "Directions for the driver or nurse" (optional, e.g. gate colour, landmarks, "behind the spaza shop").
- **Edit mode:** an existing saved address shows its text and map straight away.
- **Low-data mode:** don't load the map automatically. Show a "Show map" button. Suggestions still work.
- **Fallback:** if the map or suggestions fail to load, the member can still type the full address by hand and save it.

## 3. Map provider: Google first, free fallback for the demo
- **Google**, once the secret `GOOGLE_MAPS_BROWSER_KEY` is set:
  - use the Maps JavaScript API with the Places API (New) autocomplete suggestions;
  - use session tokens so one search and pick counts as one session;
  - use the Geocoding API for reverse lookups.
  - The key reaches the browser through a small backend function, `mapsConfig`. It returns `{ provider: "google", key }` to signed-in users and `{ provider: "osm" }` when no key is set. Never hard-code the key.
- **OpenStreetMap fallback** while no Google key exists, so the demo works today:
  - suggestions and reverse lookups from Photon (`https://photon.komoot.io/api/`), limited to South Africa (`bbox` for SA, or filter `countrycode == "ZA"`);
  - map with Leaflet and OSM tiles, with the "© OpenStreetMap contributors" attribution shown on the map;
  - keep the calls light (debounce, no calls on every keystroke under 3 characters).
- Both providers sit behind the same component, so swapping needs no other change.
- Show the provider in the admin Integrations page: "Maps: Google (active)" or "Maps: OpenStreetMap (no Google key yet)".

## 4. What gets saved
Save a structured address wherever an address is stored today. Keep the old free-text field filled too, so nothing that reads it breaks.

```
address: {
  formatted, street, unit, suburb, city, province, postal_code, country: "ZA",
  lat, lng, place_id, provider, directions
}
```

- Only the member, and staff working on that member's consultation or delivery (via careDesk), may read it. Follow the existing RLS pattern.
- Nurses and pharmacy screens show the address text, the directions and a small map with the pin. Add an "Open in Google Maps" link (`https://www.google.com/maps/search/?api=1&query=LAT,LNG`) so drivers or nurses can navigate.

## 5. Privacy (POPIA)
- The address is personal information. Only ask for it where it is needed.
- Ask for location only when the member taps "Use my current location", never on page load.
- Add a line to the Privacy policy saying we store your address and pin for deliveries and visits, and that suggestions and maps come from Google Maps (or OpenStreetMap).
- Include the address in the member's data export.

## 6. Languages
All labels, buttons, hints and messages go in all five locale files (en, zu, xh, sn, af), using the same draft-translation rules as before. Street names stay as they come from the map provider.

## Do not
- Do not edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`.
- Do not change AppSwitch values. Do not delete records.

## When done, reply with
- The list of address fields you found, and which now use AddressInput.
- Files added and changed.
- Confirmation that the OpenStreetMap fallback works now: type "12 Long Street, Cape Town" and pick a suggestion.
