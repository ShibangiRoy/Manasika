import { updatePreferences } from "../lib/preferences";
import { Button, PageHeader } from "./ui";

/** Shown on Cosmic Corner pages when the user has turned the section off in Settings. */
export function CosmicOff() {
  return (
    <div className="page">
      <PageHeader eyebrow="Cosmic Corner" title="Cosmic Corner is turned off" text="You chose to hide astrology and tarot. You can turn it back on any time." />
      <Button variant="secondary" onClick={() => updatePreferences({ cosmicEnabled: true })}>Turn Cosmic Corner on</Button>
    </div>
  );
}
