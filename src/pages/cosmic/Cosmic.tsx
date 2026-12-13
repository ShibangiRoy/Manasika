import { useEffect, useState } from "react";
import { Icon } from "../../components/Icon";
import { Button, Kicker, Modal, Tag } from "../../components/ui";
import { zodiacFromBirthDate, zodiacInfo, type ZodiacSign, zodiacSigns } from "../../data/zodiac";
import { localDateKey, useCurrentTime } from "../../lib/dates";
import { useSavedState } from "../../lib/storage";
import { getDatasetReflection } from "../../services/cosmicDataset";
import { type Page } from "../../types";

export function Cosmic({ setPage }: { setPage: (p: Page) => void }) {
  const now = useCurrentTime();
  const [storedSign, setSign] = useSavedState<ZodiacSign>("manasika.cosmic.sign.v1", "Libra");
  const sign: ZodiacSign = zodiacSigns.includes(storedSign) ? storedSign : "Libra";
  const [birthDate, setBirthDate] = useSavedState("manasika.cosmic.birthdate.v1", "");
  const [savedAffirmations, setSavedAffirmations] = useSavedState<string[]>("manasika.cosmic.affirmations.v1", []);
  const [otherSign, setOtherSign] = useState<ZodiacSign>("Aries");
  const [compatibilityOpen, setCompatibilityOpen] = useState(false);
  const [celebration, setCelebration] = useState(false);
  const [datasetReflection, setDatasetReflection] = useState<string | null>(null);
  const signInfo = zodiacInfo[sign];
  const dayNumber = Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86_400_000);
  const localDay = localDateKey(now);
  const dailyMessage = datasetReflection || signInfo.messages[(dayNumber + zodiacSigns.indexOf(sign)) % signInfo.messages.length];
  useEffect(() => {
    let active = true;
    setDatasetReflection(null);
    getDatasetReflection(sign, localDay).then((reflection) => {
      if (active) setDatasetReflection(reflection);
    });
    return () => { active = false; };
  }, [sign, localDay]);
  const affirmation = `I can move at my own pace; ${signInfo.traits[0].toLowerCase()} can begin with one small choice.`;
  const birthdayToday = !!birthDate && birthDate.slice(5) === localDateKey(now).slice(5);
  const compatibilityText = zodiacInfo[otherSign].element === signInfo.element
    ? `Both signs are traditionally associated with ${signInfo.element.toLowerCase()} energy. You might explore shared communication styles while staying curious about individual differences.`
    : `${sign} and ${otherSign} are traditionally associated with different elements. A playful conversation can explore how different perspectives complement or challenge one another.`;
  return (
    <div className="page cosmic-page">
      <div className="cosmic-sky">
        <span className="cosmic-stars">· ✦　˚　✧　·　✦　˚　✧　·</span>
        <Kicker>Cosmic Corner</Kicker>
        <h1>A little wonder for your day.</h1>
        <small>{now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })} · local date</small>
        <p>
          Positive astrology-inspired reflection, offered for entertainment—not as psychology,
          prediction, or life advice.
        </p>
        <div className="cosmic-message">
          <span>{signInfo.symbol}</span>
          <div>
            <small>TODAY’S MESSAGE FOR {sign.toUpperCase()}</small>
            <h2>{dailyMessage}</h2>
            <p>This gentle prompt changes with the selected sign and your device’s local date.</p>
          </div>
        </div>
      </div>
      <section className="zodiac-profile">
        <div className="zodiac-selector">
          <Kicker>My zodiac profile</Kicker>
          <h2>Meet your celestial archetype</h2>
          <p>
            Select your sign, or use your date of birth. These are playful traditional
            interpretations.
          </p>
          <label className="field">
            <span>Your zodiac sign</span>
            <select value={sign} onChange={(e) => setSign(e.target.value as ZodiacSign)}>
              {zodiacSigns.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Date of birth <small>Optional · stored on this device</small></span>
            <input type="date" max={localDateKey(now)} value={birthDate} onChange={(event) => { const value = event.target.value; setBirthDate(value); const derived = zodiacFromBirthDate(value); if (derived) setSign(derived); }} />
          </label>
          <Button
            variant="cosmic"
            icon="spark"
            onClick={() =>
              document.querySelector(".zodiac-card")?.scrollIntoView({ behavior: "smooth" })
            }
          >
            Explore {sign}
          </Button>
        </div>
        <div className="zodiac-card">
          <div className="constellation">
            ✦<i />✧<i />✦<i />·
          </div>
          <span className="big-zodiac">
            {signInfo.symbol}
          </span>
          <small>{sign.toUpperCase()} · {signInfo.element.toUpperCase()}</small>
          <h2>{signInfo.archetype}</h2>
          <p>
            Traditionally, {sign} is associated with {signInfo.traits.map((trait) => trait.toLowerCase()).join(", ")}. This is a cultural reflection, not a personality assessment.
          </p>
          <div>
            {signInfo.traits.map((trait) => <Tag key={trait}>{trait}</Tag>)}
          </div>
        </div>
      </section>
      <section className="affirmation-card">
        <span>☾</span>
        <div>
          <small>COSMIC AFFIRMATION</small>
          <h2>“{affirmation}”</h2>
          <Button
            variant="secondary"
            onClick={() => setSavedAffirmations((items) => items.includes(affirmation) ? items.filter((item) => item !== affirmation) : [affirmation, ...items])}
          >
            {savedAffirmations.includes(affirmation) ? "Saved privately · remove" : "Save affirmation"}
          </Button>
        </div>
      </section>
      <section className="cosmic-bottom">
        <article>
          <Icon name="heart" />
          <h3>Friendship compatibility</h3>
          <p>
            Explore traditional communication styles and shared interests—never relationship
            outcomes.
          </p>
          <Button variant="ghost" onClick={() => setCompatibilityOpen(true)}>
            Choose two signs
          </Button>
        </article>
        <article>
          <Icon name="spark" />
          <h3>Birthday constellation</h3>
          <p>{birthdayToday ? `Happy birthday, ${sign}! May the year ahead make room for curiosity, rest, and your own pace.` : "A positive greeting, affirmation, and reflection for your next year."}</p>
          <Button variant="ghost" onClick={() => setCelebration((shown) => !shown)}>{celebration ? "Hide celebration" : birthdayToday ? "Open birthday note" : "Preview celebration"}</Button>
          {celebration && <p className="cosmic-celebration">Happy birthday, {sign}! May the year ahead make room for curiosity, rest, and your own pace.</p>}
        </article>
      </section>
      <section className="cosmic-tools">
        <Kicker>Explore the sky</Kicker>
        <h2>Three new ways to wander</h2>
        <p>Browse the zodiac library, draw a reflective tarot card, or explore how ideas connect across the supplied astrology collections.</p>
        <div className="cosmic-tool-grid">
          <article><span className="cosmic-tool-mark">✧</span><h3>Zodiac atlas</h3><p>Sign profiles, dataset notes on transits, retrogrades, lunar and solar themes.</p><Button variant="ghost" onClick={() => setPage("zodiac-atlas")}>Open zodiac atlas</Button></article>
          <article><span className="cosmic-tool-mark">☾</span><h3>Tarot reflection</h3><p>Explore a card, its traditional symbolism, and a gentle reflection prompt.</p><Button variant="ghost" onClick={() => setPage("tarot")}>Visit tarot</Button></article>
          <article><span className="cosmic-tool-mark">✦</span><h3>Planetary knowledge graph</h3><p>Choose a minimal or maximal planetary scope to explore the linked cosmic collections.</p><Button variant="ghost" onClick={() => setPage("astro-graph")}>Choose graph scope</Button></article>
        </div>
      </section>
      {compatibilityOpen && <Modal title="Friendship communication styles" close={() => setCompatibilityOpen(false)}><p>This is a playful, traditional astrology reflection—not a measure of compatibility or an outcome forecast.</p><label className="field"><span>Compare {sign} with</span><select value={otherSign} onChange={(event) => setOtherSign(event.target.value as ZodiacSign)}>{zodiacSigns.map((item) => <option key={item}>{item}</option>)}</select></label><div className="recommendation-result"><Icon name="heart" /><div><h3>{sign} + {otherSign}</h3><p>{compatibilityText}</p></div></div><div className="modal-actions"><Button onClick={() => setCompatibilityOpen(false)}>Done</Button></div></Modal>}
    </div>
  );
}

export function CosmicSubPage({ title, subtitle, children, setPage }: { title: string; subtitle: string; children: React.ReactNode; setPage: (p: Page) => void }) {
  return <div className="page cosmic-page cosmic-subpage"><header className="cosmic-subhead"><Button variant="ghost" onClick={() => setPage("cosmic")} icon="arrow">Cosmic Corner</Button><Kicker>Cosmic Corner</Kicker><h1>{title}</h1><p>{subtitle}</p></header>{children}</div>;
}
