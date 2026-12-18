// Ant art for the image skins: one bold faceted segment per square.
//
//   left square    head: angular, hooked mandibles, antennae
//   middle square  thorax: the largest segment, a raised hexagonal core and
//                  all six legs as angular chevrons, the part that acts
//   right square   abdomen: pointed, carved chevron bands
//
// Narrow waists sit on the square edges. Layouts: long (three squares,
// 768x256) / compact (one square, for icons). Finishes: lit (carved
// relief: relief, heraldic, statue) / flat (outlined: emblem).
//
// Usage: node ant-gen.mjs <out dir>, then render each SVG at 2x to PNG.

import { writeFileSync } from 'fs';

const OUT = process.argv[2] ?? '.';
const BONE = '#ece3cf';
const SHADE = 'rgba(40,34,26,0.26)';  // the lower facet of every segment
const GROOVE = '#6f675a';
const LINE = '#3b352e';
const Y = 128;                          // body axis
const flipY = d => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${x} ${2 * Y - Number(y)}`);
const pts = a => a.map(p => p.join(' ')).join(' L');

// Segments (upper halves mirror to lower halves across the axis).
const HEAD = [[234, Y], [212, 80], [154, 62], [100, 80], [80, Y], [100, 176], [154, 194], [212, 176]];
const MANDIBLE = 'M110 86 C86 66 50 60 20 84 L30 104 C50 86 72 86 92 106 Z';
const ANTENNA = 'M118 72 L94 34 L48 22';
const EYE = 'M144 84 L184 82 L170 100 Z';
const WAIST = x => [[x - 14, Y], [x, Y - 16], [x + 14, Y], [x, Y + 16]];
const THORAX = [[274, Y], [300, 74], [468, 74], [494, Y], [468, 182], [300, 182]];
const CORE = [[338, Y], [356, 98], [412, 98], [430, Y], [412, 158], [356, 158]];
const LEGS = ['M324 78 L294 36 L254 18', 'M384 76 L384 30 L356 6', 'M444 78 L476 36 L516 18'];
const ABDOMEN = [[520, Y], [544, 82], [640, 68], [726, 98], [752, Y], [726, 158], [640, 188], [544, 174]];
const CHEVRONS = ['M604 80 L580 128 L604 176', 'M652 74 L628 128 L652 182', 'M700 90 L680 128 L700 166'];

function art(finish) {
  const lit = finish === 'lit';
  const outline = lit ? '' : ` stroke="${LINE}" stroke-width="6" stroke-linejoin="round"`;
  const solid = p => `<path d="M${pts(p)}Z" fill="${BONE}"${outline}/>`;
  const path = d => `<path d="${d}" fill="${BONE}"${outline}/>`;
  // Lower facet: the half below the axis is a plane turned from the light.
  const facet = p => lit ? `<path d="M${pts(p.filter(([, y]) => y >= Y))}Z" fill="${SHADE}"/>` : '';
  const ridge = (x0, x1) => `<path d="M${x0} ${Y} L${x1} ${Y}" stroke="${lit ? GROOVE : LINE}" stroke-width="3" opacity="${lit ? 0.55 : 0.8}"/>`;
  const groove = (d, w = 6) => `<path d="${d}" fill="none" stroke="${lit ? GROOVE : LINE}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="miter"/>`;
  const limb = (d, w) => (lit ? '' : `<path d="${d}" fill="none" stroke="${LINE}" stroke-width="${w + 9}" stroke-linejoin="miter" stroke-linecap="round"/>`)
    + `<path d="${d}" fill="none" stroke="${BONE}" stroke-width="${w}" stroke-linejoin="miter" stroke-linecap="round"/>`;
  const fx = s => lit ? `<g filter="url(#relief)">${s}</g>` : s;
  return {
    legs: fx(LEGS.map(d => limb(d, 13) + limb(flipY(d), 13)).join('')),
    antennae: fx(limb(ANTENNA, 8) + limb(flipY(ANTENNA), 8)),
    mandibles: fx(path(MANDIBLE) + path(flipY(MANDIBLE))),
    head: fx(solid(HEAD) + facet(HEAD) + ridge(100, 220)
      + `<path d="${EYE}" fill="${lit ? GROOVE : LINE}"/><path d="${flipY(EYE)}" fill="${lit ? GROOVE : LINE}"/>`),
    waists: fx(solid(WAIST(256)) + solid(WAIST(512))),
    thorax: fx(solid(THORAX) + facet(THORAX) + solid(CORE) + facet(CORE)
      + groove(`M${pts(CORE)}Z`, lit ? 4 : 5)),
    abdomen: fx(solid(ABDOMEN) + facet(ABDOMEN) + ridge(548, 744) + CHEVRONS.map(d => groove(d)).join('')),
  };
}

const FILTER = `<filter id="relief" x="-8%" y="-8%" width="116%" height="116%">
  <feGaussianBlur in="SourceAlpha" stdDeviation="4" result="h"/>
  <feDiffuseLighting in="h" surfaceScale="8" diffuseConstant="1.1" lighting-color="#fff" result="light"><feDistantLight azimuth="235" elevation="48"/></feDiffuseLighting>
  <feComposite in="light" in2="SourceAlpha" operator="in" result="lit"/>
  <feBlend in="SourceGraphic" in2="lit" mode="multiply"/>
</filter>`;

function svg(layout, finish) {
  const p = art(finish);
  const long = layout === 'long';
  // Compact: head and abdomen tuck in against the thorax.
  const tuck = (s, dx) => (long ? s : `<g transform="translate(${dx} 0)">${s}</g>`);
  const body = [
    p.legs, long ? p.waists : '',
    tuck(p.antennae + p.mandibles + p.head, 120),
    tuck(p.abdomen, -120),
    p.thorax,
  ].join('\n');
  const vb = long ? '0 0 768 256' : '124 -122 520 520';
  const [w, h] = long ? [768, 256] : [520, 520];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}"><defs>${FILTER}</defs>`
    + `<rect x="-200" y="-200" width="1200" height="900" fill="#212121"/>${body}</svg>`;
}

for (const layout of ['long', 'compact']) {
  for (const finish of ['lit', 'flat']) writeFileSync(`${OUT}/ant-${finish}-${layout}.svg`, svg(layout, finish));
}
