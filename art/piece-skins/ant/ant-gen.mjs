// Ant art for the image skins. Layouts: long (three squares, waists on the
// square edges) / compact (one square, for icons). Finishes: lit (carved
// relief) / flat (outlined, emblem). The head sits on the middle square,
// facing forward with open mandibles: the square the ant acts from.
import { writeFileSync } from 'fs';
const OUT = process.argv[2];
const BONE = '#ece3cf', GROOVE = '#70685b', LINE = '#3b352e';
const mir = s => `<g transform="translate(768 0) scale(-1 1)">${s}</g>`;
const both = s => s + mir(s);
const Y = 176; // body axis

const HEAD = 'M384 58C412 58 438 64 452 82C466 102 464 134 450 154C440 168 424 178 408 182C398 184 392 178 384 178C376 178 370 184 360 182C344 178 328 168 318 154C304 134 302 102 316 82C330 64 356 58 384 58Z';
const MANDIBLE = 'M374 76C354 76 336 64 330 44C326 30 330 16 340 6C342 20 348 30 358 36L353 42L363 46L358 52L369 55C376 60 380 66 380 76Z';
const plate = (cx, rx, ry) => `M${cx} ${Y - ry}C${cx + rx * 0.6} ${Y - ry} ${cx + rx} ${Y - ry * 0.55} ${cx + rx} ${Y}C${cx + rx} ${Y + ry * 0.55} ${cx + rx * 0.6} ${Y + ry} ${cx} ${Y + ry}C${cx - rx * 0.6} ${Y + ry} ${cx - rx} ${Y + ry * 0.55} ${cx - rx} ${Y}C${cx - rx} ${Y - ry * 0.55} ${cx - rx * 0.6} ${Y - ry} ${cx} ${Y - ry}Z`;
// The abdomen tip, pointing away from the middle; k = 1 left, -1 right.
const tip = k => { const x = v => 384 - k * (384 - v); return `M${x(118)} ${Y - 44}C${x(88)} ${Y - 44} ${x(40)} ${Y - 26} ${x(22)} ${Y}C${x(40)} ${Y + 26} ${x(88)} ${Y + 44} ${x(118)} ${Y + 44}Z`; };

function art(finish) {
  const lit = finish === 'lit';
  const solid = d => `<path d="${d}" fill="${BONE}"${lit ? '' : ` stroke="${LINE}" stroke-width="5" stroke-linejoin="round"`}/>`;
  const groove = (d, w = 4) => `<path d="${d}" fill="none" stroke="${lit ? GROOVE : LINE}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const fx = s => lit ? `<g filter="url(#relief)">${s}</g>` : s;
  // A leg: femur, tibia, tarsus, each thinner, with a knob at each joint.
  const leg = pts => {
    const ws = [13, 10, 6.5];
    let s = '';
    for (let i = 0; i < pts.length - 1; i++) {
      const d = `M${pts[i].join(' ')}L${pts[i + 1].join(' ')}`;
      if (!lit) s += `<path d="${d}" stroke="${LINE}" stroke-width="${ws[i] + 8}" stroke-linecap="round" fill="none"/>`;
      s += `<path d="${d}" stroke="${BONE}" stroke-width="${ws[i]}" stroke-linecap="round" fill="none"/>`;
    }
    return s;
  };
  const legs = leg([[336, 160], [296, 124], [252, 104], [230, 80]])
    + leg([[328, 194], [292, 230], [250, 242], [224, 236]])
    + leg([[352, 204], [340, 238], [312, 252]]);
  const antenna = (lit ? '' : `<path d="M364 72L322 62L294 32" stroke="${LINE}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`)
    + `<path d="M364 72L322 62" stroke="${BONE}" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M322 62L294 32" stroke="${BONE}" stroke-width="6.5" stroke-linecap="round" fill="none"/>`
    + `<ellipse cx="292" cy="29" rx="6" ry="9" transform="rotate(-40 292 29)" fill="${BONE}"${lit ? '' : ` stroke="${LINE}" stroke-width="4"`}/>`;
  // Gaster: overlapping plates, the front ones over the back ones.
  // Mirrored by coordinates, not a transform: the lighting filter must
  // see the right abdomen in its real place.
  const gaster = k => { const x = v => 384 - k * (384 - v); return fx(solid(tip(k))) + fx(solid(plate(x(126), 46, 54))) + fx(solid(plate(x(172), 40, 50))) + fx(solid(plate(x(214), 30, 40))); };
  return {
    legs: fx(both(legs)),
    antennae: fx(both(antenna)),
    gasterL: gaster(1),
    gasterR: gaster(-1),
    nodes: fx(both(solid(plate(254, 12, 16)))),
    thorax: fx(both(solid(plate(306, 44, 22)))) + fx(solid(plate(384, 50, 34))),
    mandibles: fx(both(solid(MANDIBLE))),
    head: fx(solid(HEAD) + both(groove('M364 76Q352 104 360 132', 3.5))
      + both(`<ellipse cx="318" cy="118" rx="7" ry="13" transform="rotate(10 318 118)" fill="${lit ? GROOVE : LINE}"/>`)),
  };
}

const FILTER = `<filter id="relief" x="-8%" y="-8%" width="116%" height="116%">
  <feGaussianBlur in="SourceAlpha" stdDeviation="5" result="h"/>
  <feDiffuseLighting in="h" surfaceScale="9" diffuseConstant="1.12" lighting-color="#fff" result="light"><feDistantLight azimuth="235" elevation="45"/></feDiffuseLighting>
  <feComposite in="light" in2="SourceAlpha" operator="in" result="lit"/>
  <feBlend in="SourceGraphic" in2="lit" mode="multiply"/>
</filter>`;

function svg(layout, finish) {
  const p = art(finish);
  const long = layout === 'long';
  // Compact: the abdomens tuck in under the legs beside the thorax.
  const tuck = (s, dx) => long ? s : `<g transform="translate(${dx} 0)">${s}</g>`;
  const body = [tuck(p.gasterL, 120), tuck(p.gasterR, -120), long ? p.nodes : '', p.legs, p.thorax, p.antennae, p.mandibles, p.head].join('\n');
  const vb = long ? '0 0 768 256' : '134 -94 500 500';
  const [w, h] = long ? [768, 256] : [500, 500];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}"><defs>${FILTER}</defs><rect x="-200" y="-200" width="1200" height="900" fill="#212121"/>${body}</svg>`;
}
for (const layout of ['long', 'compact']) for (const finish of ['lit', 'flat']) writeFileSync(`${OUT}/ant-${finish}-${layout}.svg`, svg(layout, finish));
