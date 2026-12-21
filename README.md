# LNH Health

Personal training, nutrition and recovery tracker. Static web app on GitHub Pages, data in Supabase.

## Layout

| Path | What it is |
| --- | --- |
| `docs/` | The app, served by GitHub Pages (plain HTML, CSS and ES modules, no build step) |
| `docs/js/lib/` | Calculations (`calc.js`), database access (`data.js`), UI helpers, barcode scanning |
| `docs/js/views/` | One file per screen |
| `supabase/migrations/` | Database schema. Every table has Row Level Security limited to its owner |
| `supabase/config.jsonc` | Auth settings pushed with `supabase config push` |
| `tools/hevy_clean.py` | Converts a Hevy export's weights to real totals before import (data files never go in this repo) |
| `test/` | Test harness that runs the app against an in-memory fake database |

## Security

- The browser uses only the Supabase publishable key. Row Level Security limits every row to the signed-in user.
- A database trigger rejects sign-ups from any email except the owner's.
- Secret keys (Whoop, Anthropic) will live only in Supabase Edge Function secrets, never in this repo.

## Run locally

```
python -m http.server 5173 --directory docs
```

Open http://localhost:5173. To test screens without signing in, serve the repo root and open `/test/harness.html`.

## Deploy

Push to `main`. GitHub Pages serves `docs/`. Database changes: `supabase db push --remote`.
