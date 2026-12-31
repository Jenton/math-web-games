# Credits

Art and sound in `assets/kenney/` come from the **Kenney Game Assets All-in-1** bundle by Kenney (https://kenney.nl),
released under **CC0 1.0** (public domain). Credit is not required but is given with thanks.

Packs used: Shooting Gallery, Toon Characters and Platformer Pack Remastered (Arrow Range, `assets/kenney/archery/`), Animal Pack Remastered, Tiny Dungeon, Tiny Town, Monster Builder Pack, Background Elements Remastered and Map Pack (Creature Quest art, built by `tools/make_quest_assets.py` into `assets/quest/`), Platformer Assets Base, Generic Items (Lemonade Stand, via `tools/make_lemonade_assets.py`), Physics Assets, New Platformer Pack (the Balance card weight), Letter Tiles (also the home-screen icon, `tools/make_icon.js`), Medals, Particle Pack, Emote Pack, Puzzle Pack 2,
Tiny Dungeon, Tower Defense, Pixel Platformer, Fonts (Kenney Future), and the audio packs Interface Sounds, UI Audio, Digital Audio, Retro Sounds 2, Impact Sounds,
RPG Audio, Music Jingles, Music Loops and Voiceover Pack. Images were downscaled and audio was converted from Ogg to M4A
with `tools/make_kenney_assets.sh`.

## Arrow Range (`assets/kenney/archery/` and three `sfx/` files)
All CC0 1.0 by Kenney (https://kenney.nl); every file was downscaled or converted by `tools/make_kenney_assets.sh`.
- **Background Elements Remastered:** `sky`, `hills`, `hillsLarge`, `groundLayer1`, `cloudLayer1`, `tree`, `treeSmall_green1`, `bush1`, `castleWall`, `castleWallAlt`, `tower`, `towerSmall`, `cloud1-3`.
- **Shooting Gallery:** `wood`, `post`, `target_colored`, `target_red1`, `target_red3`, `target_white`.
- **Platformer Pack Remastered:** `flagRed1`, `flagRed2`, `flagRed_down`.
- **Toon Characters:** `male_*` and `female_*` poses (`side`, `idle`, `hold`, `attack0`, `attack1`, `cheer0`, `hurt`).
- **Interface Sounds:** `sfx/bow_twang` (from `pluck_001`). **RPG Audio:** `sfx/arrow_fly` (`cloth3`). **Impact Sounds:** `sfx/arrow_thunk` (`impactSoft_heavy_000`).

## Spirit Duel
- The bodies, limbs, outfits and expressions are drawn in code (`js/spiritbody.js`, `js/spiritface.js`), original to this project.
- Animals (chick, frog, owl, panda, rabbit, penguin, cow, pig) are from the Kenney Animal Pack (CC0 1.0, https://kenney.nl); the files were already in `assets/kenney/animals/`. The sky uses `hills` and `cloud1-3` from the Arrow Range set (Background Elements Remastered). No new art or sound files.
- The rules of the Classic Duel (secret simultaneous plans, damage, push, parry, crumbling edge) come from a friend's two-player prototype. The code here was written from scratch with new move names and a new theme, and a test checks that it plays out identically. That prototype has no licence file, so ask the friend before this ships widely.

## Our own sounds
- `assets/kenney/sfx/card_soft` is not from Kenney: `tools/make_tap_sound.py` generates it.

## Move sounds (Spirit Duel) and the soft hit
All CC0 1.0, taken from the npm package `game-sound-effects` 0.2.6 and trimmed and filtered by `tools/make_move_sounds.sh`.
- **Kenney:** `sfx/sp_hop` (Digital Audio `phaseJump1`), `sfx/sp_flame` (Sci-fi Sounds `thrusterFire_003`), `sfx/sp_earth` (Sci-fi Sounds `explosionCrunch_000`), `sfx/hit_soft` (Impact Sounds `impactPunch_medium_000`).
- **OpenGameArt authors:** `sfx/sp_wind` (`wind-3`), `sfx/sp_shield` (`bubbles-2`), `sfx/sp_splash` (`splash-2`), as named in that package, which lists them as CC0.
