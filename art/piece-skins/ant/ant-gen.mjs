// Ant art for the image skins, one drawing per skin. Every ant has the
// same plan, one segment per square, so it plays the same in all styles:
//
//   left square    head, mandibles, antennae
//   middle square  thorax with all six legs: the part that acts
//   right square   abdomen
//
// with the waists on the square edges (x 256 and 512 of 768). Each style
// follows its sheet:
//
//   relief    heavy rounded forms, deep carved grooves
//   heraldic  ornate: engraved borders, lozenge and roundels, scales, scrolls
//   statue    faceted planes, like chiselled stone
//   emblem    clean outlined shapes, few lines
//
// Layouts: long (three squares, 768x256) / compact (one square, for icons).
// Usage: node ant-gen.mjs <out dir>, then render each SVG at 2x to PNG.

import { writeFileSync } from 'fs';

const OUT = process.argv[2] ?? '.';
const BONE = '#ece3cf';
const GROOVE = '#6f675a';
const LINE = '#3b352e';
const Y = 128; // body axis

/** Mirror every "x y" pair of a path across the body axis. */
const flipY = d => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${x} ${2 * Y - Number(y)}`);
const poly = a => `M${a.map(p => p.join(' ')).join(' L')}Z`;

function kit({ lit, filter }) {
  const outline = lit ? '' : ` stroke="${LINE}" stroke-width="6" stroke-linejoin="round"`;
  return {
    solid: d => `<path d="${d}" fill="${BONE}"${outline}/>`,
    groove: (d, w = 5, o = 1) => `<path d="${d}" fill="none" stroke="${lit ? GROOVE : LINE}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`,
    dark: d => `<path d="${d}" fill="${lit ? GROOVE : LINE}"/>`,
    limb: (d, w, join = 'round') => (lit ? '' : `<path d="${d}" fill="none" stroke="${LINE}" stroke-width="${w + 9}" stroke-linecap="round" stroke-linejoin="${join}"/>`)
      + `<path d="${d}" fill="none" stroke="${BONE}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="${join}"/>`,
    fx: s => (lit ? `<g filter="url(#${filter})">${s}</g>` : s),
    pair: (f, d) => f(d) + f(flipY(d)),
  };
}

// ─── Relief: heavy, rounded, deeply carved ─────────────────────────────────

function relief() {
  const k = kit({ lit: true, filter: 'deep' });
  const HEAD = 'M232 128C232 92 198 70 158 70C116 70 86 96 84 128C86 160 116 186 158 186C198 186 232 164 232 128Z';
  const MANDIBLE = 'M100 100C78 74 42 70 18 92C22 101 30 106 40 104C56 92 72 96 86 116Z';
  const THORAX = 'M270 128C270 84 324 66 384 66C444 66 498 84 498 128C498 172 444 190 384 190C324 190 270 172 270 128Z';
  const ABDOMEN = 'M524 128C524 88 572 66 636 66C708 66 754 98 754 128C754 158 708 190 636 190C572 190 524 168 524 128Z';
  const LEGS = ['M320 78C300 46 272 30 244 20', 'M384 68C386 42 376 22 354 8', 'M448 78C468 46 496 30 524 20'];
  return {
    legs: k.fx(LEGS.map(d => k.pair(x => k.limb(x, 15), d)).join('')),
    antennae: k.fx(k.pair(x => k.limb(x, 9), 'M118 82C100 50 70 34 40 32')
      + `<circle cx="40" cy="32" r="10" fill="${BONE}"/><circle cx="40" cy="${2 * Y - 32}" r="10" fill="${BONE}"/>`),
    mandibles: k.fx(k.pair(k.solid, MANDIBLE)),
    head: k.fx(k.solid(HEAD) + k.pair(k.dark, 'M138 92C146 82 162 80 172 88C164 98 148 100 138 92Z')
      + k.groove('M112 128C150 120 190 120 222 128', 6) + k.pair(x => k.groove(x, 5), 'M120 102C140 94 168 94 196 104')),
    waists: k.fx(`<circle cx="256" cy="${Y}" r="15" fill="${BONE}"/><circle cx="512" cy="${Y}" r="15" fill="${BONE}"/>`),
    thorax: k.fx(k.solid(THORAX) + k.groove('M340 72Q324 128 340 184', 7) + k.groove('M428 72Q444 128 428 184', 7)
      + k.groove('M352 128H416', 6)),
    abdomen: k.fx(k.solid(ABDOMEN) + k.groove('M582 72Q566 128 582 184', 7) + k.groove('M642 66Q624 128 642 190', 7)
      + k.groove('M702 78Q686 128 702 178', 7)),
  };
}

// ─── Heraldic: ornate and engraved ─────────────────────────────────────────

function heraldic() {
  const k = kit({ lit: true, filter: 'engraved' });
  const HEAD = 'M232 128C232 96 206 74 170 72L130 76C104 82 88 104 84 128C88 152 104 174 130 180L170 184C206 182 232 160 232 128Z';
  const HEAD_IN = 'M220 128C220 102 200 86 170 84L134 88C114 92 100 108 98 128C100 148 114 164 134 168L170 172C200 170 220 154 220 128Z';
  const MANDIBLE = 'M98 100C74 80 46 76 26 90C18 96 22 108 32 104C46 94 66 96 84 114Z';
  const THORAX = 'M272 128C290 96 318 78 352 76L416 76C450 78 478 96 496 128C478 160 450 178 416 180L352 180C318 178 290 160 272 128Z';
  const THORAX_IN = 'M288 128C304 102 326 90 354 88L414 88C442 90 464 102 480 128C464 154 442 166 414 168L354 168C326 166 304 154 288 128Z';
  const ABDOMEN = 'M522 128C522 92 566 72 626 72C690 72 736 104 756 128C736 152 690 184 626 184C566 184 522 164 522 128Z';
  const ABDOMEN_IN = 'M536 128C536 100 572 84 626 84C682 84 720 108 736 128C720 148 682 172 626 172C572 172 536 156 536 128Z';
  // Scroll-ended legs and antennae.
  const LEGS = ['M324 82C306 52 280 40 252 36C242 34 238 44 246 48', 'M384 76C386 48 376 26 356 14C348 10 340 18 346 24',
    'M444 82C462 52 488 40 516 36C526 34 530 44 522 48'];
  let scales = '';
  for (const [y, x0] of [[100, 566], [128, 552], [156, 566]]) {
    for (let x = x0; x < 712; x += 30) scales += `M${x} ${y - 10}A14 14 0 0 0 ${x} ${y + 10}`;
  }
  return {
    legs: k.fx(LEGS.map(d => k.pair(x => k.limb(x, 9), d)).join('')),
    antennae: k.fx(k.pair(x => k.limb(x, 7), 'M116 84C96 52 66 36 42 38C30 40 28 54 40 54')),
    mandibles: k.fx(k.pair(k.solid, MANDIBLE)),
    head: k.fx(k.solid(HEAD) + k.groove(HEAD_IN, 3)
      + k.pair(k.dark, 'M140 94C150 86 166 86 174 94C164 102 150 102 140 94Z')
      + k.groove('M150 128L170 116L190 128L170 140Z', 3)),
    waists: k.fx(`<ellipse cx="256" cy="${Y}" rx="15" ry="12" fill="${BONE}"/><ellipse cx="512" cy="${Y}" rx="15" ry="12" fill="${BONE}"/>`),
    thorax: k.fx(k.solid(THORAX) + k.groove(THORAX_IN, 3) + k.groove('M384 98L412 128L384 158L356 128Z', 3.5)
      + k.groove('M384 112L396 128L384 144L372 128Z', 2.5)
      + `<circle cx="332" cy="${Y}" r="7" fill="none" stroke="${GROOVE}" stroke-width="3"/><circle cx="436" cy="${Y}" r="7" fill="none" stroke="${GROOVE}" stroke-width="3"/>`),
    abdomen: k.fx(k.solid(ABDOMEN) + k.groove(ABDOMEN_IN, 3) + k.groove(scales, 3)),
  };
}

// ─── Statue: faceted planes ────────────────────────────────────────────────

function statue() {
  const k = kit({ lit: true, filter: 'facet' });
  const SHADE = 'rgba(40,34,26,0.26)';
  const facet = p => `<path d="${poly(p.filter(([, y]) => y >= Y))}" fill="${SHADE}"/>`;
  const ridge = (x0, x1) => k.groove(`M${x0} ${Y} L${x1} ${Y}`, 3, 0.55);
  const HEAD = [[234, Y], [212, 80], [154, 62], [100, 80], [80, Y], [100, 176], [154, 194], [212, 176]];
  const WAIST = x => [[x - 14, Y], [x, Y - 16], [x + 14, Y], [x, Y + 16]];
  const THORAX = [[274, Y], [300, 74], [468, 74], [494, Y], [468, 182], [300, 182]];
  const CORE = [[338, Y], [356, 98], [412, 98], [430, Y], [412, 158], [356, 158]];
  const ABDOMEN = [[520, Y], [544, 82], [640, 68], [726, 98], [752, Y], [726, 158], [640, 188], [544, 174]];
  const LEGS = ['M324 78 L294 36 L254 18', 'M384 76 L384 30 L356 6', 'M444 78 L476 36 L516 18'];
  return {
    legs: k.fx(LEGS.map(d => k.pair(x => k.limb(x, 13, 'miter'), d)).join('')),
    antennae: k.fx(k.pair(x => k.limb(x, 8, 'miter'), 'M118 72 L94 34 L48 22')),
    mandibles: k.fx(k.pair(k.solid, 'M110 86 C86 66 50 60 20 84 L30 104 C50 86 72 86 92 106 Z')),
    head: k.fx(k.solid(poly(HEAD)) + facet(HEAD) + ridge(100, 220) + k.pair(k.dark, 'M144 84 L184 82 L170 100 Z')),
    waists: k.fx(k.solid(poly(WAIST(256))) + k.solid(poly(WAIST(512)))),
    thorax: k.fx(k.solid(poly(THORAX)) + facet(THORAX) + k.solid(poly(CORE)) + facet(CORE) + k.groove(poly(CORE), 4)),
    abdomen: k.fx(k.solid(poly(ABDOMEN)) + facet(ABDOMEN) + ridge(548, 744)
      + ['M604 80 L580 128 L604 176', 'M652 74 L628 128 L652 182', 'M700 90 L680 128 L700 166'].map(d => k.groove(d, 6)).join('')),
  };
}

// ─── Emblem: clean outlined shapes ─────────────────────────────────────────

function emblem() {
  const k = kit({ lit: false });
  const LEGS = ['M326 100 L300 56 L262 40', 'M384 96 L384 50 L360 24', 'M442 100 L468 56 L506 40'];
  return {
    legs: LEGS.map(d => k.pair(x => k.limb(x, 9), d)).join(''),
    antennae: k.pair(x => k.limb(x, 7), 'M122 92C108 62 84 46 56 44'),
    mandibles: k.pair(k.solid, 'M108 108C90 90 64 88 44 102C60 102 76 108 92 124Z'),
    head: k.solid('M232 128C232 98 206 80 172 80C134 80 104 100 102 128C104 156 134 176 172 176C206 176 232 158 232 128Z')
      + k.pair(k.dark, 'M150 106m-8 0a8 8 0 1 0 16 0a8 8 0 1 0 -16 0'),
    waists: `<circle cx="256" cy="${Y}" r="11" fill="${BONE}" stroke="${LINE}" stroke-width="6"/><circle cx="512" cy="${Y}" r="11" fill="${BONE}" stroke="${LINE}" stroke-width="6"/>`,
    thorax: k.solid('M282 128C282 96 330 84 384 84C438 84 486 96 486 128C486 160 438 172 384 172C330 172 282 160 282 128Z')
      + k.groove('M350 128H418', 5),
    abdomen: k.solid('M528 128C528 96 570 80 628 80C688 80 730 104 746 128C730 152 688 176 628 176C570 176 528 160 528 128Z')
      + k.groove('M596 86Q584 128 596 170', 5) + k.groove('M660 84Q648 128 660 172', 5),
  };
}

const FILTERS = `
<filter id="deep" x="-8%" y="-8%" width="116%" height="116%">
  <feGaussianBlur in="SourceAlpha" stdDeviation="7" result="h"/>
  <feDiffuseLighting in="h" surfaceScale="12" diffuseConstant="1.12" lighting-color="#fff" result="light"><feDistantLight azimuth="235" elevation="46"/></feDiffuseLighting>
  <feComposite in="light" in2="SourceAlpha" operator="in" result="lit"/>
  <feBlend in="SourceGraphic" in2="lit" mode="multiply"/>
</filter>
<filter id="engraved" x="-8%" y="-8%" width="116%" height="116%">
  <feGaussianBlur in="SourceAlpha" stdDeviation="3" result="h"/>
  <feDiffuseLighting in="h" surfaceScale="5" diffuseConstant="1.05" lighting-color="#fff" result="light"><feDistantLight azimuth="235" elevation="55"/></feDiffuseLighting>
  <feComposite in="light" in2="SourceAlpha" operator="in" result="lit"/>
  <feBlend in="SourceGraphic" in2="lit" mode="multiply"/>
</filter>
<filter id="facet" x="-8%" y="-8%" width="116%" height="116%">
  <feGaussianBlur in="SourceAlpha" stdDeviation="4" result="h"/>
  <feDiffuseLighting in="h" surfaceScale="8" diffuseConstant="1.1" lighting-color="#fff" result="light"><feDistantLight azimuth="235" elevation="48"/></feDiffuseLighting>
  <feComposite in="light" in2="SourceAlpha" operator="in" result="lit"/>
  <feBlend in="SourceGraphic" in2="lit" mode="multiply"/>
</filter>`;

function svg(p, layout) {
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}"><defs>${FILTERS}</defs>`
    + `<rect x="-200" y="-200" width="1200" height="900" fill="#212121"/>${body}</svg>`;
}

const STYLES = { relief, heraldic, statue, emblem };
for (const [name, draw] of Object.entries(STYLES)) {
  const p = draw();
  for (const layout of ['long', 'compact']) writeFileSync(`${OUT}/ant-${name}-${layout}.svg`, svg(p, layout));
}
