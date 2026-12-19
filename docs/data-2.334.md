# ORDR 2.334

The bundled catalog now contains only 2.334. It has 287 units and is built from the reviewed 2.333 catalog baseline.

## Relevant unit updates

| Unit | 2.334 update recorded in the catalog |
| --- | --- |
| Iceberg — Special | Top-Class Shipwright now prompts for confirmation, has no cast time, and has a 1-second cooldown. |
| Foxy — Special | Davy Back Fight now prompts for confirmation, has no cast time, and has a 1-second cooldown. |
| Yujiro — Mystic | Back Demon (Baemyeongwi) now prompts for confirmation, has no cast time, and has a 1-second cooldown. |
| Uta — Eternal | Note Soldiers no longer move on their own. |
| Sabo — Transcendence | Bond Fire Fist no longer displays the Nika effect. |
| Law — Transcendence | Room now grants allied units 55% Attack for 5 seconds; its former self Attack bonus is removed. R-Room lasts 6 seconds. Amputate triggers when Room ends; with Trait Enhancement it becomes Amputate :: R and deals 2,500,000 + 2.5% of the target's current HP as Magic damage. |
| Luffy — Transcendence | Hawk Gatling's tooltip activation chance is corrected from 2.5% to 3%; the patch notes say its actual performance is unchanged. |
| Bonney — Transcendence | Piercing Time no longer affects Story targets. |
| Brûlée — Legendary | Mirror Mirror copy now prompts for confirmation, has no cast time, and has a 1-second cooldown. |
| Yamato — Transcendence | Utility Board penalty is updated from -15 to -10. |

Other 2.334 notes about interface behavior, account compensation, mission naming, treasure display, and visual bugs do not change this catalog's unit data.

## Sources and limits

- English map: `ref/2.334/ORDR_S2_2.334[R]_english.w3x`
- Map SHA-256: `b66b73c6dfb8491d561e9d036995a4210747b5d318be3055e058b4b5cc62b300`
- The map's `war3map.j` could not be read (error 1392). Trigger-only behavior is recorded from the supplied 2.334 patch notes and is not independently inferred from scripts.
- The translated map extraction is saved as `ref/map-2.334.json`.

## Rebuild

```powershell
python scripts/build-capabilities.py --version 2.334
```
