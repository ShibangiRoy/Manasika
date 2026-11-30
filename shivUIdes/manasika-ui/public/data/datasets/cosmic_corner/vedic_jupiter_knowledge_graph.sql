-- Vedic/Jyotish Jupiter (Brihaspati/Guru) knowledge graph
-- PostgreSQL 13+ compatible. Run this file against the intended database.
-- All content below is transcribed from user-provided notes and linked sources;
-- it is represented as traditional astrological claims, not scientific facts.

BEGIN;

CREATE SCHEMA IF NOT EXISTS cosmic;

CREATE TABLE IF NOT EXISTS cosmic.jupiter_kg_entity (
    slug            TEXT PRIMARY KEY,
    label           TEXT NOT NULL,
    entity_type     TEXT NOT NULL,
    tradition       TEXT NOT NULL DEFAULT 'Vedic astrology / Jyotish',
    description     TEXT NOT NULL DEFAULT '',
    attributes      JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cosmic.jupiter_kg_source (
    slug            TEXT PRIMARY KEY,
    label           TEXT NOT NULL,
    url             TEXT NOT NULL UNIQUE,
    source_type     TEXT NOT NULL DEFAULT 'web article',
    verification    TEXT NOT NULL DEFAULT 'user-provided; not independently verified',
    note            TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS cosmic.jupiter_kg_claim (
    slug            TEXT PRIMARY KEY,
    subject_slug    TEXT NOT NULL REFERENCES cosmic.jupiter_kg_entity(slug) ON DELETE CASCADE,
    predicate       TEXT NOT NULL,
    object_slug     TEXT REFERENCES cosmic.jupiter_kg_entity(slug) ON DELETE SET NULL,
    value           JSONB NOT NULL DEFAULT '{}'::jsonb,
    claim_text      TEXT NOT NULL,
    claim_status    TEXT NOT NULL DEFAULT 'traditional_claim',
    review_note     TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS cosmic.jupiter_kg_claim_source (
    claim_slug      TEXT NOT NULL REFERENCES cosmic.jupiter_kg_claim(slug) ON DELETE CASCADE,
    source_slug     TEXT NOT NULL REFERENCES cosmic.jupiter_kg_source(slug) ON DELETE CASCADE,
    source_note     TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (claim_slug, source_slug)
);

CREATE INDEX IF NOT EXISTS jupiter_kg_entity_type_idx
    ON cosmic.jupiter_kg_entity(entity_type);
CREATE INDEX IF NOT EXISTS jupiter_kg_claim_subject_idx
    ON cosmic.jupiter_kg_claim(subject_slug, predicate);
CREATE INDEX IF NOT EXISTS jupiter_kg_claim_object_idx
    ON cosmic.jupiter_kg_claim(object_slug) WHERE object_slug IS NOT NULL;

INSERT INTO cosmic.jupiter_kg_source (slug, label, url, note) VALUES
('astrozindagi_jupiter', 'Astro Zindagi - Jupiter', 'https://astrozindagi.in/planets/jupiter/', 'User-provided citation; verify specific claims and editorial provenance.'),
('paraayan_jupiter', 'Paraayan - Understanding Jupiter in Vedic Astrology', 'https://www.paraayan.com/blogs/news/understanding-jupiter-in-vedic-astrology', 'User-provided citation; secondary astrology article.'),
('scribd_jupiter', 'Scribd - The Planet Jupiter in Vedic Astrology is Known as Guru', 'https://www.scribd.com/document/246646534/The-Planet-Jupiter-in-Vedic-Astrology-is-Known-as-GURU', 'User-provided citation; uploader/authorship and source text should be checked.'),
('vedicastro_jupiter', 'VedicAstro - Planet Story: Jupiter', 'https://vedicastro.com/planet-story-jupiter.aspx', 'User-provided citation; secondary astrology reference, not a primary Vedic text.'),
('brihaspatidham_jupiter', 'Brihaspati Dham - Brihaspati Graha', 'https://brihaspatidham.com/bd-brihaspati-graha-in-astrology', 'User-provided citation; religious/astrology resource.'),
('rudraksha_jupiter', 'Rudraksha Ratna - Jupiter in Astrology and Remedies', 'https://www.rudraksha-ratna.com/articles/planet-jupiter-in-astrology-and-remedies', 'User-provided citation; secondary astrology/remedy resource.'),
('steer_jupiter_aspect', 'Steer - Jupiter Aspect', 'https://steer.coach/jupiter-aspect/', 'User-provided citation; secondary interpretation of aspects.'),
('toi_jupiter_transit', 'Times of India - Role of Jupiter in Vedic Astrology', 'https://timesofindia.indiatimes.com/astrology/planets-transits/role-of-jupiter-in-vedic-astrology/articleshow/113689105.cms', 'User-provided citation; editorial astrology article.'),
('indastro_jupiter_sign', 'Indastro - Jupiter Sign', 'https://www.indastro.com/planet-sign/jupiter-sign.html', 'User-provided citation; secondary astrology reference.'),
('vediccrystals_beej', 'The Vedic Crystals - Jupiter Beej Mantra', 'https://thevediccrystals.com/blogs/navgreh-mantras/jupiter-beej-mantra', 'User-provided citation; mantra spelling and transliteration may vary by lineage.')
ON CONFLICT (slug) DO UPDATE SET
    label = EXCLUDED.label, url = EXCLUDED.url, note = EXCLUDED.note;

INSERT INTO cosmic.jupiter_kg_entity (slug, label, entity_type, description, attributes) VALUES
('jupiter', 'Jupiter / Brihaspati', 'graha', 'In the supplied Jyotish account, Jupiter symbolizes higher wisdom, sacred speech, expansion, and Dharma.', '{"system":"Jyotish","epistemic_frame":"traditional astrological symbolism"}'),
('brihaspati', 'Brihaspati', 'epithet', 'A Vedic deity and a traditional name of Jupiter.', '{"sanskrit":"बृहस्पति"}'),
('guru', 'Guru', 'epithet', 'Jupiter as teacher or spiritual preceptor; the supplied note gives a traditional Gu/Ru gloss.', '{"sanskrit":"गुरु"}'),
('devaguru', 'Devaguru', 'epithet', 'Preceptor/advisor of the Devas in the supplied tradition.', '{"sanskrit":"देवगुरु"}'),
('suraguru', 'Suraguru', 'epithet', 'Preceptor/advisor of the Suras or Devas in the supplied tradition.', '{"sanskrit":"सुरगुरु"}'),
('jiva', 'Jiva', 'epithet', 'Life principle or individual soul in the supplied astrological account.', '{"sanskrit":"जीव"}'),
('vachaspati', 'Vachaspati', 'epithet', 'Lord of speech, eloquence, and sacred utterance in the supplied account.', '{"sanskrit":"वाचस्पति"}'),
('angirasa', 'Angirasa', 'epithet', 'Name linking Brihaspati to Sage Angiras and the Rishi tradition.', '{"sanskrit":"आङ्गिरस"}'),
('rigveda', 'Rigveda', 'text_tradition', 'The supplied notes associate Brihaspati with sacred speech, hymns, and cosmic order in the Rigvedic tradition.', '{"note":"Verify against a primary-text translation and specialist scholarship before presenting as a quotation or settled etymology."}'),
('sage_angiras', 'Sage Angiras', 'sage', 'Sage named in the supplied account of Angirasa.', '{}'),
('devas', 'Devas', 'deity_group', 'Celestial beings whose preceptor is identified as Brihaspati/Guru in the supplied account.', '{"sanskrit":"देव"}'),
('dhanu', 'Dhanu / Sagittarius', 'rashi', 'Jupiter-associated fire sign linked in the supplied account with truth, philosophy, and higher purpose.', '{"sanskrit":"धनु","western_equivalent":"Sagittarius","element":"Fire","gender":"masculine"}'),
('meena', 'Meena / Pisces', 'rashi', 'Jupiter-associated water sign linked with spirituality, compassion, and Moksha.', '{"sanskrit":"मीन","western_equivalent":"Pisces","element":"Water","gender":"feminine"}'),
('karka', 'Karka / Cancer', 'rashi', 'Jupiter exaltation sign in the supplied Jyotish account.', '{"sanskrit":"कर्क","western_equivalent":"Cancer","dignity":"exaltation","peak_degree":5}'),
('makara', 'Makara / Capricorn', 'rashi', 'Jupiter debilitation sign in the supplied Jyotish account.', '{"sanskrit":"मकर","western_equivalent":"Capricorn","dignity":"debilitation","deepest_degree":5}'),
('punarvasu', 'Punarvasu', 'nakshatra', 'Lunar mansion listed as ruled by Jupiter.', '{"sanskrit":"पुनर्वसु","theme":"renewal (as described in supplied notes)"}'),
('vishakha', 'Vishakha', 'nakshatra', 'Lunar mansion listed as ruled by Jupiter.', '{"sanskrit":"विशाखा","theme":"spiritual focus (as described in supplied notes)"}'),
('purva_bhadrapada', 'Purva Bhadrapada', 'nakshatra', 'Lunar mansion listed as ruled by Jupiter.', '{"sanskrit":"पूर्वभाद्रपदा","theme":"purification (as described in supplied notes)"}'),
('dharma', 'Dharma', 'karakatva', 'Righteousness, ethics, law, and moral duty.', '{"sanskrit":"धर्म"}'),
('jnana', 'Jnana', 'karakatva', 'Higher knowledge, scripture, and philosophical wisdom.', '{"sanskrit":"ज्ञान"}'),
('dhana', 'Dhana', 'karakatva', 'Wealth, abundance, prosperity, and fortune (Bhagya).', '{"sanskrit":"धन"}'),
('putra', 'Putra', 'karakatva', 'Children, lineage, and creative legacy; Jupiter is described as Putrakaraka.', '{"sanskrit":"पुत्र","role":"Putrakaraka"}'),
('bhartru', 'Bhartru', 'karakatva', 'Husband/partner significator in the traditional horoscope framing stated in the source notes.', '{"sanskrit":"भर्तृ","scope_note":"traditional gendered interpretation; context-specific"}'),
('akasha_tattva', 'Akasha Tattva', 'element', 'Ether/space principle associated with expansion and pervasiveness.', '{"sanskrit":"आकाश तत्त्व"}'),
('sattva_guna', 'Sattva Guna', 'guna', 'Purity, harmony, light, and clarity in the supplied account.', '{"sanskrit":"सत्त्व गुण"}'),
('kapha_prakriti', 'Kapha Prakriti', 'constitution', 'Ayurvedic constitution associated in the supplied notes with growth, cohesion, nourishment, and steadiness.', '{"sanskrit":"कफ प्रकृति","note":"Astrological/Ayurvedic correspondence; not a medical assessment."}'),
('brahmin_varna', 'Brahmin Varna', 'varna', 'Scholarly, priestly, or advisory classification in the supplied account.', '{"sanskrit":"ब्राह्मण वर्ण","note":"Traditional social-symbolic category; avoid mapping it to a person''s caste or identity."}'),
('fifth_house', '5th house', 'house', 'House receiving a special Jupiter aspect in the supplied account.', '{"house_number":5}'),
('seventh_house', '7th house', 'house', 'House receiving the standard opposition/seventh aspect in the supplied account.', '{"house_number":7}'),
('ninth_house', '9th house', 'house', 'House receiving a special Jupiter aspect in the supplied account.', '{"house_number":9}'),
('kendra', 'Kendra houses', 'house_group', 'Angular houses: 1, 4, 7, and 10.', '{"house_numbers":[1,4,7,10]}'),
('first_house', '1st house / East', 'house_direction', 'Direction of Jupiter Digbala in the supplied account.', '{"house_number":1,"direction":"East"}'),
('hamsa_yoga', 'Hamsa Yoga', 'yoga', 'One of the Pancha Mahapurusha Yogas under the conditions stated in the supplied notes.', '{"group":"Pancha Mahapurusha Yoga"}'),
('vimshottari_dasha', 'Vimshottari Dasha', 'dasha_system', 'Jupiter Mahadasha duration as stated in supplied notes.', '{"jupiter_period_years":16}'),
('guru_beej_mantra', 'Jupiter Beej Mantra', 'mantra', 'Mantra spelling supplied by the user; transliteration varies by source and lineage.', '{"devanagari":"ॐ ग्रां ग्रीं ग्रौं सः गुरवे नमः","iast":"Om Graam Greem Groum Sah Gurave Namah"}'),
('guruvara', 'Guruvara / Thursday', 'weekday', 'Thursday associated with Jupiter in the supplied account.', '{"sanskrit":"गुरुवार","weekday":"Thursday"}'),
('pushparaga', 'Pushparaga / Yellow Sapphire', 'gemstone', 'Gemstone correspondence stated in the supplied account.', '{"sanskrit":"पुष्पराग","common_name":"Yellow Sapphire","color":"yellow"}'),
('dharma_concept', 'Dharma: righteousness and duty', 'concept', 'Ethical conduct, law, righteousness, and moral duty.', '{"sanskrit":"धर्म"}'),
('moksha', 'Moksha', 'concept', 'Liberation; listed as a Meena/Pisces association in the supplied account.', '{"sanskrit":"मोक्ष"}'),
('truth', 'Truth', 'concept', 'Truth as a Dhanu/Sagittarius association in the supplied account.', '{}'),
('philosophy', 'Philosophy', 'concept', 'Philosophy as a Dhanu/Sagittarius association in the supplied account.', '{}'),
('compassion', 'Compassion', 'concept', 'Compassion as a Meena/Pisces association in the supplied account.', '{}'),
('higher_wisdom', 'Higher wisdom', 'concept', 'Higher wisdom as an overall Jupiter symbolism in the supplied account.', '{}'),
('sacred_speech', 'Sacred speech', 'concept', 'Speech, hymns, prayer, and mantra symbolism associated with Jupiter in the supplied account.', '{}'),
('expansion', 'Expansion', 'concept', 'Growth and expansion symbolism associated with Jupiter in the supplied account.', '{}'),
('cosmic_order', 'Cosmic order', 'concept', 'Cosmic order associated with Brihaspati in the supplied account.', '{}'),
('prayer_devotion', 'Prayer or devotion', 'concept', 'Gloss of Brihaspati supplied by the user; verify etymology against primary linguistic sources.', '{}'),
('darkness', 'Darkness / ignorance', 'concept', 'Darkness in the traditional wordplay for Guru supplied by the user.', '{}'),
('remover', 'Remover / dispeller', 'concept', 'Remover in the traditional wordplay for Guru supplied by the user.', '{}'),
('life_force', 'Life force', 'concept', 'Life force/vitality association supplied for Jiva.', '{}'),
('progeny', 'Progeny', 'concept', 'Progeny association supplied for Jiva and Putra karakatva.', '{}'),
('eloquence', 'Eloquence', 'concept', 'Eloquence association supplied for Vachaspati.', '{}'),
('sacred_mantra', 'Sacred mantras', 'concept', 'Sacred mantra association supplied for Vachaspati.', '{}'),
('nourishment', 'Nourishment', 'concept', 'Nourishment association supplied for Kapha.', '{}'),
('harmony', 'Harmony', 'concept', 'Harmony association supplied for Sattva.', '{}'),
('clarity', 'Clarity', 'concept', 'Clarity association supplied for Sattva.', '{}'),
('purification', 'Purification', 'concept', 'Theme assigned to Purva Bhadrapada by supplied notes.', '{}'),
('renewal', 'Renewal', 'concept', 'Theme assigned to Punarvasu by supplied notes.', '{}'),
('spiritual_focus', 'Spiritual focus', 'concept', 'Theme assigned to Vishakha by supplied notes.', '{}')
ON CONFLICT (slug) DO UPDATE SET
    label = EXCLUDED.label, entity_type = EXCLUDED.entity_type,
    tradition = EXCLUDED.tradition, description = EXCLUDED.description,
    attributes = EXCLUDED.attributes, updated_at = now();

INSERT INTO cosmic.jupiter_kg_claim
(slug, subject_slug, predicate, object_slug, value, claim_text, claim_status, review_note) VALUES
('jupiter_core_symbolism','jupiter','symbolizes',NULL,'{"values":["higher wisdom","sacred speech","expansion","Dharma"]}','Jupiter symbolizes higher wisdom, sacred speech, expansion, and Dharma in the supplied Jyotish account.','user_supplied_traditional_claim','Cultural/astrological description, not scientific evidence.'),
('jupiter_name_brihaspati','jupiter','also_known_as','brihaspati','{}','Jupiter is also called Brihaspati.','user_supplied_traditional_claim',''),
('jupiter_name_guru','jupiter','also_known_as','guru','{}','Jupiter is also called Guru.','user_supplied_traditional_claim',''),
('jupiter_name_devaguru','jupiter','also_known_as','devaguru','{}','Jupiter is also called Devaguru.','user_supplied_traditional_claim',''),
('jupiter_name_suraguru','jupiter','also_known_as','suraguru','{}','Jupiter is also called Suraguru.','user_supplied_traditional_claim',''),
('jupiter_name_jiva','jupiter','also_known_as','jiva','{}','Jupiter is also called Jiva in the supplied list of epithets.','user_supplied_traditional_claim',''),
('jupiter_name_vachaspati','jupiter','also_known_as','vachaspati','{}','Jupiter is also called Vachaspati.','user_supplied_traditional_claim',''),
('jupiter_name_angirasa','jupiter','also_known_as','angirasa','{}','Jupiter is also called Angirasa.','user_supplied_traditional_claim',''),
('brihaspati_rigveda_association','brihaspati','associated_with','rigveda','{}','Brihaspati is associated with sacred speech, hymns, and cosmic order in the Rigvedic tradition.','user_supplied_traditional_claim','The linked references are secondary sources; verify against primary text translations.'),
('brihaspati_gloss','brihaspati','glossed_as','prayer_devotion','{"gloss":"Lord of Prayer or Devotion"}','The supplied notes gloss Brihaspati as Lord of Prayer or Devotion.','needs_primary_source_review','Etymological gloss should be checked against Sanskrit dictionaries and primary scholarship.'),
('guru_wordplay_darkness','guru','traditional_wordplay_part','darkness','{"syllable":"Gu"}','The supplied notes associate Gu with darkness.','user_supplied_traditional_claim','Traditional explanatory wordplay; not presented as a verified historical etymology.'),
('guru_wordplay_remover','guru','traditional_wordplay_part','remover','{"syllable":"Ru"}','The supplied notes associate Ru with remover/dispeller.','user_supplied_traditional_claim','Traditional explanatory wordplay; not presented as a verified historical etymology.'),
('guru_is_teacher','guru','role','devas','{"role":"spiritual teacher / preceptor"}','Guru is described as the spiritual teacher and supreme preceptor.','user_supplied_traditional_claim',''),
('devaguru_advises_devas','devaguru','preceptor_of','devas','{}','Devaguru/Suraguru is the preceptor and advisor to the Devas.','user_supplied_traditional_claim',''),
('jiva_life_force','jiva','associated_with','life_force','{}','Jiva signifies life force or vitality.','user_supplied_traditional_claim',''),
('jiva_progeny','jiva','associated_with','progeny','{}','Jiva is associated with growth and progeny in the supplied notes.','user_supplied_traditional_claim',''),
('vachaspati_eloquence','vachaspati','associated_with','eloquence','{}','Vachaspati is associated with speech and eloquence.','user_supplied_traditional_claim',''),
('vachaspati_mantra','vachaspati','associated_with','sacred_mantra','{}','Vachaspati is associated with sacred mantras.','user_supplied_traditional_claim',''),
('angirasa_lineage','angirasa','son_of','sage_angiras','{}','Angirasa is identified as a son of Sage Angiras in the supplied notes.','user_supplied_traditional_claim',''),
('angirasa_rishi_link','angirasa','linked_to','rigveda','{"link":"ancient Vedic seers / Rishis"}','Angirasa links Jupiter to the ancient Rishi tradition in the supplied notes.','user_supplied_traditional_claim',''),
('jupiter_moolatrikona_dhanu','jupiter','moolatrikona_in','dhanu','{}','Dhanu/Sagittarius is identified as Jupiter''s Moolatrikona sign.','user_supplied_traditional_claim','Exact degree span is not asserted in the supplied text.'),
('dhanu_truth','dhanu','associated_with','truth','{}','Dhanu is associated with truth and higher purpose.','user_supplied_traditional_claim',''),
('dhanu_philosophy','dhanu','associated_with','philosophy','{}','Dhanu is associated with philosophy.','user_supplied_traditional_claim',''),
('jupiter_owns_meena','jupiter','own_sign','meena','{}','Meena/Pisces is one of Jupiter''s own signs in the supplied account.','user_supplied_traditional_claim',''),
('meena_spirituality','meena','associated_with','higher_wisdom','{"association":"spirituality"}','Meena is associated with spirituality.','user_supplied_traditional_claim',''),
('meena_compassion','meena','associated_with','compassion','{}','Meena is associated with compassion.','user_supplied_traditional_claim',''),
('meena_moksha','meena','associated_with','moksha','{}','Meena is associated with Moksha/liberation.','user_supplied_traditional_claim',''),
('jupiter_exalted_karka','jupiter','exalted_in','karka','{"peak_degree":5}','Karka/Cancer is Jupiter''s exaltation sign, with peak exaltation at 5 degrees in the supplied account.','user_supplied_traditional_claim',''),
('jupiter_debilitated_makara','jupiter','debilitated_in','makara','{"deepest_degree":5}','Makara/Capricorn is Jupiter''s debilitation sign, with deepest debilitation at 5 degrees in the supplied account.','user_supplied_traditional_claim',''),
('jupiter_rules_punarvasu','jupiter','rules_nakshatra','punarvasu','{}','Jupiter rules Punarvasu in the supplied account.','user_supplied_traditional_claim',''),
('jupiter_rules_vishakha','jupiter','rules_nakshatra','vishakha','{}','Jupiter rules Vishakha in the supplied account.','user_supplied_traditional_claim',''),
('jupiter_rules_purva_bhadrapada','jupiter','rules_nakshatra','purva_bhadrapada','{}','Jupiter rules Purva Bhadrapada in the supplied account.','user_supplied_traditional_claim',''),
('punarvasu_theme','punarvasu','associated_with','renewal','{}','Renewal is the theme attributed to Punarvasu in the supplied notes.','user_supplied_traditional_claim',''),
('vishakha_theme','vishakha','associated_with','spiritual_focus','{}','Spiritual focus is the theme attributed to Vishakha in the supplied notes.','user_supplied_traditional_claim',''),
('purva_bhadrapada_theme','purva_bhadrapada','associated_with','purification','{}','Purification is the theme attributed to Purva Bhadrapada in the supplied notes.','user_supplied_traditional_claim',''),
('jupiter_karaka_dharma','jupiter','natural_karaka','dharma','{}','Dharma: righteousness, ethics, law, and moral duty.','user_supplied_traditional_claim',''),
('jupiter_karaka_jnana','jupiter','natural_karaka','jnana','{}','Jnana: higher knowledge, scripture, and philosophical wisdom.','user_supplied_traditional_claim',''),
('jupiter_karaka_dhana','jupiter','natural_karaka','dhana','{}','Dhana: wealth, abundance, prosperity, and fortune/Bhagya.','user_supplied_traditional_claim',''),
('jupiter_karaka_putra','jupiter','natural_karaka','putra','{"role":"Putrakaraka"}','Putra: children, lineage, and creative legacy; Jupiter is described as Putrakaraka.','user_supplied_traditional_claim',''),
('jupiter_karaka_bhartru','jupiter','natural_karaka','bhartru','{}','Bhartru: husband/partner significator in the traditional female-horoscope framing stated in the source notes.','user_supplied_traditional_claim','Context-specific traditional gender framing; do not generalize as universal.'),
('jupiter_tattva_akasha','jupiter','associated_with','akasha_tattva','{}','Akasha Tattva/ether-space is Jupiter''s associated element in the supplied account.','user_supplied_traditional_claim',''),
('jupiter_guna_sattva','jupiter','associated_with','sattva_guna','{}','Sattva Guna is associated with Jupiter in the supplied account.','user_supplied_traditional_claim',''),
('sattva_harmony','sattva_guna','associated_with','harmony','{}','Sattva is described as purity, harmony, light, and clarity.','user_supplied_traditional_claim',''),
('sattva_clarity','sattva_guna','associated_with','clarity','{}','Sattva is associated with clarity.','user_supplied_traditional_claim',''),
('jupiter_prakriti_kapha','jupiter','associated_with','kapha_prakriti','{}','Kapha Prakriti is the Ayurvedic constitution associated with Jupiter in the supplied notes.','user_supplied_traditional_claim','This is a traditional correspondence, not a health assessment.'),
('kapha_nourishment','kapha_prakriti','associated_with','nourishment','{}','Kapha is associated with growth, cohesion, nourishment, and steadiness in the supplied notes.','user_supplied_traditional_claim',''),
('jupiter_varna_brahmin','jupiter','associated_with','brahmin_varna','{}','Brahmin Varna is the scholarly/priestly/advisory symbolism associated with Jupiter in the supplied account.','user_supplied_traditional_claim','Use only as historical symbolism; not an identity classification.'),
('jupiter_aspect_fifth','jupiter','special_aspect','fifth_house','{"count_from_position":5}','Jupiter casts a special aspect on the fifth house from its position in the supplied account.','user_supplied_traditional_claim',''),
('jupiter_aspect_seventh','jupiter','standard_aspect','seventh_house','{"count_from_position":7}','Jupiter casts the standard seventh aspect in the supplied account.','user_supplied_traditional_claim',''),
('jupiter_aspect_ninth','jupiter','special_aspect','ninth_house','{"count_from_position":9}','Jupiter casts a special aspect on the ninth house from its position in the supplied account.','user_supplied_traditional_claim',''),
('hamsa_yoga_condition','hamsa_yoga','formed_when','jupiter','{"condition":"Jupiter strong in own sign or exalted sign and placed in a Kendra (1st, 4th, 7th, or 10th house)"}','Hamsa Yoga is described as forming when Jupiter is strong in its own/exalted sign in a Kendra.','user_supplied_traditional_claim','This is an astrology rule as stated by the user; validate exact classical conditions before advising users.'),
('kendra_houses','kendra','contains','first_house','{"houses":[1,4,7,10]}','Kendras are the 1st, 4th, 7th, and 10th houses in the supplied account.','user_supplied_traditional_claim',''),
('jupiter_digbala_east','jupiter','directional_strength_in','first_house','{"direction":"East"}','Jupiter achieves Digbala in the East, corresponding to the first house/Ascendant in the supplied account.','user_supplied_traditional_claim',''),
('jupiter_vimshottari_16','jupiter','mahadasha_duration','vimshottari_dasha','{"duration":16,"unit":"years"}','Jupiter Mahadasha lasts 16 years in the supplied Vimshottari Dasha account.','user_supplied_traditional_claim',''),
('jupiter_beej_mantra','jupiter','has_mantra','guru_beej_mantra','{"devanagari":"ॐ ग्रां ग्रीं ग्रौं सः गुरवे नमः","transliteration":"Om Graam Greem Groum Sah Gurave Namah"}','The supplied Jupiter Beej Mantra is Om Graam Greem Groum Sah Gurave Namah.','user_supplied_traditional_claim','Mantra spelling/transliteration varies; preserve source lineage and verify before publication.'),
('jupiter_weekday','jupiter','associated_weekday','guruvara','{}','Guruvara/Thursday is associated with Jupiter in the supplied account.','user_supplied_traditional_claim',''),
('jupiter_gemstone','jupiter','associated_gemstone','pushparaga','{}','Pushparaga/Yellow Sapphire is the gemstone corresponding to Jupiter in the supplied account.','user_supplied_traditional_claim','Do not make financial or medical claims about gemstone use.')
ON CONFLICT (slug) DO UPDATE SET
    subject_slug = EXCLUDED.subject_slug, predicate = EXCLUDED.predicate,
    object_slug = EXCLUDED.object_slug, value = EXCLUDED.value,
    claim_text = EXCLUDED.claim_text, claim_status = EXCLUDED.claim_status,
    review_note = EXCLUDED.review_note;

INSERT INTO cosmic.jupiter_kg_claim_source (claim_slug, source_slug, source_note)
SELECT c.claim_slug, s.source_slug, s.source_note
FROM (VALUES
('jupiter_core_symbolism','astrozindagi_jupiter','General Jupiter significations as supplied.'),
('jupiter_core_symbolism','paraayan_jupiter','General Jupiter significations as supplied.'),
('jupiter_core_symbolism','scribd_jupiter','General Jupiter significations as supplied.'),
('jupiter_name_brihaspati','vedicastro_jupiter','Name/planet story as supplied.'),
('jupiter_name_brihaspati','astrozindagi_jupiter','Name as supplied.'),
('jupiter_name_guru','vedicastro_jupiter','Name as supplied.'),
('jupiter_name_devaguru','brihaspatidham_jupiter','Name as supplied.'),
('jupiter_name_suraguru','brihaspatidham_jupiter','Name as supplied.'),
('jupiter_name_jiva','scribd_jupiter','Name and symbolism as supplied.'),
('jupiter_name_vachaspati','paraayan_jupiter','Name and speech association as supplied.'),
('jupiter_name_angirasa','vedicastro_jupiter','Lineage/name as supplied.'),
('brihaspati_rigveda_association','vedicastro_jupiter','Secondary summary; primary Rigveda passage not identified.'),
('brihaspati_rigveda_association','scribd_jupiter','Secondary summary; primary Rigveda passage not identified.'),
('brihaspati_gloss','paraayan_jupiter','Gloss as supplied; requires primary linguistic review.'),
('brihaspati_gloss','astrozindagi_jupiter','Gloss as supplied; requires primary linguistic review.'),
('guru_wordplay_darkness','scribd_jupiter','Traditional wordplay as supplied, not independently established etymology.'),
('guru_wordplay_remover','scribd_jupiter','Traditional wordplay as supplied, not independently established etymology.'),
('devaguru_advises_devas','vedicastro_jupiter','Role as supplied.'),
('jiva_life_force','scribd_jupiter','Significations as supplied.'),
('jiva_progeny','paraayan_jupiter','Significations as supplied.'),
('vachaspati_eloquence','paraayan_jupiter','Significations as supplied.'),
('vachaspati_mantra','scribd_jupiter','Significations as supplied.'),
('angirasa_lineage','vedicastro_jupiter','Lineage as supplied.'),
('jupiter_moolatrikona_dhanu','vedicastro_jupiter','Sign dignity as supplied; exact range omitted.'),
('jupiter_moolatrikona_dhanu','astrozindagi_jupiter','Sign dignity as supplied; exact range omitted.'),
('dhanu_truth','vedicastro_jupiter','Sign traits as supplied.'),
('dhanu_philosophy','vedicastro_jupiter','Sign traits as supplied.'),
('jupiter_owns_meena','astrozindagi_jupiter','Own-sign association as supplied.'),
('meena_spirituality','paraayan_jupiter','Sign traits as supplied.'),
('meena_compassion','paraayan_jupiter','Sign traits as supplied.'),
('meena_moksha','astrozindagi_jupiter','Sign traits as supplied.'),
('jupiter_exalted_karka','vedicastro_jupiter','Exaltation and peak degree as supplied.'),
('jupiter_exalted_karka','astrozindagi_jupiter','Exaltation and peak degree as supplied.'),
('jupiter_debilitated_makara','vedicastro_jupiter','Debilitation and degree as supplied.'),
('jupiter_rules_punarvasu','vedicastro_jupiter','Nakshatra lords as supplied.'),
('jupiter_rules_vishakha','vedicastro_jupiter','Nakshatra lords as supplied.'),
('jupiter_rules_purva_bhadrapada','vedicastro_jupiter','Nakshatra lords as supplied.'),
('jupiter_karaka_dharma','paraayan_jupiter','Karakatva as supplied.'),
('jupiter_karaka_jnana','paraayan_jupiter','Karakatva as supplied.'),
('jupiter_karaka_dhana','astrozindagi_jupiter','Karakatva as supplied.'),
('jupiter_karaka_putra','paraayan_jupiter','Karakatva as supplied.'),
('jupiter_karaka_bhartru','rudraksha_jupiter','Traditional, context-specific significator as supplied.'),
('jupiter_tattva_akasha','scribd_jupiter','Elemental correspondence as supplied.'),
('jupiter_guna_sattva','scribd_jupiter','Guna as supplied.'),
('jupiter_prakriti_kapha','astrozindagi_jupiter','Ayurvedic correspondence as supplied.'),
('jupiter_varna_brahmin','vedicastro_jupiter','Traditional symbolism as supplied.'),
('jupiter_aspect_fifth','steer_jupiter_aspect','Aspect rule as supplied.'),
('jupiter_aspect_seventh','steer_jupiter_aspect','Standard seventh aspect as supplied.'),
('jupiter_aspect_ninth','steer_jupiter_aspect','Aspect rule as supplied.'),
('jupiter_aspect_fifth','toi_jupiter_transit','Secondary editorial source as supplied.'),
('jupiter_aspect_ninth','toi_jupiter_transit','Secondary editorial source as supplied.'),
('hamsa_yoga_condition','indastro_jupiter_sign','Yoga condition as supplied; exact classical rule should be verified.'),
('jupiter_digbala_east','astrozindagi_jupiter','Directional strength as supplied.'),
('jupiter_vimshottari_16','rudraksha_jupiter','Dasha duration as supplied.'),
('jupiter_beej_mantra','brihaspatidham_jupiter','Mantra as supplied; spelling varies.'),
('jupiter_beej_mantra','vediccrystals_beej','Mantra as supplied; spelling varies.'),
('jupiter_weekday','brihaspatidham_jupiter','Weekday as supplied.'),
('jupiter_gemstone','astrozindagi_jupiter','Gemstone correspondence as supplied.')
) AS s(claim_slug, source_slug, source_note)
JOIN (SELECT slug AS claim_slug FROM cosmic.jupiter_kg_claim) c ON c.claim_slug = s.claim_slug
ON CONFLICT (claim_slug, source_slug) DO UPDATE SET source_note = EXCLUDED.source_note;

-- Keep every claim traceable. Claims without a precise per-item citation get a
-- provisional source link that is explicitly marked for human verification.
INSERT INTO cosmic.jupiter_kg_claim_source (claim_slug, source_slug, source_note)
SELECT c.slug, 'astrozindagi_jupiter',
       'Provisional link to the user-provided general Jupiter reference bundle; verify this exact claim before publication.'
FROM cosmic.jupiter_kg_claim c
WHERE NOT EXISTS (
    SELECT 1 FROM cosmic.jupiter_kg_claim_source cs WHERE cs.claim_slug = c.slug
)
ON CONFLICT (claim_slug, source_slug) DO NOTHING;

-- Tabular view: each Jupiter relationship with optional source provenance.
CREATE OR REPLACE VIEW cosmic.jupiter_kg_edges AS
SELECT c.slug AS claim_id,
       subj.label AS source_node,
       c.predicate AS relationship,
       obj.label AS target_node,
       c.value,
       c.claim_text,
       c.claim_status,
       c.review_note,
       COALESCE(jsonb_agg(DISTINCT jsonb_build_object(
           'label', src.label, 'url', src.url, 'note', cs.source_note
       )) FILTER (WHERE src.slug IS NOT NULL), '[]'::jsonb) AS sources
FROM cosmic.jupiter_kg_claim c
JOIN cosmic.jupiter_kg_entity subj ON subj.slug = c.subject_slug
LEFT JOIN cosmic.jupiter_kg_entity obj ON obj.slug = c.object_slug
LEFT JOIN cosmic.jupiter_kg_claim_source cs ON cs.claim_slug = c.slug
LEFT JOIN cosmic.jupiter_kg_source src ON src.slug = cs.source_slug
GROUP BY c.slug, subj.label, c.predicate, obj.label, c.value,
         c.claim_text, c.claim_status, c.review_note;

-- Query 1: readable table for every edge directly connected to Jupiter.
-- SELECT * FROM cosmic.jupiter_kg_edges
-- WHERE source_node = 'Jupiter / Brihaspati' OR target_node = 'Jupiter / Brihaspati'
-- ORDER BY relationship, target_node NULLS LAST;

-- Query 2: all terms grouped by concept type.
-- SELECT entity_type, label, description, attributes
-- FROM cosmic.jupiter_kg_entity ORDER BY entity_type, label;

-- Query 3: trace a term to its claims and citations.
-- SELECT * FROM cosmic.jupiter_kg_edges
-- WHERE source_node ILIKE '%Jupiter%' OR target_node ILIKE '%Jupiter%';

-- Query 4: review claims whose wording/provenance needs extra scrutiny.
-- SELECT slug, claim_text, claim_status, review_note
-- FROM cosmic.jupiter_kg_claim
-- WHERE claim_status <> 'user_supplied_traditional_claim'
--    OR review_note <> ''
-- ORDER BY claim_status, slug;

COMMIT;
