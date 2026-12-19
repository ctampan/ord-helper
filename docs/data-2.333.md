# ORDR 2.333

At the time 2.333 shipped, the catalog contained 2.331 and 2.333. The current app catalog contains only 2.334. This historical 2.333 snapshot has 287 units; its map was read from the English variant with SHA-256 `fc20996553f0e207ee39d47977fd2d9dce8c474c38287043c0405dbca46561b2`.

## Unit changes

The notes below use `ref/message.txt` as the 2.333 changelog, per the user's instruction. Values and descriptions were checked against the English 2.333 map where readable.

| Unit | Change recorded for 2.333 |
| --- | --- |
| Shiki — Mystic | Fixed the stun from Mystic Eyes of Death Perception so it can trigger again instead of only once every 8 seconds. |
| Iceburg — Special | Master Shipwright wood costs: Baratie and Moby Dick 10 → 6; Ark Maxim and Thousand Sunny 15 → 10; Red Force 20 → 18. |
| Kid — Transcendence | Fixed the attack target changing when Kid uses a health-based skill. |
| Bonney — Transcendence | Full skill rework. Free Future transforms Bonney into Nika for 7.5 seconds (8.5 seconds at the enhanced level); Nika Punch deals 3,000,000 Magic damage plus 250,000 Physical damage per Age Manipulation stack and stuns the area for 1.5 seconds. |
| Usopp — Transcendence | Sniper King total-HP damage: Boss 4.25% → 3%; Enraged 14.25% → 12%. |
| Chopper — Transcendence | Hoof Palm: 175% basic attack damage + 1,750,000 Physical → 165% + 1,650,000; fixed damage from 175% to 165% of single-target skill damage. |
| Jinbe — Transcendence | Vagabond Drill no longer reduces defense by 25 at 10+ Armor Break stacks; mana cost 100 → 90. Ocean Current Shoulder Throw: chance 6.25% → 7%; Physical damage 1,750,000 → 1,800,000 (Magic damage remains 450,000); single-target fixed damage 225% → 5,000,000. |
| Blackbeard — Transcendence | Black Vortex single-target stun: 3 seconds → 1.5 seconds and now ignores resistance. |
| Coby — Transcendence | Successor of Heroes coefficients increased: Six Powers damage per buff 23% → 25%; Combination Attack chance per buff 0.23% → 0.25%; Honesty Impact damage per buff 2.3% → 2.5%. |
| Doflamingo — Transcendence | Overheat explosive damage against current HP: 0.6% → 0.7%; applies at half value against bosses, Story enemies, and Enraged enemies. |
| Robin — Transcendence | Hana Hana no Mi targets 7 → 12; critical chance 15% → 20%. |
| Lilith — Transcendence | Information Processing gains 50% splash damage within 375 range on attack. |
| Law — Transcendence | Fixed Story-mode Gamma Knife damage being incorrectly credited to Player 1's contribution. |
| Shanks — Transcendence | Haoshoku Haki adds 10% Magic damage taken to enemies hit by the Haki. |
| Roger — Immortal | Kamusari Boss damage: 40% → 50% of current HP. |
| Gaban — Immortal | Heavenly Axe damage against lane and Enraged enemies: 55% → 40% of total HP. Mountain-Eating Ogre's extra Bucheonrak trigger threshold: 30 → 45 activations. |
| Bullet — Immortal | Base attack power: 250,000 → 220,000. |
| Shiki — Immortal | Fixed Lion Drop's stun failing to trigger. |
| Sengoku — Immortal | Shockwave adds Magic damage equal to 3% of the target's current HP. |
| Oden — Eternal | Fixed Paradise Totsuka bonus damage being disproportionately high against certain units. |
| Hancock — Eternal | Slave Arrow lane-monster explosive damage: 0.1% → 0.09% of total HP. |
| Ace — Eternal | Fire Fist adds 4% Magic damage taken to one target. Firefly activation chance 12.5% → 10%; damage changes from 300,000 + 1,500,000 Magic to two hits of 200,000 + 800,000 Magic. Each 5% Magic amplification adds one hit, up to five. |
| Vivi — Eternal | Fixed Moving Shot upgrading at level 9 instead of level 10. |
| Rebecca — Limited | Fixed base HP regeneration per second not being applied. |
| Katakuri — Limited | Attack type changed to Piercing. Observation Haki critical multiplier against Boss, Story, and Enraged targets: 6.25× (8× enhanced) → 5.25× (6.25× enhanced). |
| Enel — Limited | Lightning Strike damage: 850,000 (8,500,000 single-target) → 700,000 (7,000,000 single-target). |
| Marco — Limited | Phoenix Flames HP cost: 15 → 10. |
| Black Maria — Distortion | Oiran Knuckle: 150,000 + 0.75% lost HP → 77,000 + 0.77% lost HP. |
| Perona — Distortion | Removed Negative Hollow's explosive damage amplification. |
| Queen — Distortion | Ice Demon stun: 0.95 seconds → 1.1 seconds; range 500 → 550. |
| Shiki — Legendary | Rockfall chance 5% → 10%; Armor Break 2 → 1; damage per hit 185,000 → 87,500. Fixed AoE damage not applying per hit. |
| Caesar Crown — Legendary | Gas-Gas Fruit damage every 0.4 seconds: 3,333 → 33,333. |
| Shanks — Legendary | Conqueror's Haki adds 8% Magic damage taken to enemies hit by the Haki. |
| Dragon — Legendary | Wind-Wind Fruit stun: 2.5 seconds → 2.65 seconds; range 500 → 525. Removed Cutting Wind. Revolutionary attack damage buff 25% → 35%, attack speed buff 5% → 7%; removed its movement slow and defense reduction. |
| Gunko — Legendary | Aloe targets the closest unit as its primary target. Arrow Barrage explosive damage: 50,000 + 0.2% → 50,000 + 0.175% of target total HP per hit. Sure-Hit Arrow line-monster damage: 4% → 3.75% of total HP. |
| Gecko Moria — Legendary | Fixed explosive damage scaling with attack power. Moria and General Zombie base attack power: 56,000 → 50,000. |

## Recipes and map review

- Cross-checking all 245 catalog recipe entries against the supplied 2.333 ORDSearch snapshot found two missed updates: Carrot requires four Absalom instead of two, and Bonney Transcendence also requires Kuma Transcendence. All other mapped unit ingredients agree. Extra costs such as wood, gold, Lucky Tokens and Trait Points, plus Moria-created zombies, remain documented as materials rather than catalog units.
- Four raw unit objects were added to the map. Two are dummies; the Nika form is mapped to Bonney Transcendence and the Gaban premium form to Gaban Immortal. No duplicate catalog units were added.
- Map object delta versus 2.331: unit objects +4 / −0 (43 changed); abilities +1 / −10 (117 changed); upgrades +0 / −12 (9 changed); items unchanged; buffs +1 (10 changed).
- `war3map.j` could not be read (error 1392), so trigger-only behavior is not inferred. The final changelog file ends at the Shadow Asgard heading; no text beyond that point was available to record.
- The supplied TMO page is an unversioned personal layout. It is retained for audit context only and does not replace catalog values or recipes.

## Sources and rebuild

- English map: `ref/ORDR_S2_2.333[R]_english.w3x`
- Changelog: `ref/message.txt` (treated as 2.333 per user instruction)
- Recipe helper snapshot: `ref/2.333/ordsearch.html`
- TMO audit snapshot: `ref/2.333/tmo.html`
- Rebuild the reviewed data offline with `python scripts/build-capabilities.py --version 2.333`.
