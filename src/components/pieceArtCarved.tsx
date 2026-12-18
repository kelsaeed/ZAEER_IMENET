// The carved piece set: free-standing animals with no token under them.
// Each is drawn on a 64-unit grid as a silhouette plus carved detail, in
// five roles so one drawing serves the board and the interface:
//
//   A  the animal's body           S  shaded planes (mane, ear)
//   L  light inlays (tusk, mask)   B  carved lines over A or S
//   D  lines over an L inlay
//
// On the board A is the owner's colour, S a darker cut of it, L a paler
// one and B/D the dark edge; the silhouette also gets an outline and a
// contact shadow so it stands on any square. In the interface A and S
// are the ink, L and B the background showing through, D the ink again.
// `fine` adds hair and vein lines that only read from about 40px up.

import type { ReactNode } from 'react';
import type { PieceType } from '@/game/types';

export interface CarvedPalette { A: string; S: string; L: string; B: string; D: string; fine: boolean }

export interface CarvedGlyph {
  /** The silhouette alone in colour `c`, every shape stroked `x` wider:
   *  used for the outline, the shadow and the selection halo. */
  body: (c: string, x: number) => ReactNode;
  /** The full drawing. */
  paint: (p: CarvedPalette) => ReactNode;
}

const MIRROR = 'translate(64 0) scale(-1 1)';
const round = { strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

// ─── Lion ───────────────────────────────────────────────────────────────────
// Front-facing head in a mane of swept locks: the mane is generated as two
// mirrored halves of flame-shaped tufts, each tuft hooking downward.

function maneHalf(sign: 1 | -1): string {
  const cx = 32, cy = 32, rv = 22, rt = 29.5;
  const at = (a: number, r: number) => {
    const t = (a * sign * Math.PI) / 180;
    return `${(cx + r * Math.sin(t)).toFixed(2)} ${(cy - r * Math.cos(t)).toFixed(2)}`;
  };
  const valleys = [16, 44, 72, 100, 128, 154];
  let d = `M${at(0, rt + 0.5)}Q${at(7, rt - 4)} ${at(valleys[0], rv)}`;
  for (let k = 0; k < valleys.length - 1; k++) {
    const v = valleys[k];
    const tip = v + 19;
    const r = rt - (k >= 3 ? (k - 2) * 1.2 : 0);
    d += `Q${at(v + 5, r + 1)} ${at(tip, r)}`;
    d += `Q${at(tip - 4, rv + 4)} ${at(valleys[k + 1], rv)}`;
  }
  d += `Q${at(170, rt - 1)} ${at(180, rt + 1)}Z`;
  return d;
}
const MANE_R = maneHalf(1);
const MANE_L = maneHalf(-1);
const LION_FACE = 'M32 14C38 14 43 16 44.5 21C46 25 46.5 30 46 34C45.5 40 42 44 39 47C37 50 35 54 32 55C29 54 27 50 25 47C22 44 18.5 40 18 34C17.5 30 18 25 19.5 21C21 16 26 14 32 14Z';

const lion: CarvedGlyph = {
  body: (c, x) => (
    <g fill={c} stroke={c} strokeWidth={x} strokeLinejoin="round">
      <path d={MANE_R} />
      <path d={MANE_L} />
      <path d="M32 30L50 40L32 58L14 40Z" />
    </g>
  ),
  paint: ({ A, S, B, fine }) => (
    <>
      {lion.body(S, 0)}
      {fine && (
        <path
          d="M45 18Q52 22 54 30M47 33Q53 38 52 45M42 47Q46 52 44 57M19 18Q12 22 10 30M17 33Q11 38 12 45M22 47Q18 52 20 57M26 12Q28 7 32 5M38 12Q36 7 32 5"
          stroke={B} strokeWidth={1.3} fill="none" opacity={0.55} {...round}
        />
      )}
      <path d={LION_FACE} fill={A} stroke={B} strokeWidth={1.8} />
      <path d="M22.5 28.6Q26 26.3 29.6 28.9Q26 30.7 22.5 28.6ZM41.5 28.6Q38 26.3 34.4 28.9Q38 30.7 41.5 28.6Z" fill={B} />
      <path d="M20.5 25.4Q25.5 22.6 29.8 25.3M43.5 25.4Q38.5 22.6 34.2 25.3" stroke={B} strokeWidth={1.7} fill="none" {...round} />
      <path d="M29.6 31Q30.6 36 28.6 40M34.4 31Q33.4 36 35.4 40" stroke={B} strokeWidth={1.4} fill="none" {...round} />
      <path d="M26.4 40.6Q32 38.4 37.6 40.6Q36 44.6 32 46.2Q28 44.6 26.4 40.6Z" fill={B} />
      <path d="M32 46V48.6M32 48.6Q29.4 51.2 25.8 49.6M32 48.6Q34.6 51.2 38.2 49.6" stroke={B} strokeWidth={1.6} fill="none" {...round} />
    </>
  ),
};

// ─── Elephant ───────────────────────────────────────────────────────────────
// Side-on head facing left: domed skull, fan ear behind, trunk hanging and
// curling forward at the tip, one tusk.

const ELE_HEAD = 'M28 6C38 5 45.5 11 46 20L46 40C46 47 41 51 35 51C31 51 29 49 27.5 46C26 50 24 54 21 57C18 60 13 60.5 9.5 58C6.5 56 5.5 51.5 7 48C8 46 10.5 46 11.5 48C12.5 50 12 52 13.5 52.5C15.5 53 17 50 17 46C17 41 13.5 36 13 30C12.5 16 18 7 28 6Z';
const ELE_EAR = 'M36 14C43 10 53 11 56 18C59 25 57 36 52 43C49 47 45 47 42 50C40.5 46 38.5 43 37.5 38C36 31 35 21 36 14Z';

const elephant: CarvedGlyph = {
  body: (c, x) => (
    <g fill={c} stroke={c} strokeWidth={x} strokeLinejoin="round">
      <path d={ELE_HEAD} />
      <path d={ELE_EAR} />
    </g>
  ),
  paint: ({ A, S, L, B, D, fine }) => (
    <>
      <path d={ELE_HEAD} fill={A} />
      <path d={ELE_EAR} fill={S} stroke={B} strokeWidth={1.8} strokeLinejoin="round" />
      {fine && (
        <>
          <path d="M42 19C47 18 51 21 52 27M41 36C44 39 47 40 50 38.5" stroke={B} strokeWidth={1.3} fill="none" opacity={0.6} {...round} />
          <path d="M13.6 34.5Q16 33.5 18 34.8M14 40Q16.5 39 18.6 40.4M15.4 45.4Q17.4 44.6 19.2 45.8" stroke={B} strokeWidth={1.3} fill="none" opacity={0.7} {...round} />
        </>
      )}
      <path d="M27 42.5C23 45 18 46.5 12.5 45C16 49.5 22.5 50 28.4 46Z" fill={L} stroke={D} strokeWidth={1.2} strokeLinejoin="round" />
      <path d="M21.2 22.4Q24.6 20.2 28 22.4Q24.6 24.6 21.2 22.4Z" fill={B} />
      <path d="M20.5 18.6Q24.6 16.4 28.6 18.4" stroke={B} strokeWidth={1.4} fill="none" {...round} />
    </>
  ),
};

// ─── Monkey ─────────────────────────────────────────────────────────────────
// Front-facing head with a crest, round ears, a heart-shaped face mask
// and a heavy brow.

const MONKEY_HEAD = 'M32 8.5L34.5 4.5L36.8 8.6C44 9.6 49 15 50 22C51 27 50 33 49 37C48 47 42 57 32 58C22 57 16 47 15 37C14 33 13 27 14 22C15 15 20 9.6 27.2 8.6L29.5 4.5Z';
const MONKEY_MASK = 'M32 27C34 22.5 38 20.5 42 21.5C46.5 22.8 48 27.5 46.5 32C45.5 35 44 37 43.5 39.5C44 46 39.5 52.5 32 52.5C24.5 52.5 20 46 20.5 39.5C20 37 18.5 35 17.5 32C16 27.5 17.5 22.8 22 21.5C26 20.5 30 22.5 32 27Z';

const monkey: CarvedGlyph = {
  body: (c, x) => (
    <g fill={c} stroke={c} strokeWidth={x} strokeLinejoin="round">
      <circle cx={11} cy={31} r={7.5} />
      <circle cx={53} cy={31} r={7.5} />
      <path d={MONKEY_HEAD} />
    </g>
  ),
  paint: ({ A, L, B, D, fine }) => (
    <>
      <circle cx={11} cy={31} r={7.5} fill={A} />
      <circle cx={53} cy={31} r={7.5} fill={A} />
      <circle cx={10} cy={31} r={4} fill={L} />
      <circle cx={54} cy={31} r={4} fill={L} />
      <path d={MONKEY_HEAD} fill={A} stroke={B} strokeWidth={1.6} strokeLinejoin="round" />
      {fine && <path d="M26 11Q29 14 28 18M38 11Q35 14 36 18" stroke={B} strokeWidth={1.3} fill="none" opacity={0.6} {...round} />}
      <path d={MONKEY_MASK} fill={L} />
      <ellipse cx={26.5} cy={31.5} rx={2.6} ry={3} fill={D} />
      <ellipse cx={37.5} cy={31.5} rx={2.6} ry={3} fill={D} />
      <path d="M19 27.5Q25.5 22.8 31 27M45 27.5Q38.5 22.8 33 27" stroke={D} strokeWidth={2.4} fill="none" {...round} />
      <ellipse cx={29.8} cy={41.5} rx={1.3} ry={1.8} fill={D} />
      <ellipse cx={34.2} cy={41.5} rx={1.3} ry={1.8} fill={D} />
      <path d="M25 47.5Q32 51.5 39 47.5" stroke={D} strokeWidth={1.7} fill="none" {...round} />
    </>
  ),
};

// ─── Bat ────────────────────────────────────────────────────────────────────
// Wings spread, scalloped trailing edge, finger bones carved in.

const BAT_WING = 'M34 25C39 19 45 14.5 51 13C55.5 12 59.5 14 62 18.5Q56.5 25 58 33.5Q51.5 32.5 50 41.5Q43.5 37.5 39 45.5Q36.5 41.5 34 41Z';
const BAT_BONES = 'M51 13.5L58 33.5M51 13.5L50 41.5M51 13.5L39 45.5M34 26L51 13.5';

const bat: CarvedGlyph = {
  body: (c, x) => (
    <g fill={c} stroke={c} strokeWidth={x} strokeLinejoin="round">
      <path d={BAT_WING} />
      <path d={BAT_WING} transform={MIRROR} />
      <ellipse cx={32} cy={34} rx={5.5} ry={11} />
      <circle cx={32} cy={23} r={6} />
      <path d="M27 21.5L25.5 11.5L31 18ZM37 21.5L38.5 11.5L33 18Z" />
    </g>
  ),
  paint: ({ A, L, B, fine }) => (
    <>
      {bat.body(A, 0)}
      <g stroke={B} strokeWidth={fine ? 1.2 : 1.5} fill="none" opacity={0.75} {...round}>
        <path d={BAT_BONES} />
        <path d={BAT_BONES} transform={MIRROR} />
      </g>
      <path d="M29.5 31Q32 33 34.5 31" stroke={B} strokeWidth={1.2} fill="none" opacity={0.6} />
      <circle cx={29.6} cy={23.5} r={1.3} fill={L} />
      <circle cx={34.4} cy={23.5} r={1.3} fill={L} />
    </>
  ),
};

// ─── Butterfly ──────────────────────────────────────────────────────────────
// Top view, swallowtail hind wings, pale inlaid spots.

const BF_FORE = 'M33.5 27C38 18 48 9 58 8C62 8 62.5 12 60.5 16C57.5 22 52 28 44 31C40 32.5 36 32 33.5 30Z';
const BF_HIND = 'M33.5 32C39 31 47 32.5 51 37C54 41 52 46 48 48L50 57C47.5 56 45.5 53 44.5 50C41 52 37 50 35 45C34 41 33.5 36 33.5 32Z';
const BF_SPOTS = (
  <>
    <ellipse cx={54.5} cy={12.5} rx={2.6} ry={2.2} />
    <path d="M42 24Q47 18.5 53.5 18Q51 24 44.5 27Z" />
    <circle cx={44.5} cy={41.5} r={3} />
  </>
);
const BF_VEINS = 'M35 28L56 11M35 31L48 30M35 35L49 39M35 40L46 47';

const butterfly: CarvedGlyph = {
  body: (c, x) => (
    <>
      <g fill={c} stroke={c} strokeWidth={x} strokeLinejoin="round">
        <path d={BF_FORE} />
        <path d={BF_HIND} />
        <path d={BF_FORE} transform={MIRROR} />
        <path d={BF_HIND} transform={MIRROR} />
        <ellipse cx={32} cy={27} rx={2.8} ry={5.5} />
        <ellipse cx={32} cy={40} rx={2.2} ry={9.5} />
        <circle cx={32} cy={19.5} r={2.8} />
        <circle cx={23.5} cy={7.5} r={1.5} />
        <circle cx={40.5} cy={7.5} r={1.5} />
      </g>
      <path d="M30.8 17.5Q28 10 23.5 7.5M33.2 17.5Q36 10 40.5 7.5" stroke={c} strokeWidth={1.4 + x} fill="none" {...round} />
    </>
  ),
  paint: ({ A, L, B, fine }) => (
    <>
      {butterfly.body(A, 0)}
      <g fill={L}>
        {BF_SPOTS}
        <g transform={MIRROR}>{BF_SPOTS}</g>
      </g>
      {fine && (
        <g stroke={B} strokeWidth={1} fill="none" opacity={0.5}>
          <path d={BF_VEINS} />
          <path d={BF_VEINS} transform={MIRROR} />
        </g>
      )}
    </>
  ),
};

// ─── Ant ────────────────────────────────────────────────────────────────────
// Top view, head up (turned on the board to lie along the ant's cells):
// head with mandibles, elbowed antennae, thorax, node, banded gaster,
// six jointed legs.

const ANT_LEGS = 'M35.5 23L42 19L45.5 10.5M36 28L44.5 26.5L52 31.5M35 31.5L42.5 38.5L46.5 50';

const ant: CarvedGlyph = {
  body: (c, x) => (
    <>
      <g stroke={c} fill="none" {...round}>
        <g strokeWidth={2.4 + x}>
          <path d={ANT_LEGS} />
          <path d={ANT_LEGS} transform={MIRROR} />
        </g>
        <path d="M29 10L22.5 6L18.5 10.5M35 10L41.5 6L45.5 10.5" strokeWidth={1.8 + x} />
        <path d="M28.5 8.5Q26.5 5 29.2 3.2M35.5 8.5Q37.5 5 34.8 3.2" strokeWidth={2 + x} />
      </g>
      <g fill={c} stroke={c} strokeWidth={x} strokeLinejoin="round">
        <path d="M32 7.5C36.5 7.5 39 10.5 38.5 14C38 17.5 35.5 19.5 32 19.5C28.5 19.5 26 17.5 25.5 14C25 10.5 27.5 7.5 32 7.5Z" />
        <path d="M32 20C35 20 36.5 23 36 27C35.5 31 34 34 32 35C30 34 28.5 31 28 27C27.5 23 29 20 32 20Z" />
        <circle cx={32} cy={37.6} r={2.4} />
        <path d="M32 39.5C38 39.5 41.5 44.5 41 50.5C40.5 56.5 36.5 60.5 32 60.5C27.5 60.5 23.5 56.5 23 50.5C22.5 44.5 26 39.5 32 39.5Z" />
      </g>
    </>
  ),
  paint: ({ A, L, B }) => (
    <>
      {ant.body(A, 0)}
      <path d="M25.5 46.5Q32 49.5 38.5 46.5M24 52.5Q32 56 40 52.5" stroke={B} strokeWidth={1.5} fill="none" opacity={0.7} {...round} />
      <path d="M32 22.5V31" stroke={B} strokeWidth={1.2} opacity={0.5} />
      <circle cx={29} cy={12.5} r={1.3} fill={L} />
      <circle cx={35} cy={12.5} r={1.3} fill={L} />
    </>
  ),
};

export const CARVED: Record<PieceType, CarvedGlyph> = { lion, elephant, monkey, bat, butterfly, ant };

/** An ant's wing cell in the carved set: one more ringed body segment
 *  with a pair of legs, drawn along +x (toward the ant's centre cell). */
export const antSegment: CarvedGlyph = {
  body: (c, x) => (
    <>
      <path d="M28 21L24 12.5L18 9.5M28 43L24 51.5L18 54.5" stroke={c} strokeWidth={2.4 + x} fill="none" {...round} />
      <ellipse cx={30} cy={32} rx={15} ry={12} fill={c} stroke={c} strokeWidth={x} />
    </>
  ),
  paint: ({ A, B }) => (
    <>
      {antSegment.body(A, 0)}
      <path d="M23.5 21.5Q21 32 23.5 42.5M30 20Q27.5 32 30 44M36.5 21.5Q34 32 36.5 42.5" stroke={B} strokeWidth={1.6} fill="none" opacity={0.7} {...round} />
    </>
  ),
};
