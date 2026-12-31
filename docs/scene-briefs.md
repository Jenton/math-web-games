# Scene briefs

One brief per game, in the five-line shape `docs/new-game-checklist.md` asks for. Written for Sort & Rule and Cut & Share when they were brought up to the polish bar
(11 Nov 2026); add new games here.

## Sort & Rule: the castle gate
1. **The place.** A stone gate in the middle of the screen with a guard in front of it. Numbers wait as wooden tiles below. Tiles that pass land in a green
   "let through" yard on the left; tiles that are stopped land in a pale-red "stopped" yard on the right. Art: Tiny Dungeon (door `t46`, open archway `t10`, wall `t28`,
   knight `t96`), Kenney tile frames (Wood, Yellow, Metal), emotes.
2. **Things that move.** The door, the guard's emote, and each number tile that travels to a lane. *Today these are static state swaps (door closed or open, emote shown);
   the motion is the next pass, see `docs/animation-guide.md`, "Sort & Rule and Cut & Share: animation plan".*
3. **The path.** A tile leaves the tray, goes to the gate, then to one of the two yards. It never just appears.
4. **Feedback.** Right rule: medal and stars. Wrong rule: the hint names a number to test, or shows the arithmetic that contradicts the guess. Lose: the rule is revealed.
5. **Math is the mechanic.** Could a kid play well without the math? No: every test is a clue, and a guess is explained from the player's own tests.

## Cut & Share: the pizza party (v2, Dec 2026: fraction answers and "which table")
Why it changed: an adversarial review found that "cut into as many slices as friends, give each friend as many slices as pizzas" solved every puzzle (full stars about 70% of the time at 4th grade), the fraction was only shown after winning, and stars rewarded fewest cuts (a least-common-multiple skill) rather than fractions.
1. **The place.** A wooden table with the pizzas above it and the friends (Kenney animals) sitting at it, each with a plate. Art: Animal Pack animals, the hand-drawn SVG pizza. For a "which table" puzzle the screen shows two tables side by side, each with its pizzas and its friends.
2. **Things that move.** Each friend's plate redraws as you choose (empty until you choose). When the fraction is right the whole pizzas are cut into slices. *Not built yet: slices travelling from the pizzas to the plates.*
3. **The path.** Step 1: say what fraction of a pizza each friend gets (a top and a bottom number). Step 2: the pizzas are cut for you into a number of slices that is a multiple of the bottom number, so say how many slices each friend gets. That makes the player see 3/4 = 6/8. There is no free "cut into any number" control. "Which table" puzzles are puzzles 2 and 4 of a round from 3rd grade (stars 2-3) up, and need P1/F1 against P2/F2.
4. **Feedback.** Right: the fractions that are equal (3/4 of a pizza is 6/8). Wrong fraction: the player's own number checked against the pizza ("4 friends x 3/8 = 1 1/2 pizzas, there are 3, so some is left over"), never the answer. Wrong slices: slices made, slices used, left over or missing. Wrong table: the first hint shows both shares and says "now compare"; the last shows both over the same bottom number. Stars lose one per wrong try and one for a right fraction that is not in simplest form; the win text says exactly why a star was lost.
5. **Math is the mechanic.** Could a kid play well without the math? No: the answer is a fraction the player must produce; the control starts empty and the check button is disabled until the player has chosen; "which table" pairs are never ones where one table has more pizza and fewer friends; tests (`tests/cutshare.test.js`) check this.

## Arrow Range: the misty archery field (planned, not built; logic is in `js/archerylogic.js`)
Side view, per the owner (12 Nov 2026). Art chosen: smooth vector (item 5; the search results are under "Art" in `docs/game-ideas.md`).
1. **The place.** A side-on field at phone width (375 px): sky and hills behind; the archer at the left on a ground strip or a wooden platform; a **distance ruler** along the
   bottom of the field (tick marks, sparse labels, the tapped tick lights up); a **height ruler** down the left edge (only for rounds that have height); a wind flag on a pole (in the foreground grass below the ruler, only on wind shots, so it never reads as part of the number line);
   a tower or tree a fixed distance away for height shots; and a **mist bank** over the target area. The target stands somewhere in the mist and is never drawn at its real spot before the shot.
   The scout's note sits in a sign or scroll above the field. After the four aimed shots the scene changes to the **scoring board**: a big target with rings, each ring a tappable value, and three or four arrow slots.
2. **The things that move.** The archer (an idle breath and a bow draw when a tick is chosen), the wind flag (waves faster in stronger wind, still on a calm day), drifting mist,
   and a bobbing aim marker on the chosen tick. Every state has life: even while waiting, the flag and mist move.
3. **The path of the action.** Tap a tick (or two ticks, in height rounds) and the bow turns to the aim. Loose: the arrow flies in a **visual arc** from the bow to the landing spot,
   with the wind visibly nudging it in wind shots. The arc is `ARCH.arcPoints`, which always ends exactly on the chosen spot, so the math is never changed by the animation.
   On a hit the mist parts and the target is revealed in its real position (a miss never reveals it). Hop shots start from the last arrow, which stays stuck in the ground.
4. **The feedback moments.** Right: the arrow thunks into the target, a ring flash, the Bullseye line with the arithmetic ("6 × 7 = 42"). Wrong: the arrow sticks where it landed, the target stays hidden (revealing it would give the answer away on the retry)
   and the message counts the ticks ("1 tick short", "Right distance, but 2 ticks too low"; wind shots show target minus wind). Win: medals as in the other games, stars from wasted arrows.
   Sound only through `js/sfx.js`: fixed bow twang, a hit and a miss, and the result sound must not be masked by the flight sound. Reduce motion: the arc becomes a quick fade to the landing spot.
5. **The Kenney assets.** Smooth vector family only, all in `assets/kenney/archery/`: backdrop `sky`, `hills`, `hillsLarge`, `cloudLayer1`, `cloud1-3`, `tree`, `treeSmall_green1`, `bush1` (Background Elements Remastered); height rounds use `tower`, `towerSmall` or `castleWall` as the wall and `wood` (tiled) with `post` as the platform; the wind flag is `flagRed1`/`flagRed2` alternating for the wave and `flagRed_down` for a calm day; the scoring board and the hidden target use `target_colored`, `target_red1`, `target_red3`, `target_white` (Shooting Gallery); the archer is the Toon Characters `male_*` or `female_*` poses (idle, side, hold, attack0 to draw, attack1 to loose, cheer0 on a hit, hurt on a miss). **Draw as small original SVG:** the bow, the arrow, the quiver, the mist bank and the rulers (none exist in the bundle). No pixel-art tile in this scene.

**Could a kid play well without the math?** No. The target is hidden, the ruler labels are sparse (the tests check that most targets sit on unlabeled ticks), the note is in a different form from the ruler
(fractions on a decimal ruler, expressions, percents), a miss costs a star, and the scoring board has a single exact total that most ring combinations miss.


## Spirit Duel: the cloud arena
1. **The place.** A side view at 375 px: a bright sky with eight stone tiles in a row and a bank of clouds in front. Two animal spirits stand on the tiles (Kenney animal heads on our own drawn, jointed bodies in green and blue outfits; the Boss Detective boss is drawn bigger). A small bar above the arena shows each side's name and five spark stars. Under the arena is one panel for everything else (modes, planning, clues, results).
2. **Things that move.** Slow clouds behind; both spirits bob. In a beat the view leans in, then hops arc with dust, attackers wind up and strike with their element (flame stream, stone from the ground, bubble, wind dash with after-images), and a hit freezes for a moment before the knockback. From the third exchange the outer tiles turn orange and wobble, then tip and drop. A spirit bumped off tumbles behind the clouds and pops up sitting safely on one; one with no sparks sits down dizzy; the winner hops for joy.
3. **The path.** Menu of four modes, then an opponent (computer or friend), then each exchange: plan 2-3 moves in secret (pass the phone with a cover screen between), watch both plans play out beat by beat, read the one-line result for each beat, next exchange. Puzzles: read the clues, build their plan, then pick a plan that beats it. Boss: plan, watch, after two exchanges you may name the boss's rule.
4. **Feedback.** Every beat gets a plain sentence ("Flame puff beats Earth bump. 1 spark lost."). A wrong puzzle guess names the clue it breaks. A wrong boss rule names the exchange that disproves it. Right and wrong sounds are fixed (`js/sfx.js`).
5. **Assets.** Kenney animals plus inline SVG move icons; all motion is CSS and respects Reduce motion.

**Could a kid play well without the logic?** Classic and Clue Duel: partly (it is a guessing game, that is the point of a faithful mode). Puzzles: no, the clues are the only way to find the plan, and the generator checks the answer is unique. Boss: no, the boss's rule is hidden and every pair of rules is told apart by the tests.
