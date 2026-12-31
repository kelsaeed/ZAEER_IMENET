# Sound effects

The files here are rendered by `python scripts/compose-sfx.py` (numpy,
scipy and ffmpeg), from the same instruments as the background music. To
swap one, drop in a file with the same name. The audio engine
(`src/lib/audio.ts`) loads each one lazily; a missing file falls back to a
cue synthesised in the browser.

| File | When it plays |
|---|---|
| `select.mp3` | Player selects a piece (cell tap that highlights a piece). |
| `move.mp3`   | Piece moves to a new square without combat. |
| `capture.mp3`| A piece is killed or damaged (kill cycle / paralyzed-under-bat / elephant chip). |
| `shield.mp3` | Butterfly shields an ally, or bat paralyzes an enemy. |
| `win.mp3`    | The viewing player wins (lion on throne or all enemy lions dead). |
| `lose.mp3`   | The viewing player loses. |

Keep them short (<1.5s) and lightweight (≤30 KB each) so a flurry of
moves doesn't stutter on slow connections. Format: 44.1 kHz, mono is fine.
