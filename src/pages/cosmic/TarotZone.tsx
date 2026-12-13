import { useEffect, useState } from "react";
import { Button, Kicker } from "../../components/ui";
import { loadTarotLibrary, type TarotCard, type TarotLibrary } from "../../services/cosmicLibrary";
import { type Page } from "../../types";
import { CosmicSubPage } from "./Cosmic";

export function TarotZone({ setPage }: { setPage: (p: Page) => void }) {
  const [library, setLibrary] = useState<TarotLibrary | null>(null);
  const [selected, setSelected] = useState<TarotCard | null>(null);
  const [isReversed, setIsReversed] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { let live = true; loadTarotLibrary().then((value) => live && setLibrary(value)).catch(() => live && setError("The tarot library could not be loaded. Please refresh and try again.")); return () => { live = false; }; }, []);
  const draw = () => { if (!library?.cards.length || drawing) return; setDrawing(true); window.setTimeout(() => { const card = library.cards[Math.floor(Math.random() * library.cards.length)]; setSelected(card); setIsReversed(Math.random() < .35); setDrawing(false); }, 650); };
  return <CosmicSubPage setPage={setPage} title="A tarot moment" subtitle="A small, playful card draw for reflection. It does not predict the future.">
    <section className="tarot-zone"><div className={`tarot-deck ${drawing ? "shuffling" : ""}`} aria-label={drawing ? "Shuffling tarot deck" : "A deck of tarot cards"}>{[0,1,2,3,4,5,6].map((item) => <div className="tarot-back" key={item} style={{ "--card-x": `${(item - 3) * 14}px`, "--card-rotation": `${(item - 3) * 7}deg` } as React.CSSProperties}><span>✦<br/>☾</span></div>)}</div><div className="tarot-actions"><Kicker>Pause, breathe, and draw</Kicker><h2>What might be useful to reflect on?</h2><p>Choose a card as a creative prompt. Keep what resonates; leave the rest.</p><Button variant="cosmic" icon="spark" onClick={draw} disabled={!library || drawing}>{drawing ? "Shuffling…" : selected ? "Draw another card" : "Draw a card"}</Button>{library && <small>{library.card_count} illustrated-reference cards · meanings from the supplied tarot collection</small>}{error && <p role="status" className="cosmic-error">{error}</p>}</div>
    {selected && <article className={`tarot-reveal ${isReversed ? "reversed" : ""}`} aria-live="polite"><div className="tarot-card-face"><small>{selected.arcana}{selected.suit ? ` · ${selected.suit}` : ""}</small><span>{selected.name}</span><i>✦</i></div><div><Kicker>{isReversed ? "Reversed" : "Upright"} · reflective reading</Kicker><h2>{selected.name}</h2><p>{isReversed ? selected.reversed : selected.upright}</p><h3>Traditional symbolism</h3><p>{selected.traditionalSymbolism}</p><h3>A question to sit with</h3><p>{selected.reflection}</p><h3>A gentle next step</h3><p>{selected.action}</p><small>For personal reflection and entertainment. Tarot is not a substitute for professional, medical, financial, or legal guidance.</small></div></article>}
    <footer className="tarot-source">Traditional reference: <a href="https://www.gutenberg.org/ebooks/43548" target="_blank" rel="noreferrer">A. E. Waite, <i>The Pictorial Key to the Tarot</i> (Project Gutenberg)</a>. Dataset interpretations are presented in brief paraphrase.</footer></section>
  </CosmicSubPage>;
}
