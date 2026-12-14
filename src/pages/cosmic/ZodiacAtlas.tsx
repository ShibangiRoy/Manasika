import { useDeferredValue, useMemo, useState } from "react";
import { Button, EmptyState, ErrorState, Kicker, Skeleton, Tag } from "../../components/ui";
import { zodiacInfo, type ZodiacSign, zodiacSigns } from "../../data/zodiac";
import { useSavedState } from "../../lib/storage";
import { useResource } from "../../lib/useResource";
import { type AtlasIndex, type AtlasNote, loadAtlasIndex } from "../../services/cosmicLibrary";
import { type Page } from "../../types";
import { CosmicSubPage } from "./Cosmic";

const filters = ["All", "Transits", "Retrogrades", "Natal", "Lunar & solar"] as const;
type Filter = (typeof filters)[number];
const PAGE = 8;

function matches(note: AtlasNote, index: AtlasIndex, filter: Filter, sign: string, query: string) {
  const source = index.sources[note.s] ?? "";
  const category = (note.c ?? "").toLowerCase();
  const allText = `${note.t} ${note.p ?? ""} ${note.z ?? ""} ${note.a ?? ""} ${note.e ?? ""} ${note.c ?? ""} ${note.b} ${note.x ?? ""}`.toLowerCase();
  const kindMatch = filter === "All"
    || (filter === "Transits" ? source.includes("transit") && category !== "retrograde"
      : filter === "Retrogrades" ? category.includes("retrograde") || allText.includes("retrograde")
        : filter === "Natal" ? source.includes("natal")
          : source.includes("lunar") || source.includes("solar"));
  const signText = (note.z ?? "").toLowerCase();
  const signMatch = !signText || signText.includes(sign) || allText.includes(sign);
  return kindMatch && signMatch && (!query || allText.includes(query));
}

export function ZodiacAtlas({ setPage }: { setPage: (p: Page) => void }) {
  const [storedSign, setSign] = useSavedState<ZodiacSign>("manasika.cosmic.sign.v1", "Libra");
  const sign: ZodiacSign = zodiacSigns.includes(storedSign) ? storedSign : "Libra";
  const atlas = useResource(() => loadAtlasIndex(), { slowAfterMs: 2_500 });
  const [filter, setFilter] = useState<Filter>("All");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  // Filtering 8,000+ notes on every keystroke would make typing lag; React renders it at lower priority.
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  const visible = useMemo(() => {
    const index = atlas.data;
    if (!index) return [];
    return index.records.filter((note) => matches(note, index, filter, sign.toLowerCase(), deferredQuery));
  }, [atlas.data, filter, sign, deferredQuery]);
  const info = zodiacInfo[sign];
  const reset = () => { setFilter("All"); setQuery(""); setLimit(PAGE); };

  return (
    <CosmicSubPage setPage={setPage} title="The zodiac atlas" subtitle="Profiles and reflection notes gathered from the added astrology collections.">
      <div className="zodiac-atlas-layout">
        <section className="zodiac-atlas-grid" aria-label="Choose a zodiac sign">
          {zodiacSigns.map((item) => (
            <button key={item} type="button" aria-pressed={sign === item} className={`zodiac-atlas-tile ${sign === item ? "selected" : ""}`} onClick={() => { setSign(item); setLimit(PAGE); }}>
              <span>{zodiacInfo[item].symbol}</span><b>{item}</b><small>{zodiacInfo[item].element}</small>
            </button>
          ))}
        </section>
        <section className="cosmic-reference-panel">
          <div className="cosmic-reference-profile">
            <span className="big-zodiac">{info.symbol}</span>
            <div>
              <Kicker>{sign} · {info.element}</Kicker>
              <h2>{info.archetype}</h2>
              <p>Traditional cultural associations: {info.traits.join(" · ")}. A reflective profile, not a personality assessment.</p>
            </div>
          </div>
          <div className="cosmic-reference-controls">
            <div className="tag-wrap">
              {filters.map((item) => <Tag key={item} active={filter === item} onClick={() => { setFilter(item); setLimit(PAGE); }}>{item}</Tag>)}
            </div>
            <input aria-label="Search astrology notes" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(PAGE); }} placeholder="Search planets, houses, themes…" />
          </div>
          <p className="cosmic-data-note">Dataset notes are symbolic interpretations, not live planetary calculations. They are not predictions or advice.</p>
          {atlas.error ? (
            <ErrorState title="The atlas couldn’t load" text="Check your connection and try again." onRetry={atlas.reload} />
          ) : atlas.loading ? (
            <div className="cosmic-record-list" aria-busy="true">
              {atlas.slow && <p className="cosmic-count" role="status">Opening the astrology library…</p>}
              {[0, 1, 2].map((item) => <article key={item}><Skeleton lines={3} /></article>)}
            </div>
          ) : visible.length === 0 ? (
            <EmptyState
              icon="moon"
              title="No notes match"
              text={query ? `Nothing for “${query}” with ${sign} and ${filter === "All" ? "any category" : filter}. Try a planet like “Venus” or a theme like “career”.` : `No ${filter.toLowerCase()} notes for ${sign}. Try another category.`}
              action={<Button variant="secondary" onClick={reset}>Reset filters</Button>}
            />
          ) : (
            <>
              <small className="cosmic-count" role="status">Showing {Math.min(limit, visible.length).toLocaleString()} of {visible.length.toLocaleString()} matching notes · {atlas.data?.record_count.toLocaleString()} in the library</small>
              <div className="cosmic-record-list">
                {visible.slice(0, limit).map((note, position) => (
                  <article key={`${note.s}-${position}-${note.t}`}>
                    <small>{(atlas.data?.sources[note.s] ?? "").replaceAll("_", " ")} · {(note.c || "reference").replaceAll("_", " ")}</small>
                    <h3>{note.t}</h3>
                    <p>{note.b}</p>
                    {(note.p || note.h || note.a) && (
                      <div className="tag-wrap">
                        {note.p && <Tag>{note.p}</Tag>}
                        {note.h && <Tag>House {note.h}</Tag>}
                        {note.a && <Tag>{note.a}</Tag>}
                      </div>
                    )}
                  </article>
                ))}
              </div>
              {visible.length > limit && <Button variant="secondary" onClick={() => setLimit((count) => count + PAGE)}>Show more notes</Button>}
            </>
          )}
        </section>
      </div>
    </CosmicSubPage>
  );
}
