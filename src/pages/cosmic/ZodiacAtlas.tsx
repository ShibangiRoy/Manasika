import { useEffect, useState } from "react";
import { Button, Kicker, Tag } from "../../components/ui";
import { zodiacInfo, type ZodiacSign, zodiacSigns } from "../../data/zodiac";
import { useSavedState } from "../../lib/storage";
import { type AstrologyLibrary, loadAstrologyLibrary } from "../../services/cosmicLibrary";
import { type Page } from "../../types";
import { CosmicSubPage } from "./Cosmic";

export function ZodiacAtlas({ setPage }: { setPage: (p: Page) => void }) {
  const [sign, setSign] = useSavedState<ZodiacSign>("manasika.cosmic.sign.v1", "Libra");
  const [library, setLibrary] = useState<AstrologyLibrary | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(8);
  useEffect(() => { let live = true; loadAstrologyLibrary().then((value) => live && setLibrary(value)).catch(() => live && setError("The astrology reference could not be loaded. Please refresh and try again.")); return () => { live = false; }; }, []);
  const visible = (library?.records || []).filter((record) => {
    const source = record.source || "";
    const category = String(record.category || "").toLowerCase();
    const allText = `${record.title || record.name || ""} ${record.planet || ""} ${record.zodiac_sign || ""} ${record.aspect || ""} ${record.event || ""} ${record.category || ""} ${record.traditional_interpretation || ""} ${record.growth_or_reframing || ""}`.toLowerCase();
    const kindMatch = filter === "All" || (filter === "Transits" ? source.includes("transit") && category !== "retrograde" : filter === "Retrogrades" ? category.includes("retrograde") || allText.includes("retrograde") : filter === "Natal" ? source.includes("natal") : source.includes("lunar") || source.includes("solar"));
    const signText = String(record.zodiac_sign || "").toLowerCase();
    const signMatch = !signText || signText.includes(sign.toLowerCase()) || allText.includes(sign.toLowerCase());
    return kindMatch && signMatch && (!query || allText.includes(query.toLowerCase()));
  });
  const info = zodiacInfo[sign];
  return <CosmicSubPage setPage={setPage} title="The zodiac atlas" subtitle="Profiles and reflection notes gathered from the added astrology collections.">
    <div className="zodiac-atlas-layout"><section className="zodiac-atlas-grid" aria-label="Choose a zodiac sign">{zodiacSigns.map((item) => <button key={item} className={`zodiac-atlas-tile ${sign === item ? "selected" : ""}`} onClick={() => { setSign(item); setLimit(8); }}><span>{zodiacInfo[item].symbol}</span><b>{item}</b><small>{zodiacInfo[item].element}</small></button>)}</section>
    <section className="cosmic-reference-panel"><div className="cosmic-reference-profile"><span className="big-zodiac">{info.symbol}</span><div><Kicker>{sign} · {info.element}</Kicker><h2>{info.archetype}</h2><p>Traditional cultural associations: {info.traits.join(" · ")}. A reflective profile, not a personality assessment.</p></div></div>
      <div className="cosmic-reference-controls"><div className="tag-wrap">{["All", "Transits", "Retrogrades", "Natal", "Lunar & solar"].map((item) => <Tag key={item} active={filter === item} onClick={() => { setFilter(item); setLimit(8); }}>{item}</Tag>)}</div><input aria-label="Search astrology notes" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(8); }} placeholder="Search planets, houses, themes…" /></div>
      <p className="cosmic-data-note">Dataset notes are symbolic interpretations, not live planetary calculations. They are not predictions or advice.</p>
      {error && <p role="status" className="cosmic-error">{error}</p>}
      {!library && !error && <p>Opening the astrology library…</p>}
      {library && <><small className="cosmic-count">Showing {Math.min(limit, visible.length)} of {visible.length} matching notes · {library.record_count.toLocaleString()} records in library</small><div className="cosmic-record-list">{visible.slice(0, limit).map((record, index) => <article key={`${record.source}-${record.source_row}-${index}`}><small>{String(record.source).replaceAll("_", " ")} · {String(record.category || "reference").replaceAll("_", " ")}</small><h3>{String(record.title || record.name || record.event || `${record.planet || "Celestial"} reflection`)}</h3><p>{String(record.traditional_interpretation || record.emotional_themes || record.growth_or_reframing || record.interpretation || record.description || record.astronomical_fact || "A reference entry from the supplied astrology dataset.")}</p>{(record.planet || record.house || record.aspect) && <div className="tag-wrap">{record.planet && <Tag>{String(record.planet)}</Tag>}{record.house && <Tag>House {String(record.house)}</Tag>}{record.aspect && <Tag>{String(record.aspect)}</Tag>}</div>}</article>)}</div>{visible.length > limit && <Button variant="secondary" onClick={() => setLimit((n) => n + 8)}>Show more notes</Button>}{visible.length === 0 && <p>No matching dataset notes. Try another sign, category, or search.</p>}</>}
    </section></div>
  </CosmicSubPage>;
}
