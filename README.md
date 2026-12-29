# Puzzle Lab

Puzzle-first math games for kids, kindergarten through 6th grade. The math *is*
the gameplay (think Number Munchers), not a quiz you answer to unlock the game.

## Play
Open `index.html` in any browser (no install, no accounts). If saving ever seems flaky when opened as a plain file (some browsers treat `file://` pages differently), run
`python3 -m http.server` in this folder and open http://localhost:8000 instead; the hosted site behaves like that.
Share a game with someone who has no profile: add `?play=<game>` to the address (for example `/?play=spirit`). They answer one grade question and play as an unsaved guest.

Progress is saved privately on the device. To keep it safe or share it across devices, use "Sync between devices (grown-ups)" on the home
screen (see below), or "Save a backup file".

### How saving works
Everything is stored in the browser's `localStorage` on the device you play on (key `mathQuest.v2`). There are no accounts and nothing is sent
anywhere unless a grown-up turns on cloud sync. Each player has their own settings, per-skill right/wrong counts, game progress, and Creature Quest level, XP,
creatures and team. Saves happen automatically (after each card played, each win, each puzzle). The home screen shows when it last saved.
The save format is built so that progress from several devices can be **merged without losing anything**.
**Cloud sync is built and live** (opt-in): a grown-up sets up a family code on one device and adds the others. Saves are encrypted on the device
before upload, stored in one Firestore document per family, and merged on every sync (design and limits: `docs/sync-design.md`). Without sync,
progress does not move between browsers or devices on its own: use the backup file. Clearing site data or some iPad/Safari storage clean-ups can erase it, so back up now and then.
Older (v1) saves are migrated automatically on first load, and the old data is kept untouched as a backup.
In Creature Quest the current five-battle adventure is not saved: leaving mid-adventure restarts it at battle 1, but XP, level and
creatures already earned are kept.

## What's here
- Player profiles with a default grade level (each game can set its own grade and challenge without touching the default) (K-1, 2-3, 4-5, 6) and a 1-3 star challenge setting
- **Munchers**: munch only the numbers that fit the rule. Wrong munches explain why.
  Skills: sums to a target, even/odd, greater/less (and the number line), multiples,
  rounding, factors, primes, expressions, equivalent fractions, exponents. Third and fourth graders also meet fractions equal to or compared with a half,
  tens-times (6 × 40 = 24 tens), sums within 1000, and tenths = hundredths = decimals.
- **Balance**: work out the mystery weight `?` to level the scale (it only tips after you lock in, 3 tries per puzzle, worked solution after a miss); K-6 equations
  (one unknown at K-1, unknown on both sides at 6th)
- **Machine Builder**: chain operation cards to turn a start number into a target in the fewest steps
  (par is computed exactly by search, so star ratings are fair)
- **Number Defense**: tower defense where the math is choosing towers. Numbers march at your castle; each tower has a rule
  ("multiples of 3", "primes") and only stops numbers that fit. Read the whole wave, spend limited gold to cover it, then watch it play out.
- **Lemonade Stand**: run a stand day by day. Each day has four linked jobs: set the price, buy stock for the crowd it brings, and make change for
  two customers (coins or a number picker). Wrong answers show the arithmetic.
- **Number Line Runner**: the number line is a rope over a river (built per grade, K to 8: counting, tens, then for 3rd grade fractions, products, rounding and tens-times, then decimals, negatives and percents). The sign says "Land on 3/4" or "Hop 1/2 to the right"; tap a tick to aim, press
  Jump, and the hero leaps and lands exactly there. The spot is never marked, so you read the ticks (whole numbers, fractions, mixed numbers,
  decimals, percents, negatives). A miss splashes and the message counts how many ticks you were off.
- **Grades:** a player picks one setting, their grade (K to 8), when the profile is created, and can change it on the settings page (the gear in the menu header). Every game plays at that grade, with about a third of the items drawn from the grade above as "bonus challenges" that go easy on stars (Arrow Range has grade-specific content for K to 8; the other games map the grade onto their existing difficulty levels). Plan and the standards behind it: `docs/grade-and-difficulty-plan.md`.
- **Arrow Range**: an archery field in the mist. A scout's note says where the hidden target is ("Shoot to 3/4", "Shoot 1/2 further than your last arrow", "Across 6, up 3", or a wind that pushes the arrow); work out the number, aim on the distance ruler (and the height ruler
  for height shots, including platform-relative heights and heights below ground), and loose. The arrow flies in an arc; a hit parts the mist, a miss counts the ticks you were off. Each round ends on a scoring board: pick rings that add to an exact total.
- **Escape Room**: locked in a pixel dungeon room with three chests. Tap a chest and your hero walks over; crack its lock (a number
  pattern, a keypad code built from arithmetic clues, a scale, or a machine chain) to open it. Open all three and the exit door opens.
- **Creature Quest**: a turn-based RPG. You fight groups of 1 to 3 monsters, each with its own weakness ("multiples of 6", "armored: only 3/4 or more breaks
  through"). Tap a monster to target it, and play the card that fits: a right card does damage, a wrong one does none. Classic turn order: every friend attacks once,
  then every monster attacks. A grown-up can start Creature Quest over from its home screen ("For grown-ups"). Friends have special powers (hit all, shield, heal, stun, hints...). Five encounters per adventure, including a boss whose big attack a
  Balance puzzle cancels, and two cages: win to free a friend. XP, levels, and a team of up to 3.
- **Sort & Rule**: a gate has a secret rule; test numbers, spot the pattern, then pick the rule (fewer tests = more stars)
- **Cut & Share**: share pizza fairly. You work out what fraction of a pizza each friend gets, then how many slices that is once the pizzas are cut (equivalent fractions), and from 3rd grade some puzzles ask which of two tables gets more pizza each. A wrong try checks your number against the pizza that is really there
- **Spirit Duel**: a pass-the-phone or versus-the-computer duel between animal spirits. Each exchange you secretly plan 2-3 moves (flame, earth, splash, wind, hop closer, hop back) and both plans play out together; flame beats earth, earth beats splash, splash turns flame and wind back. Four modes: **Classic Duel** (best of 3 rounds, no clues), **Clue Duel** (you hold 4 of 6 moves and learn one the other side lacks), **Duel Puzzles** (the clues pin down the other plan exactly: build it, then beat it) and **Boss Detective** (the boss follows a hidden rule; watch, test, then name it; good for two sharing a phone). Nobody is hurt: a fighter who is bumped off floats down to a cloud. Logic is the mechanic rather than arithmetic. Each fight is revealed slowly, one beat at a time, one player's move and then the other's.
- **Spirit Duel**: a pass-the-phone or versus-the-computer duel between animal spirits. Each exchange you secretly plan 2-3 moves (flame, earth, splash, wind, hop closer, hop back) and both plans play out together; flame beats earth, earth beats splash, splash turns flame and wind back. Four modes: **Classic Duel** (best of 3 rounds, no clues), **Clue Duel** (you hold 4 of 6 moves and learn one the other side lacks), **Duel Puzzles** (the clues pin down the other plan exactly: build it, then beat it) and **Boss Detective** (the boss follows a hidden rule; watch, test, then name it; good for two sharing a phone). Nobody is hurt: a fighter who is bumped off floats down to a cloud. Logic is the mechanic rather than arithmetic.
- One setup screen per game: pick grade and challenge in plain language, then Play
- Four visual skins (Block World, Creatures, Fantasy, Cute), "calm" mode with no glitches

## Deploying
Merging to `main` publishes the site automatically (`.github/workflows/firebase-hosting-merge.yml`): it runs the node tests, builds a clean
folder with `tools/build-site.sh` (only the files the game needs), deploys that folder to https://math-quest-family.web.app, and then checks
the live site (what must be public is, and `.git`, workflows, docs, tests and Firebase rules are not). To publish something that is not on
`main` yet, use `tools/deploy-hosting.sh` (`--dry-run` shows what would go out). **Never deploy from the repo folder itself**: that publishes
`.git` and more, and a broad ignore pattern once hid every Kenney asset. `tests/site-build.test.js` guards both mistakes.

## Develop
```
node tests/engine.test.js    # verifies every Munchers rule at every band/star level, and the grade 3 and 4 extra rules (fractions, tens-times, sums within 1000, tenths)
node tests/puzzles.test.js   # verifies Balance solutions are unique and Machine par is optimal
node tests/newgames.test.js  # Sort & Rule has one fitting rule; Cut & Share fraction/slices/compare answers are exactly right; Balance worked steps
node tests/spirit.test.js  # Spirit Duel: rules match the original prototype (hash of 269,535 beats), puzzles have exactly one answer, AI plans are legal and the champion is hard to exploit, boss rules are obeyed and tell apart, kid-safe wording
node tests/cutshare.test.js  # Cut & Share design: fractions never whole, no obvious compare winner, compare puzzles 2 and 4 of a round, star rule
node tests/shop.test.js      # verifies Lemonade Stand jobs have one right answer in every band
node tests/rpg.test.js       # verifies Quest: every ally effect, the round-based turn order, enemy retaliation, starting over, rescues, and that perfect play always wins while ignoring the math loses
node tests/escape.test.js     # verifies every Escape Room lock has one right answer in every band
node tests/runner.test.js     # verifies every Number Line Runner target equals its tick and every wrong tick is explained
node tests/archery.test.js    # verifies every Arrow Range note equals its target for grades K to 8 (fractions, products, rounding, percent of), wind and height arithmetic, the stretch rules, the scoring board is solvable and the arc ends on target
node tests/grades.test.js     # verifies the grade labels, the old-band mapping and the on-grade / stretch pick
node tests/standards.test.js  # verifies the standards labels shown in the grown-ups view (every skill labeled or knowingly left out)
node tests/browser/layout.browser.js     # (Playwright) side-by-side layouts on iPad and laptop, stacked on a phone, nothing overflows sideways
node tests/browser/keyboard.browser.js   # (Playwright) keyboard-only Escape Room, Cut & Share (numbers, table keys) and Arrow Range, and the keyboard hints
node tests/browser/grades.browser.js     # (Playwright) the grade is chosen at creation, asked once for old profiles, changed on the settings page
node tests/browser/levels.browser.js     # (Playwright) the grade is the only difficulty setting: every game follows it, old per-game overrides are ignored, no pickers
node tests/browser/bonus.browser.js      # (Playwright) every graded game starts on a forced bonus item without errors, at grades 0, 3, 6, 7 and 8
node tests/browser/profile-settings.browser.js # (Playwright) the settings page behind the gear in the menu header: not on the menu, rename a player, change their buddy and grade, delete them
node tests/tdlogic.test.js   # verifies every Number Defense wave is solvable within budget and that you cannot buy the whole shop
node tests/worldmap.test.js  # verifies the Quest world-map data and unlock rules, and that every enemy and ally has art in both themes
node tests/save.test.js      # verifies the save format: v1 migration, and that merging devices never loses progress
node tests/sync.test.js      # verifies cloud sync: encryption, family codes, and pull/merge/push against a fake backend
node tests/firebase-backend.test.js  # verifies the Firebase adapter against a fake of Firebase's sign-in and Firestore (conflicts, offline, tokens)
node tests/browser/sync-ui.browser.js        # optional, needs Playwright: drives the sync screens with two simulated devices
node tests/browser/save-migration.browser.js # optional, needs Playwright: v1 migration, all four games, backups, merging two devices
node tests/browser/quest.browser.js          # optional, needs Playwright: plays whole Creature Quest adventures through the real buttons
node tests/browser/map.browser.js            # optional, needs Playwright: plays a whole Creature Quest world-map region (story, groups, rescue, boss, next region)
node tests/browser/spacing.browser.js        # optional, needs Playwright: every back button has breathing room above the content below it (any new screen is checked automatically)
node tests/browser/guest.browser.js      # optional, needs Playwright: a direct link such as /?play=spirit skips the player list and plays as an unsaved guest
node tests/browser/spirit.browser.js     # optional, needs Playwright: plays all four Spirit Duel modes at 375px (duel to the end, pass-the-phone, clue hand, puzzle, boss)
node tests/browser/newgames.browser.js    # optional, needs Playwright: plays Sort & Rule and Cut & Share (fraction, slices, which table, lose); art loads, sound button covers nothing, win text is honest
```
Code layout: `js/engine.js` (rules/generators, no DOM), `js/save.js` (save format, migration and merge, no DOM), `js/sync.js` (cloud sync core) and `js/sync-ui.js` (its screens), `js/firebase-backend.js` (the Firebase REST adapter, no SDK), `js/storage.js`, `js/game.js`
(Munchers), `js/balance.js`, `js/machine.js`, `js/puzzles.js` (their logic, no DOM), `js/tdlogic.js` and `js/td.js` (Number Defense logic and screen), `js/shop.js` (Lemonade Stand jobs, no DOM), `js/lemonade.js` (its screens), `js/sortrule.js` + `js/sort.js` (Sort & Rule), `js/cutshare.js` + `js/share.js` (Cut & Share), `js/spiritlogic.js` + `js/spirit.js` + `css/spirit.css` (Spirit Duel), `js/rpg.js` (Quest battle logic and balance numbers, no DOM), `js/quest.js` (Quest screens), `js/elogic.js` and `js/escape.js` (Escape Room logic and screen), `js/art.js` and `js/worldmap.js` (Quest art manifest and world map), `js/sfx.js` (all sound), `js/ui.js` (shared toast/panel), `js/layout.js` and `css/wide.css` (side-by-side layouts on wide screens), `js/keys.js` (keyboard controls and hints), `manifest.webmanifest` + `assets/icons/` (home-screen icon, built by `tools/make_icon.js`), `js/app.js` (portal), `css/style.css`, `css/motion.css` (per-game motion), `css/escape.css`.

**Working on this repo (people or Claude):** start with `CLAUDE.md` (rules and which doc to read for which task), then `docs/work-streams.md` (who owns what).

See `docs/design-plan.md` (plan and decisions), `docs/design-review.md` (critique) and
`docs/sync-design.md` (cross-device saving plan), `docs/game-ideas.md` (backlog of future games, a "not built yet" checklist, and how to plug a new one in).
