# Source datasets

Prompt/completion datasets that were supplied for Manasika but are **not wired into the app yet**. Nothing here is read at build time or runtime, and nothing here is deployed.

| File | Records | Format |
| --- | --- | --- |
| `source/astro_transits_and_growth.json` | 2,550 | `enhanced_prompt`, `enhanced_completion` |
| `source/positive_astro_reframing.json` | 2,500 | same |
| `source/self_reflection_affirmations.json` | 1,500 | same |
| `source/natal_chart_reflections.json` | 1,000 | same |
| `source/lunar_solar_self_reflection.zip` | 1 JSON file (31 MB unzipped) | same |
| `source/tarot_reading_interpretations.zip` | 1 JSON file (27 MB unzipped) | same |

Datasets the app **does** use live inside the app, under `shivUIdes/manasika-ui/public/data/` (served to the browser) and `shivUIdes/manasika-ui/training/datasets/` (synced into SQLite by the API). To wire one of these in, copy it there and add a loader in `src/services/` or a sync step in `server/datasetSync.mjs`.
