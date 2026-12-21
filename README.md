# Smart Sparkies jobs

Offline-first job book for Smart Sparkies Ltd, served at https://app.smartsparkies.co.uk (GitHub Pages).

- Data lives in Supabase (project `smart-sparkies`, London). Access is controlled by sign-in and row-level security; this repository holds no customer data.
- `index.html` is built from `dev/app-source.html` (screens) and `dev/store.js` (offline storage and sync): run `python3 dev/build.py` from the repository root.
- `sw.js` caches the app for offline use. Bump the cache name (`ss-vN`) when `supabase.js` or icons change.
