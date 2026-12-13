# Creative Space datasets

These source files are versioned here and loaded by the Creative Space prompt selector. Each file feeds the section its prompts are written for; the mapping lives in `shared/creativeDatasets.js` and is used by both the browser and the API:

- `image_gen_data_engineering.json` → My Art (588 of 1,000 prompts are image prompts)
- `lyric_generation_prompts.json` → My Music (714 of 1,000 are lyric/music prompts)
- `creative_story_narratives.json` → My Stories (904 of 1,000 are story prompts)

The same records are imported into the persistent backend `creative_dataset_records` database. User-authored prompts and notes are stored separately in `creative_user_inputs`, scoped to the user's anonymous browser account. The client keeps only a compact prompt index in IndexedDB.

The prompt-generation integration uses the dataset's `enhanced_prompt` plus a section-specific prompt wrapper. It does not train or fine-tune model weights.
