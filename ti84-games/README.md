# Rink Rivals games for the TI-84 Evo

TI-BASIC ports of games from the Rink Rivals site, made to run on a TI-84 Evo
(and other color TI-84 models).

## Games so far

| File | Game | Controls |
|---|---|---|
| `build/SKYHOP.8xp` | **Sky Hopper** (2D) | ← → steer · you bounce on your own · ENTER start/again · CLEAR quit |
| `build/PENGUIN.8xp` | **Penguin Slide 3D** | 1 Endless / 2 Fish Frenzy · ← → steer · CLEAR quit |
| `build/TOWER3D.8xp` | **Tower Stack 3D** | 1 Classic / 2 Speed · 2ND or ENTER drop · ALPHA slow-mo (once) · CLEAR quit |

### Sky Hopper on the calculator
Same rules and numbers as the website version, scaled to the calculator screen:
- **Clouds:** dark blue = safe, light blue = moves, brown = crumbles, gray = vanishes.
- **Items:** red **+** spring (big bounce), orange box coin (+25), black **+** jetpack,
  pink box balloon, light-blue **+** bubble shield.
- **Enemies:** birds (land on them from above to stomp, +150) and gray storm clouds.
- **Heroes** unlock at 2,000 / 5,000 / 9,000 / 15,000 / 25,000 best score:
  Bounce, Sprout, Splash, Ember, Royal, Gold (each a different color).
- The screen jumps up as you climb, and falling off the bottom ends the run.

Best scores are saved in the list `HISC` (slot 3 = Sky Hopper, 4 = Tower Stack Classic, 5 = Tower Stack Speed, 6 = Penguin Endless, 7 = Penguin Fish Frenzy).
Penguin Slide switches the calculator to Radian mode.

## Putting it on the calculator
1. Install **TI Connect Evo** from education.ti.com and plug in the calculator.
2. Drag the `.8xp` file onto the calculator.
3. On the calculator: `prgm` → pick the game → ENTER.

If the program won't transfer, open `src/SKYHOP.txt` and type it in with the
program editor (`prgm` → NEW), or paste it into TI's program editor in TI Connect.

## For developers
- `src/*.txt` is the readable source; `python3 tools/build.py` makes the `.8xp` files
  (needs `pip install tivars`).
- `python3 tools/test_game.py SKYHOP` plays the game in a small TI-BASIC simulator
  with an auto-player, to catch crashes and drawing glitches before using a real calculator.
