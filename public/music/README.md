# Background music

`bg.mp3` is composed and rendered in code by `scripts/compose-music.py`:
a 32-bar loop in D Hijaz at 84 bpm (oud, ney, frame drum, drone). Run the
script again after changing the score; it writes this file.

The audio engine (`src/lib/audio.ts`) plays it on a gapless Web Audio
loop when the player turns Music on. If the loop length in the script
changes, update `MUSIC_LOOP_SECONDS` in audio.ts to match.
