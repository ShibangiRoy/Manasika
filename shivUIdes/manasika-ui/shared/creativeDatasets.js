// Which Creative Space dataset feeds which section. Shared by the browser prompt index
// (src/services/creativeDataset.ts) and the API sync (server/datasetSync.mjs).
//
// Each file is mapped to the section its contents are written for (counted by prompt intent):
//   image_gen_data_engineering.json — 588 of 1,000 prompts are image prompts
//   lyric_generation_prompts.json   — 714 of 1,000 are music/lyric prompts
//   creative_story_narratives.json  — 904 of 1,000 are story prompts
export const creativeDatasetFiles = [
  { key: "image_gen_data_engineering", medium: "image", file: "image_gen_data_engineering.json" },
  { key: "lyric_generation_prompts", medium: "music", file: "lyric_generation_prompts.json" },
  { key: "creative_story_narratives", medium: "story", file: "creative_story_narratives.json" },
];
