# Aircraft data review for 2.63.0.54

The [live update](https://warthunder.com/en/game/changelog/current/1937) matches [Datamine revision 0379631ffca6dad091cd7c4a1aed5a8d8c5b2fac](https://github.com/gszabi99/War-Thunder-Datamine/tree/0379631ffca6dad091cd7c4a1aed5a8d8c5b2fac). The manifest and modification catalog record source hashes under `aircraftReview`. The [original Spectre 35 review](game-data-2.63.0.12.md), its 38 release badges and the base cost snapshot remain separate.

| Aircraft | Change | Full RP | Full SL |
| --- | --- | ---: | ---: |
| J-35 | PL-12A → PL-15 → PL-10. Tier IV requires three tier III purchases. | 317,000 | 487,000 |
| F/A-18E Block II and Australian F/A-18F Block II | AIM-9M unlocks AIM-120B and AIM-120C independently. The 20 mm belts and guns move to tiers II and III. Tier IV requires four tier III purchases. | 305,900 each | 476,000 each |
| F-35I | SPICE 1000 replaces SPICE 1000/2000. The old save key maps to the new tile. | 317,000 | 483,000 |

The J-35 uses the Chinese short weapon name 霹雳-15. PL-15 costs 16,000 RP and 24,000 SL. Starting from stock, the minimum PL-10 route costs 117,000 RP and 179,000 SL.

Across 31 aircraft, 23 air RB ratings rise from 15.0 to 15.3. Eight aircraft have revised ground ratings in their selectable loadouts. The J-35 is 15.3 in air RB and 14.3 in ground RB.

Run `node tools/audit-modification-membership.cjs <source-dir>` with the pinned version, wpcost and modifications files. All 3,307 trees match visible membership, with 53,970 modifications. The existing Ka-29 and Do 217 J-2 corrections retain 28 Golden Eagle prices and five Ka-29 prerequisites. Run `node tools/build-custom-battle-ratings.cjs <path-to-wpcost.blkx>` to verify the source hash and regenerate all 56 profiles.
