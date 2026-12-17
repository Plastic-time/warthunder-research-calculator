# Spectre 35 data review

The [December 16 release](https://warthunder.com/en/game/changelog/current/1930) and [regular live channel](https://gist.github.com/gszabi99/5dff49168c9b918ea9d3062c99937a55/06100dd52043244fafd0742b4539a6043614c480) identify the update and build. The review uses [2.63.0.12 at 9c22889555881fc55987a54d597b5f6f84410208](https://github.com/gszabi99/War-Thunder-Datamine/tree/9c22889555881fc55987a54d597b5f6f84410208/char.vromfs.bin_u/config). The 2.63.0.13 build was on the dev channel. The manifest records file hashes under `spectre35.sources`. The original base snapshot and unresolved prices retain their previous status.

## Vehicles

The calculator adds the 38 announced vehicles and the [Chinese T-34-85/TPO-50 event reward](https://wiki.warthunder.com/unit/cn_t_34_85_tpo_50). The reward was present in the 2.61.0.65 shop and has no NEW badge. The new entries comprise 27 ordinary vehicles, nine packs, two Golden Eagle vehicles and one reward. The latter twelve have no ordinary research budget.

The [new submarine lines](https://warthunder.com/en/news/10375-development-submarines-in-war-thunder-en) start independently at bluewater rank III. Each nation gets three researchable submarines and a rank IV pack. The six changed unlock requirements cover US, Soviet, British, Italian and French bluewater fleets and the French coastal fleet.

Current shop requirements take precedence over future links for the M3A3 Bradley, P-36G, late Leopard 1 folder, Albatros, Ikoma and Centauro II. Sumner now requires Erie. Three new folders cover Firefly/P1Y1, Atlanta/Juneau and Kleber/Jurien. The first vehicle satisfies the downstream requirement. The German M48A2 G A2 moves to rank V. Eleven existing vehicle prices changed. The local service now uses the same bundled prerequisites as Pages. Applying an older shop table on top of the bundled trees previously skipped the F-101C and F-102A on the US F-35A route.

## Modifications

The 39 additions have 667 visible modifications. Across existing trees, 65 modules were added and 33 retired. Fifty existing trees changed, including costs, tier gates and prerequisites. The four manually corrected vehicles retain their approved values. Of the 53,967 modules, 28 have manually reviewed Golden Eagle prices on the Ka-29 and Do 217 J-2, and five Ka-29 links differ from the game file. All other prices and links match. Wiki supplied presentation details. The game files determine visible membership, costs and research links.

Run `node tools/audit-modification-membership.cjs <source-directory>` with the pinned version, wpcost and modifications files. Then run `node tools/build-custom-battle-ratings.cjs <path-to-wpcost.blkx>`. All 56 profiles require matching tiles. The stored base RB now matches the first step in each profile. The card displays the full range. The release has 3,317 vehicles, 3,307 independent trees and 53,967 visible modifications.