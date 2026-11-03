# ORDR 2.331

The bundled catalog contains 2.323 and 2.331. The superseded 2.330 dataset is not shipped. All eleven historical 2.323 data/audit files remain unchanged. Version 2.331 contains 287 entries, including ten separately grouped **Bonus Units**.

## Sources and readable map changes

- [Sions 13353](https://sions.kr/bbs/board.php?bo_table=mk_helper&wr_id=13353) declares **2.330**. Its recipes and translated annotations remain source evidence for unchanged parts of 2.331; they are not relabeled as an independently published 2.331 reference.
- The user-saved [ORDSearch helper](https://ordsearch.net/mix/helper) contains the matching 2.330 roster, 161 structured effect records, and nine non-combination units in the Korean category `특수함`, separately from the craftable Special tier `특별함`. JavaScript is parsed as JSON data, never executed.
- [TMO 60214](https://tmo.gg/g/ord/build-helper/60214) is an unversioned personal layout. Its actual title, raw identities and numeric agreements remain audit-only; no numeric replacement is imported from it.
- [TMO 59096](https://tmo.gg/g/ord/build-helper/59096) explicitly labels its layout 2.330 and supplies the Story flag markers. Its `[Tip] Story` benchmarks describe 2.305 and do not supply scores, labels or rankings.
- [TMO 60366](https://tmo.gg/g/ord/build-helper/60366) supplies all Burgess labels, across every rarity, using its explicit positive `바제스` field. Its actual unversioned title is preserved. Burgess labels from 59096 are superseded; there is no automatic rule assigning Burgess to an entire tier.
- The attached 2.330 patch notes remain in the review for unchanged mechanics. Readable differences between the provided 2.330 and 2.331 maps are retained separately.

The provided map `ORDR_S2_2.331[R]_english.w3x` has SHA-256 `85de89b2963b39c7f0eb5b9042cd07ee65f13759aeb96dfa3a4c929a43074c72`. StormLib v9.40 opens it read-only. It contains 1,408 readable units, 1,683 abilities, 110 upgrades, 15 items and 336 buffs. `war3map.j` remains unreadable (error 1392), so trigger behavior is not executed or inferred.

Compared with the supplied 2.330 map, 12 unit objects and 30 ability objects have 46 changed fields. Most are naming/translation fixes; `A11W` changes cast range from 9,999 to 99,999, and the Love Lunchbox summon (`h0CN`) loses ability `A0HM`. No upgrade/item/buff objects change. These observations do not claim that unreadable triggers are unchanged. The public display name Benn Beckman is corrected while its stable ID is retained.

Committed snapshots retain reference versions, URLs, HTML hashes, raw unit/ability identities, exact quotations, native values and map hashes. Source IDs are not positional: Sions ID 354, formerly Yujiro, is now a separator; Yujiro uses 358. Gunko uses Sions 357 / ORDSearch 389. Golden Week uses ORDSearch 390 / map `h08G`; Sions omits it.

## Bonus Units and ownership

Bonus Units is a distinct dashboard category after Other in column two. It contains Golden Week, Morgan, Betty, Blugori, Iceberg, Otama, Pell, Foxy, Gaimon and Leo. The internal dataset category is also `Bonus Units`. The map's Special/Legend labels are retained in raw evidence; this presentation grouping does not place these units in the craftable Special tier.

Golden Week retains ID `special_goldenweek` to preserve inventory/bans, but its image is now `images/bonus_goldenweek.png`. Other new portraits also use `bonus_` filenames. Leo is obtained through Path of the Overlord navigation. Notes and ability details describe acquisition/abilities without creating recipes, rolling rewards or simulating resource transactions.

Users track already-owned counts by click or input. Crafting/Wisp substitution cannot create Bonus Units; removing a count does not refund ingredients. Bonus Units are explicitly excluded from **both** recommendation tabs, including defensive handling of synthetic graphs that assign them recipes. Their acquisition is not under reliable player control. Already-owned units still contribute genuine abilities to Team Stats and the team's support coverage.

Reviewed examples:

- Betty: 1.25 HP/s, 1.25 mana/s and 11% attack-speed auras. Its active skill restores 90 HP and mana to one ally over 3 seconds, has a 100-second cooldown and does not stack with other regeneration skills. The burst remains descriptive/conditional and does not become a permanent aura total.
- Pell: 40% attack aura within range 650; a separate conditional 60% active buff for 40 seconds within range 900. Activation contexts remain separate.
- Blugori: armor reduction 25 within range 850, with current native buff identity for stacking.
- Foxy: 20% movement slow within range 925. Its random reward skill is descriptive, not a deterministic recipe.
- Morgan: 0.8-second single stun at 11% per attack; the current tooltip describes distinct lane/story, boss and berserk damage.
- Iceberg: 2-second single stun at 50% per attack; ship construction costs remain informational.
- Leo: 10% slow within range 850, fixed attack-speed behavior, and only 33% damage against story targets.

Native movement fields and complete current skill text are retained for all ten. Unknown damage types remain unclassified; fixed/true damage is not automatically relabeled Physical. Item/Field Buff/enemy/summon entries are outside the inventory roster.

## Community roles and UI

`Unit.communityRoles` is optional metadata containing a `story` or `burgess` role plus an optional nonempty condition. Old Custom files without it remain valid. Unknown role IDs, malformed entries and invalid condition values are rejected. JSON import/export preserves valid metadata.

Role labels require a reviewed Warcraft identity. Story uses explicit flags from 59096; Burgess uses explicit positives from 60366. Numeric stats, old benchmark tables and absent markers never establish labels. Ambiguous identities require a reviewed variant alias; the four Vegapunk variants are matched by their explicit names, and the two Nika variants by their different recipes. The synthetic underscore suffix on the source Snakeman Nika code is normalized only through a reviewed entry-specific alias. Form-specific labels retain actual requirements, including Phoenix form for Marco Limited. Raw annotations and source setup notes remain in the audit.

Story and Burgess badges default on. Config toggles persist independently under `ord_show_story_badges` and `ord_show_burgess_badges`. Badges use the existing SVG icon system and unit text scaling, with contrasting amber flags and blue barbells adapted to dark/light themes. UI labels are simply Story/Burgess. Unknown-requirement wording and 4-point setup annotations are hidden from displayed labels/tooltips while provenance remains available in the audit.

The Roles filter group contains `community-story` and `community-burgess`, participating in the same All/Any selection as game abilities; conditional labels remain searchable. Hiding badges does not clear or disable filters. Gameplay capability filters still use base abilities. A missing role label means unknown, not an asserted inability.

Community labels are separate from capabilities/damage metadata. They do not change buff totals, core membership, damage classification or recommendation scoring/order. Their provenance and conflicting/unmatched entries are retained in `community-role-audit-2.331.json`.

## Version migration and source limitations

Automatic users follow the newest bundle. Explicit choices and valid Custom data remain manual, with one notice per newest release. Existing 2.323 choices stay selected and can be notified of 2.331. Saved 2.330 selections now use the existing retired-version migration: automatic 2.331, retaining valid inventory IDs/bans. Removing Alternate Carrot still discards its obsolete state rather than transferring counts. Golden Week survives the category/icon change because its ID is stable.

Source conflicts remain visible in developer audits rather than product comparison text. Cavendish's Armor Break 3 is explicit patch evidence omitted by the English tooltip. Black Maria uses the patch cooldown of 15 seconds rather than the tooltip's 2. Otama's current map says the receiver gains 4 wood while the fan layout says 6; the current map text is displayed. Gunko's initial selected arrow mode is not established by readable scripts, so mode-dependent skills remain conditional. Golden Week choices represent the selected color, not a simulation of prior enemy debuff accumulation.

## Offline rebuild and verification

Rebuild from committed snapshots without the map or a network connection:

```powershell
python scripts/build-capabilities.py --version 2.331
```

The map, skill, capability-source, team-metadata and damage entrypoints accept the same version and regenerate a consistent release. Their historical default remains 2.323. Version 2.330 is not a supported build target. To inspect a replacement local map before reviewing evidence:

```powershell
python scripts/extract-warcraft-map.py 'ref/ORDR_S2_2.331[R]_english.w3x' --library ref/StormLib.dll --output ref/map-2.331.json
```

Regression coverage includes both graphs, source/map evidence, rejected forged quotations, Bonus Unit ownership/crafting/recommendation exclusions, genuine support totals, label identity/conditions, mixed filters, badge toggles, legacy/Custom migration, version notices, JSON round trips, keyboard/focus and responsive layouts. Historical browser fixtures explicitly select 2.323.

```powershell
node --experimental-strip-types --test tests/*.test.mjs
python -m unittest discover -s tests -p 'test_*.py'
npm run build
npm run lint
# Against a production preview on port 4173:
python tests/browser-versions.py
python tests/browser-bonus-community.py
```
