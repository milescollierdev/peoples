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

