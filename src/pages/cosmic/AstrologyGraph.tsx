import { useEffect, useMemo, useState } from "react";
import { Kicker, Tag } from "../../components/ui";
import { type CosmicGraph, type GraphNode, loadCosmicGraph } from "../../services/cosmicLibrary";
import { type Page } from "../../types";
import { CosmicSubPage } from "./Cosmic";

export function AstrologyGraph({ setPage }: { setPage: (p: Page) => void }) {
  const [graph, setGraph] = useState<CosmicGraph | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [hoverId, setHoverId] = useState("");
  const [kind, setKind] = useState("All");
  const [error, setError] = useState("");
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [cursorPosition, setCursorPosition] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => { let live = true; loadCosmicGraph().then((value) => live && setGraph(value)).catch(() => live && setError("The knowledge map could not be loaded. Please refresh and try again.")); return () => { live = false; }; }, []);
  const nodes = useMemo(() => {
    if (!graph) return [] as GraphNode[];
    const preferred = graph.nodes.filter((node) => ["sign", "planet", "house", "aspect", "theme", "event", "category", "phase", "dataset"].includes(node.kind.toLowerCase()));
    const unique = new Map<string, GraphNode>();
    preferred.sort((a,b) => (b.count - a.count) || a.label.localeCompare(b.label)).forEach((node) => { if (!unique.has(node.id)) unique.set(node.id, node); });
    const chosen = [...unique.values()];
    const byKind = (wanted: string, count: number) => chosen.filter((node) => node.kind.toLowerCase() === wanted).slice(0, count);
    return kind === "All" ? [...byKind("sign",12), ...byKind("planet",14), ...byKind("house",12), ...byKind("aspect",10), ...byKind("theme",10), ...byKind("event",8), ...byKind("phase",6), ...byKind("category",6), ...byKind("dataset",4)].slice(0,72) : byKind(kind === "Zodiac" ? "sign" : kind.toLowerCase(), 48);
  }, [graph, kind]);
  const points = useMemo(() => nodes.map((node,index) => {
    const count = Math.max(nodes.length,1);
    const baseY = 1 - (index / Math.max(count - 1,1)) * 2;
    const radius = Math.sqrt(1-baseY*baseY);
    const theta = Math.PI * (3 - Math.sqrt(5)) * index;
    const baseX = Math.cos(theta)*radius;
    const baseZ = Math.sin(theta)*radius;
    const yaw = pointer.x * .58;
    const pitch = pointer.y * .38;
    const yawX = baseX*Math.cos(yaw) + baseZ*Math.sin(yaw);
    const yawZ = -baseX*Math.sin(yaw) + baseZ*Math.cos(yaw);
    const y = baseY*Math.cos(pitch) - yawZ*Math.sin(pitch);
    const z = baseY*Math.sin(pitch) + yawZ*Math.cos(pitch);
    const perspective = 1 / (1.5 - z*.35);
    return { node, x: 360 + yawX * 265 * perspective, y: 255 + y * 195 * perspective, depth:z, size: Math.max(3.5, Math.min(9, 3.5 + Math.log2(node.count+1))) };
  }), [nodes, pointer]);
  const byId = new Map(points.map((point) => [point.node.id, point]));
  const selected = graph?.nodes.find((node) => node.id === selectedId) || null;
  const focusId = hoverId || selectedId;
  const focusEdges = new Set((graph?.edges || []).filter((edge) => edge.source === focusId || edge.target === focusId).map((edge) => `${edge.source}|${edge.target}`));
  const focusNodes = new Set((graph?.edges || []).filter((edge) => edge.source === focusId || edge.target === focusId).map((edge) => edge.source === focusId ? edge.target : edge.source));
  const links = (graph?.edges || []).filter((edge) => byId.has(edge.source) && byId.has(edge.target)).sort((a,b) => b.count-a.count).slice(0,180);
  const related = selected ? (graph?.edges || []).filter((edge) => edge.source === selected.id || edge.target === selected.id).map((edge) => graph?.nodes.find((node) => node.id === (edge.source === selected.id ? edge.target : edge.source))).filter((node): node is GraphNode => !!node).sort((a,b) => b.count-a.count).slice(0,6) : [];
  return <CosmicSubPage setPage={setPage} title="Minimal planetary scope" subtitle="A first, explorable map of concepts appearing together in the supplied astrology datasets.">
    <GraphScopeTabs current="minimal" setPage={setPage}/>
    <section className="cosmic-graph-panel"><div className="cosmic-graph-heading"><div><Kicker>Dataset constellation</Kicker><h2>Follow a thread of meaning</h2><p>Each line represents concepts found together in source records. It does not imply a causal or predictive relationship.</p></div><div className="tag-wrap">{["All", "Zodiac", "Planet", "House", "Aspect", "Theme", "Event", "Phase"].map((item) => <Tag key={item} active={kind === item} onClick={() => setKind(item)}>{item}</Tag>)}</div></div>
    {error && <p role="status" className="cosmic-error">{error}</p>}{!graph && !error && <p>Gathering the constellation…</p>}
    {graph && <div className="cosmic-graph-layout"><div className="cosmic-graph-canvas" onPointerMove={(event) => { const rect = event.currentTarget.getBoundingClientRect(); setPointer({ x: Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1)), y: Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1)) }); setCursorPosition({ x: event.clientX - rect.left, y: event.clientY - rect.top }); }} onPointerLeave={() => { setPointer({ x: 0, y: 0 }); setCursorPosition(null); setHoverId(""); }}><svg viewBox="0 0 720 520" role="group" aria-label="Interactive astrology knowledge graph. Each node is a button; select one to see its connections."><defs><radialGradient id="cosmic-sphere" cx="38%" cy="30%"><stop offset="0" stopColor="#303759"/><stop offset="1" stopColor="#11172b"/></radialGradient><filter id="cosmic-glow-gold" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="4" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter><filter id="cosmic-glow-violet" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="4" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter><filter id="cosmic-glow-green" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="4" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><circle cx="360" cy="255" r="210" fill="url(#cosmic-sphere)" stroke="#a697c7" strokeOpacity=".7" strokeWidth="1.5"/><ellipse cx="360" cy="255" rx="210" ry="68" fill="none" stroke="#c4b5e4" strokeOpacity=".24"/><ellipse cx="360" cy="255" rx="210" ry="134" fill="none" stroke="#c4b5e4" strokeOpacity=".2"/><ellipse cx="360" cy="255" rx="68" ry="210" fill="none" stroke="#c4b5e4" strokeOpacity=".2"/><ellipse cx="360" cy="255" rx="134" ry="210" fill="none" stroke="#c4b5e4" strokeOpacity=".17"/>{Array.from({ length: 64 }, (_, index) => <circle key={`star-${index}`} className="cosmic-graph-star" cx={12 + ((index * 137) % 696)} cy={10 + ((index * 83) % 500)} r={index % 9 === 0 ? 1.8 : .9} fill={index % 3 === 0 ? "#f4d36e" : index % 3 === 1 ? "#c4a8ff" : "#8fe4b2"} opacity={.28 + (index % 5) * .1} style={{ animationDelay: `${(index % 8) * -.43}s` }} />)}{links.map((edge,index) => { const a=byId.get(edge.source), b=byId.get(edge.target); if(!a||!b)return null; const focused=focusEdges.has(`${edge.source}|${edge.target}`); return <line key={`${edge.source}-${edge.target}-${index}`} className={`cosmic-graph-link ${focused ? "is-focused" : ""}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={focused ? "#f4d36e" : "#c5b1e3"} strokeOpacity={focusId ? (focused ? .92 : .045) : Math.min(.14+edge.count*.035,.48)} strokeWidth={focused ? 1.8 : .8}/>; })}{points.map(({node,x,y,depth,size}) => { const palette=[{color:"#ff647c",filter:"cosmic-glow-gold"},{color:"#6de39b",filter:"cosmic-glow-green"},{color:"#ffad5c",filter:"cosmic-glow-gold"},{color:"#9b86ff",filter:"cosmic-glow-violet"},{color:"#54b8ff",filter:"cosmic-glow-violet"},{color:"#d77bff",filter:"cosmic-glow-violet"},{color:"#ff82c2",filter:"cosmic-glow-gold"},{color:"#d8c3ff",filter:"cosmic-glow-violet"},{color:"#c89569",filter:"cosmic-glow-gold"}]; const seed=[...node.id].reduce((sum,character)=>sum+character.charCodeAt(0),0); const glow=palette[seed%palette.length]; const focused=focusId===node.id; const neighbor=focusNodes.has(node.id); return <g key={node.id} className={`cosmic-graph-node ${focused ? "is-focused" : ""} ${neighbor ? "is-neighbor" : ""} ${focusId && !focused && !neighbor ? "is-dimmed" : ""}`} role="button" tabIndex={0} aria-label={`${node.label}, ${node.kind}, ${node.count} dataset mentions`} onPointerEnter={() => setHoverId(node.id)} onPointerLeave={() => setHoverId("")} onFocus={() => setHoverId(node.id)} onBlur={() => setHoverId("")} onClick={() => setSelectedId(node.id)} onKeyDown={(event) => { if(event.key === "Enter" || event.key === " "){ event.preventDefault(); setSelectedId(node.id); } }}><circle className="cosmic-graph-aura" cx={x} cy={y} r={size+8} fill={glow.color} opacity={Math.max(.32, .5+depth*.25)} filter={`url(#${glow.filter})`}/><circle className="cosmic-graph-core" cx={x} cy={y} r={size} fill={glow.color}/>{(size >= 6 || focused || neighbor || selectedId === node.id) && <text x={x} y={y-size-5} textAnchor="middle">{node.label.length > 18 ? `${node.label.slice(0,17)}…` : node.label}</text>}</g>; })}</svg>{cursorPosition && <span className="cosmic-luminous-pointer" aria-hidden="true" style={{ left: cursorPosition.x, top: cursorPosition.y }}/>}<small>Move your pointer to turn the star sphere · Select a glowing node to inspect its connections · {points.length} nodes shown</small></div><aside className="cosmic-graph-detail"><Kicker>{selected ? selected.kind : "About this map"}</Kicker><h3>{selected?.label || "A sphere of shared ideas"}</h3><p>{selected ? `Appears in ${selected.count.toLocaleString()} dataset records.` : `${graph.nodes.length.toLocaleString()} concepts and ${graph.edges.length.toLocaleString()} co-occurrence links were prepared from the supplied collections.`}</p>{selected && <><small>Connected concepts</small><ul>{related.map((node) => <li key={node.id}><button onClick={() => setSelectedId(node.id)}>{node.label}</button></li>)}</ul></>}<p className="cosmic-data-note">A visual index of text co-occurrence only; not a scientific model or a claim about heavenly influence.</p></aside></div>}
    </section>
  </CosmicSubPage>;
}

export function GraphScopeTabs({ current, setPage }: { current: "minimal" | "maximal"; setPage: (p: Page) => void }) {
  return <nav className="cosmic-graph-scope-nav" aria-label="Planetary knowledge graph scope">
    <button type="button" aria-current={current === "minimal" ? "page" : undefined} onClick={() => setPage("astro-graph")}>Minimal planetary scope</button>
    <button type="button" aria-current={current === "maximal" ? "page" : undefined} onClick={() => setPage("astro-graph-maximal")}>Maximal planetary scope</button>
  </nav>;
}

export function MaximalAstrologyGraph({ setPage }: { setPage: (p: Page) => void }) {
  const graphUrl = `${import.meta.env.BASE_URL}data/cosmic/maximal-scope/index.html`;
  return <CosmicSubPage setPage={setPage} title="Maximal planetary scope" subtitle="A wide, interactive planetary knowledge universe with linked traditions, concepts, and source records.">
    <GraphScopeTabs current="maximal" setPage={setPage}/>
    <section className="cosmic-graph-panel cosmic-maximal-frame-panel">
      <iframe className="cosmic-maximal-frame" title="Maximal planetary scope knowledge graph" src={graphUrl} loading="lazy" allow="fullscreen" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" />
    </section>
  </CosmicSubPage>;
}
