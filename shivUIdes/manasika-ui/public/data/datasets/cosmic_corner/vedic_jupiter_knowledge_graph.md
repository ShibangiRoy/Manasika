# Jupiter in Vedic Astrology Knowledge Graph

This graph models the Jupiter/Brihaspati/Guru material supplied in the conversation. It separates the main concept, the relations between concepts, and source notes. All astrology statements are represented as **traditional claims from the supplied material**, not scientific facts or personal predictions. The references were supplied by the user and have not been independently verified.

## Knowledge graph

```mermaid
flowchart LR
  J["Jupiter / Brihaspati<br/>Guru graha"]
  subgraph Names["Names and Vedic associations"]
    B["Brihaspati<br/>Lord of prayer/devotion - supplied gloss"]
    G["Guru<br/>teacher; Gu/Ru wordplay"]
    PD["Prayer / devotion<br/>traditional gloss"]
    DS["Darkness / ignorance<br/>Gu wordplay"]
    RM["Remover / dispeller<br/>Ru wordplay"]
    DG["Devaguru / Suraguru"]
    JV["Jiva<br/>life, growth, progeny"]
    VP["Vachaspati<br/>speech, eloquence, mantra"]
    AN["Angirasa"]
    RV["Rigvedic tradition<br/>speech, hymns, order"]
    SA["Sage Angiras"]
    DV["Devas"]
  end
  subgraph Signs["Rashi and dignity"]
    DH["Dhanu / Sagittarius<br/>Moolatrikona; fire"]
    ME["Meena / Pisces<br/>own sign; water"]
    KA["Karka / Cancer<br/>exalted; peak 5 deg"]
    MA["Makara / Capricorn<br/>debilitated; deepest 5 deg"]
  end
  subgraph Stars["Nakshatras"]
    PU["Punarvasu<br/>renewal"]
    VI["Vishakha<br/>spiritual focus"]
    PB["Purva Bhadrapada<br/>purification"]
  end
  subgraph Karakas["Karakattvas"]
    DHAR["Dharma"]
    JNA["Jnana"]
    DHA["Dhana / Bhagya"]
    PUT["Putra / lineage"]
    BH["Bhartru<br/>traditional context-specific"]
  end
  subgraph Nature["Tattva, guna, constitution"]
    AK["Akasha Tattva"]
    SA2["Sattva Guna<br/>harmony, clarity"]
    KA2["Kapha Prakriti<br/>nourishment"]
    BR["Brahmin Varna<br/>symbolic category"]
  end
  subgraph Mechanics["Drishti, yoga, dasha"]
    H5["5th house"]
    H7["7th house"]
    H9["9th house"]
    HAM["Hamsa Yoga<br/>own/exalted + Kendra"]
    KEN["Kendra<br/>1, 4, 7, 10"]
    DIG["Digbala<br/>East / 1st house"]
    VD["Vimshottari Dasha<br/>16 years"]
  end
  subgraph Symbols["Sacred symbols"]
    MAN["Beej Mantra<br/>Om Graam Greem Groum Sah Gurave Namah"]
    THU["Guruvara / Thursday"]
    GEM["Pushparaga / Yellow Sapphire"]
  end
  subgraph Core["Core symbolism"]
    HW["Higher wisdom"]
    SS["Sacred speech"]
    EX["Expansion"]
    DHARM["Dharma / righteousness"]
    TR["Truth"]
    PH["Philosophy"]
    SP["Spirituality"]
    CO["Compassion"]
    MK["Moksha / liberation"]
  end
  J -->|also known as| B
  J -->|also known as| G
  J -->|also known as| DG
  J -->|also known as| JV
  J -->|also known as| VP
  J -->|also known as| AN
  B -->|associated with| RV
  B -->|supplied traditional gloss| PD
  G -->|Gu wordplay| DS
  G -->|Ru wordplay| RM
  G -->|teacher of| DV
  AN -->|son of| SA
  J -->|Moolatrikona in| DH
  J -->|symbolizes| HW
  J -->|symbolizes| SS
  J -->|symbolizes| EX
  J -->|symbolizes| DHARM
  DH -->|associated with| TR
  DH -->|associated with| PH
  ME -->|associated with| SP
  ME -->|associated with| CO
  ME -->|associated with| MK
  J -->|own sign| ME
  J -->|exalted in| KA
  J -->|debilitated in| MA
  J -->|rules| PU
  J -->|rules| VI
  J -->|rules| PB
  J -->|natural karaka| DHAR
  J -->|natural karaka| JNA
  J -->|natural karaka| DHA
  J -->|natural karaka| PUT
  J -->|traditional karaka| BH
  J -->|associated with| AK
  J -->|associated with| SA2
  J -->|associated with| KA2
  J -->|symbolic association| BR
  J -->|special aspect| H5
  J -->|standard aspect| H7
  J -->|special aspect| H9
  J -->|condition in| HAM
  HAM -->|requires placement in| KEN
  J -->|directional strength| DIG
  J -->|period in| VD
  J -->|mantra| MAN
  J -->|weekday| THU
  J -->|gemstone association| GEM
  classDef core fill:#17345a,color:#ffffff,stroke:#c49a52,stroke-width:3px;
  classDef name fill:#eaf0f6,color:#142642,stroke:#315e91;
  classDef sign fill:#e8f2ef,color:#142642,stroke:#3b8c87;
  classDef domain fill:#f5f0e4,color:#142642,stroke:#c49a52;
  classDef coreconcept fill:#ede8f3,color:#142642,stroke:#8071a8;
  class J core;
  class B,G,DG,JV,VP,AN,RV,SA,DV name;
  class DH,ME,KA,MA,PU,VI,PB sign;
  class DHAR,JNA,DHA,PUT,BH,AK,SA2,KA2,BR,H5,H7,H9,HAM,KEN,DIG,VD,MAN,THU,GEM domain;
  class PD,DS,RM name;
  class HW,SS,EX,DHARM,TR,PH,SP,CO,MK coreconcept;
```

## PostgreSQL installation and queries

Run [`vedic_jupiter_knowledge_graph.sql`](vedic_jupiter_knowledge_graph.sql) in the target PostgreSQL database. The script creates `cosmic.jupiter_kg_entity`, `cosmic.jupiter_kg_source`, `cosmic.jupiter_kg_claim`, `cosmic.jupiter_kg_claim_source`, and a tabular view `cosmic.jupiter_kg_edges`. It is idempotent for the seeded records and does not connect to or modify a database by itself.

```sql
-- Show the Jupiter graph as rows, including source links.
SELECT claim_id, source_node, relationship, target_node, value,
       claim_status, sources
FROM cosmic.jupiter_kg_edges
WHERE source_node = 'Jupiter / Brihaspati'
   OR target_node = 'Jupiter / Brihaspati'
ORDER BY relationship, target_node NULLS LAST;

-- List all terms in domain groups.
SELECT entity_type, label, description, attributes
FROM cosmic.jupiter_kg_entity
ORDER BY entity_type, label;

-- Find claims marked for source or wording review.
SELECT slug, claim_text, claim_status, review_note
FROM cosmic.jupiter_kg_claim
WHERE claim_status <> 'user_supplied_traditional_claim'
   OR review_note <> ''
ORDER BY claim_status, slug;
```

## Data and provenance notes

- Exact source URLs and per-claim provenance are in the SQL tables. A provisional source link is added only where the supplied citation grouping did not identify an exact source for a specific claim.
- The supplied gloss of Brihaspati and the Gu/Ru breakdown for Guru are recorded as traditional gloss/wordplay and flagged for primary linguistic review; they are not asserted as settled etymology.
- The Hamsa Yoga condition, exaltation/debilitation degrees, Nakshatra rulerships, aspects, Digbala, and dasha duration are transcribed as stated and should be reviewed by a qualified Jyotish editor before user-facing use.
- Bhartru and Brahmin Varna claims carry context notes to avoid universalizing traditional gendered or social categories.
- No horoscope calculation, transit calculation, health inference, or individual prediction is performed by this knowledge graph.
