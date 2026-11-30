"""Build the browser graph asset from the canonical PostgreSQL seed SQL."""
from __future__ import annotations

import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
SQL_PATH = ROOT / "public/data/datasets/cosmic_corner/vedic_jupiter_knowledge_graph.sql"
OUT_PATH = ROOT / "public/data/cosmic/vedic-jupiter-graph.json"


def parse_values(sql: str, marker: str, terminator: str) -> list[list[str | None]]:
    marker_at = sql.index(marker)
    start = sql.index("VALUES", marker_at) + len("VALUES")
    end = sql.index(terminator, start)
    text = sql[start:end]
    rows: list[list[str | None]] = []
    i = 0
    while i < len(text):
        if text[i] != "(":
            i += 1
            continue
        i += 1
        fields: list[str | None] = []
        value: list[str] = []
        quoted = False
        while i < len(text):
            char = text[i]
            if quoted:
                if char == "'":
                    if i + 1 < len(text) and text[i + 1] == "'":
                        value.append("'")
                        i += 2
                        continue
                    quoted = False
                else:
                    value.append(char)
                i += 1
                continue
            if char == "'":
                quoted = True
                i += 1
            elif char == ",":
                field = "".join(value).strip()
                fields.append(None if field == "NULL" else field)
                value = []
                i += 1
            elif char == ")":
                field = "".join(value).strip()
                fields.append(None if field == "NULL" else field)
                rows.append(fields)
                i += 1
                break
            else:
                value.append(char)
                i += 1
        if quoted:
            raise ValueError(f"Unterminated SQL string while parsing {marker}")
    return rows


def json_value(raw: str | None):
    if raw is None:
        return None
    return json.loads(raw)


def slugify(value: str) -> str:
    return "".join(ch.lower() if ch.isalnum() else "_" for ch in value).strip("_")


def main() -> None:
    sql = SQL_PATH.read_text(encoding="utf-8")
    source_rows = parse_values(sql, "INSERT INTO cosmic.jupiter_kg_source", "ON CONFLICT (slug)")
    entity_rows = parse_values(sql, "INSERT INTO cosmic.jupiter_kg_entity", "ON CONFLICT (slug)")
    claim_rows = parse_values(sql, "INSERT INTO cosmic.jupiter_kg_claim\n", "ON CONFLICT (slug)")
    link_rows = parse_values(sql, "FROM (VALUES", ") AS s(claim_slug, source_slug, source_note)")

    sources = {
        row[0]: {"label": row[1], "url": row[2], "note": row[3]}
        for row in source_rows
    }
    claim_sources: dict[str, list[dict[str, str]]] = {}
    for claim_slug, source_slug, note in link_rows:
        claim_sources.setdefault(claim_slug, []).append({
            "slug": source_slug,
            "label": sources[source_slug]["label"],
            "url": sources[source_slug]["url"],
            "note": note or "",
        })

    # Reuse the existing astronomy graph nodes for shared concepts and signs.
    aliases = {
        "jupiter": "planet:Jupiter",
        "dhanu": "sign:Sagittarius",
        "meena": "sign:Pisces",
        "karka": "sign:Cancer",
        "makara": "sign:Capricorn",
        "dharma": "theme:Dharma",
        "moksha": "theme:Moksha",
    }
    entity_by_slug = {row[0]: row for row in entity_rows}
    nodes: dict[str, dict] = {}
    for row in entity_rows:
        slug, label, entity_type, description, attributes = row
        node_id = aliases.get(slug, f"vedic:{slug}")
        nodes[node_id] = {
            "id": node_id,
            "label": label,
            "kind": f"vedic:{entity_type}",
            "count": 0,
            "description": description,
            "tradition": "Vedic astrology / Jyotish",
            "attributes": json_value(attributes) or {},
            "sources": [],
        }

    claim_edges: list[dict] = []
    degree: dict[str, int] = {}
    core_map = {
        "higher wisdom": "higher_wisdom",
        "sacred speech": "sacred_speech",
        "expansion": "expansion",
        "dharma": "dharma_concept",
    }
    for row in claim_rows:
        slug, subject, predicate, object_slug, raw_value, claim_text, status, review_note = row
        value = json_value(raw_value) or {}
        subject_id = aliases.get(subject, f"vedic:{subject}")
        targets = []
        if object_slug:
            targets.append((object_slug, value))
        elif slug == "jupiter_core_symbolism":
            for term in value.get("values", []):
                target_slug = core_map.get(term.casefold())
                if target_slug:
                    targets.append((target_slug, {"symbolism": term}))

        evidence = claim_sources.get(slug, [])
        for target_slug, edge_value in targets:
            target_id = aliases.get(target_slug, f"vedic:{target_slug}")
            if target_id not in nodes:
                entity = entity_by_slug[target_slug]
                _, label, entity_type, description, attributes = entity
                nodes[target_id] = {
                    "id": target_id, "label": label, "kind": f"vedic:{entity_type}",
                    "count": 0, "description": description, "tradition": "Vedic astrology / Jyotish",
                    "attributes": json_value(attributes) or {}, "sources": [],
                }
            degree[subject_id] = degree.get(subject_id, 0) + 1
            degree[target_id] = degree.get(target_id, 0) + 1
            claim_edges.append({
                "id": slug,
                "source": subject_id,
                "target": target_id,
                "count": 1,
                "datasets": ["vedic_jupiter_semantics"],
                "predicate": predicate,
                "claimText": claim_text,
                "claimStatus": status,
                "reviewNote": review_note or "",
                "value": edge_value,
                "sources": evidence,
            })

    for node_id, count in degree.items():
        nodes[node_id]["count"] = count
    for edge in claim_edges:
        for node_id in (edge["source"], edge["target"]):
            node_sources = nodes[node_id]["sources"]
            for source in edge["sources"]:
                if source not in node_sources:
                    node_sources.append(source)

    result = {
        "version": 1,
        "tradition": "Vedic astrology / Jyotish",
        "scope": "Curated Jupiter claims transcribed from user-provided astrology references; not a complete Veda corpus or astronomical prediction model.",
        "record_count": len(claim_rows),
        "node_count": len(nodes),
        "edge_count": len(claim_edges),
        "nodes": list(nodes.values()),
        "edges": claim_edges,
        "sources": list(sources.values()),
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_PATH} ({len(nodes)} nodes, {len(claim_edges)} edges)")


if __name__ == "__main__":
    main()
