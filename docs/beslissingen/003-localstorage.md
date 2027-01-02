# Decision: Store satellites in localStorage

## Context

OrbitControl is specified as a single-user application without a server or account system. Users need named satellites to survive a page refresh, including placed components, rotations, colors, logos, and specializations. The project remains small and uses plain browser technologies.

## Alternatives

- Keep designs only in memory, losing them on refresh.
- Use a remote database and server with accounts or synchronization.
- Use IndexedDB for a larger, more complex browser-side data store.
- Use browser `localStorage` for the small saved satellite list.

## Chosen solution

Use `localStorage` through `storage.js`. Save validated satellite records as JSON under the current application key. Convert imported logos to persistable PNG or JPEG data URLs before saving. Add the two fictional examples only when the storage key is absent. Validate loaded records, skip malformed entries, and report read or write failures. Recalculate simulation and mission results from saved components instead of trusting stored totals.

## Advantages

- Saved designs survive refreshes without server setup or accounts.
- The browser API and JSON records are straightforward for a beginner to inspect and understand.
- Keeping storage calls in one module makes validation and error handling easier to maintain and test.

## Limitations

- Data belongs to one browser profile and can disappear if site storage is cleared; there is no synchronization or sharing.
- Browser storage has limited capacity, and image data URLs consume space. A full or unavailable store prevents saving.
- The design does not provide multi-user access, cross-device continuity, or database queries.
