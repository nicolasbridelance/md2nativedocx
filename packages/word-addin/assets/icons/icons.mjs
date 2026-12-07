/**
 * Icons of the Word add-in (UX_SPEC §2.12, decisions D6 and D9).
 *
 * Three styles. C, the Markdown mark with the action as a modifier, is the ribbon's: it is drawn for
 * every size Microsoft asks of a ribbon icon (`RIBBON_SIZES`), each size placed on its own pixel grid
 * with the outline weight and padding of Microsoft's add-in icon guidance. A (Word's metaphor with the
 * project's diamond) and B (the diamond, the action as a modifier) are offered in the pane only, as a
 * setting: Word gives an add-in no way to change its ribbon icons at run time. They keep the two
 * hand-placed masters of the review sheet, 16 and 32 px, which the pane shows at 1x and 2x.
 *
 * Drawn for this project (CC0): no Fluent icon file is copied or traced. The subjects are the
 * everyday metaphors Word uses for the same actions (clipboard, scissors, folder, document, floppy disk, gear); the Markdown
 * mark is in the public domain.
 */

/**
 * Colours, never a vendor hue. Neutral greys for the outlines; the project's violet for the badge of
 * styles A and B. In style C (the ribbon's) colour helps reading (maintainer, 2026-12-06): the Markdown
 * mark in blue, the pane's accent (UX_SPEC §2.11), and each action in the colour Word traditionally gives
 * it: a tan clipboard, a yellow folder, a blue floppy disk, blue sheets and scissors, a grey gear. One
 * colour for the mark and one for the action: Microsoft's guidance allows two besides outline and fill.
 */
export const C = {
  line: '#3d3d3d',
  fill: '#ffffff',
  detail: '#8c8c8c',
  blue: '#2f5d9e',
  blueLight: '#d5e3f6',
  blueMid: '#5b86c9',
  tan: '#d6ae78',
  yellow: '#f2c75c',
  gearGrey: '#dadada',
  violetDark: '#2c2149',
  violet: '#7558ef',
  violetLight: '#b9a8ff',
  paper: '#f4f2ff',
};

const r2 = (n) => Math.round(n * 1000) / 1000;

/** A diamond as a closed path, centre (cx, cy), half-diagonal r. */
const diamond = (cx, cy, r) => `M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z`;

/** A gear outline: `teeth` flat-topped teeth between radii rIn and rOut, centre (cx, cy). */
function gear(cx, cy, rOut, rIn, teeth) {
  const pts = [];
  const step = (2 * Math.PI) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    // Tooth top spans 36 % of the step, its flanks 14 % each, the valley the rest.
    for (const [da, r] of [[-0.32, rIn], [-0.18, rOut], [0.18, rOut], [0.32, rIn]]) {
      const t = a + da * step;
      pts.push(`${r2(cx + r * Math.cos(t))} ${r2(cy + r * Math.sin(t))}`);
    }
  }
  return `M${pts.join('L')}Z`;
}

const stroke = (d, extra = '') =>
  `<path d="${d}" fill="${C.fill}" stroke="${C.line}" stroke-linejoin="round" ${extra}/>`;
const lines = (ys, x1, x2, colour = C.detail) =>
  ys.map((y) => `<path d="M${x1} ${y}H${x2}" stroke="${colour}"/>`).join('');

/**
 * The project's mark as a badge, bottom right, with a transparent cut around it as thick as the
 * stroke. At 16 px the split no longer reads, so the badge is one flat diamond.
 */
const BADGE = {
  16: { cx: 12, cy: 12, r: 4, cut: 5.5 },
  32: { cx: 24, cy: 24, r: 6, cut: 8 },
};
function badgeArt(size) {
  const { cx, cy, r } = BADGE[size];
  if (size === 16) return `<path d="${diamond(cx, cy, r)}" fill="${C.violet}"/>`;
  return `<path d="M${cx} ${cy - r}L${cx - r} ${cy}L${cx} ${cy + r}Z" fill="${C.violetDark}"/>` +
    `<path d="M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}Z" fill="${C.violet}"/>`;
}

/** The modifier box of direction B: bottom right, 8 px at 16, 14 px at 32, with a cut. */
const MOD = { 16: { x: 8, y: 8, s: 8 }, 32: { x: 17, y: 17, s: 15 } };

/** Wrap a subject and an optional cut-out modifier into one SVG of `size` px. */
let cutCount = 0;
function compose(size, subject, modifier, cutPath) {
  const id = `cut${++cutCount}`;
  const mask = cutPath
    ? `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${size}" height="${size}">` +
      `<rect width="${size}" height="${size}" fill="#fff"/><path d="${cutPath}" fill="#000"/></mask>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<defs>${mask}</defs><g ${cutPath ? `mask="url(#${id})"` : ''} fill="none" stroke-width="1">${subject}</g>` +
    `${modifier ?? ''}</svg>`;
}

/**
 * Scissors, Word's Cut: two rings behind the pivot, two blades crossing at it. `px, py` is the pivot,
 * `dx, dy` the unit direction the blades point to, `a` the rings' distance behind the pivot, `b` the
 * blades' length past it, `s` the rings' offset from the axis, `r` their radius, `w` the outline weight.
 * Each blade runs from its ring through the pivot to the far side, so the two cross there. The blades
 * get a white edge first, as the insert arrow does, so they still read on a dark ribbon.
 */
function scissors(px, py, dx, dy, a, b, s, r, w, ring = C.fill) {
  const nx = -dy, ny = dx; // normal to the axis
  const t = (s * b) / a; // tip offset that keeps each blade straight through the pivot
  const pt = (along, across) => [r2(px + along * dx + across * nx), r2(py + along * dy + across * ny)];
  const blades = [1, -1].map((side) => {
    const [cx, cy] = pt(-a, side * s);
    const [tx, ty] = pt(b, -side * t);
    // From the ring's edge toward the pivot, not from its centre: the ring stays empty.
    const len = Math.hypot(tx - cx, ty - cy);
    return `M${r2(cx + ((tx - cx) * r) / len)} ${r2(cy + ((ty - cy) * r) / len)}L${tx} ${ty}`;
  }).join('');
  const rings = [1, -1].map((side) => {
    const [cx, cy] = pt(-a, side * s);
    return `<circle cx="${cx}" cy="${cy}" r="${r2(r)}" fill="${ring}" stroke="${C.line}" stroke-width="${w}"/>`;
  }).join('');
  return `<path d="${blades}" fill="none" stroke="${C.fill}" stroke-width="${3 * w}" stroke-linecap="round"/>` +
    `<path d="${blades}" fill="none" stroke="${C.line}" stroke-width="${w}" stroke-linecap="round"/>` + rings;
}
const DIAG = Math.SQRT1_2;

// --- Subjects, at 16 and 32 px -------------------------------------------------------------------

const clipboard = {
  16: stroke('M2.5 2.5H12.5V14.5H2.5Z') + stroke('M5.5 1.5H9.5V3.5H5.5Z') + lines([6.5, 9.5], 5, 10),
  32: stroke('M5.5 5.5H24.5V28.5H5.5Z') + stroke('M10.5 3.5H19.5V7.5H10.5Z') + lines([12.5, 16.5, 20.5], 9, 21),
};
/** Two sheets, the back one up and left: Word's Copy. */
const twoSheets = {
  16: stroke('M1.5 1.5H8.5V10.5H1.5Z') + stroke('M5.5 4.5H12.5V14.5H5.5Z') + lines([8.5, 11.5], 7, 11),
  32: stroke('M3.5 3.5H17.5V20.5H3.5Z') + stroke('M10.5 9.5H24.5V28.5H10.5Z') + lines([15.5, 19.5, 23.5], 13, 22),
};
/** Scissors pointing to the top right, rings bottom left, clear of the badge: Word's Cut. */
const scissorsSubject = {
  16: scissors(6, 8, DIAG, -DIAG, 4.6, 7, 2.1, 1.8, 1),
  32: scissors(13.5, 15.5, DIAG, -DIAG, 9, 14, 3.4, 3, 1),
};
/** A floppy disk: Word's Save. Shutter at the top, label at the bottom, the top right corner cut. */
const floppy = {
  16: stroke('M2.5 2.5H11.5L13.5 4.5V13.5H2.5Z') + `<path d="M5.5 2.5V5.5H10.5V2.5M4.5 13.5V9.5H11.5V13.5" stroke="${C.line}"/>`,
  32: stroke('M4.5 4.5H22.5L26.5 8.5V26.5H4.5Z') + `<path d="M9.5 4.5V11.5H20.5V4.5M8.5 26.5V17.5H22.5V26.5" stroke="${C.line}"/>` +
    lines([20.5, 23.5], 11, 20),
};
const documentPage = {
  16: stroke('M3.5 1.5H9.5L12.5 4.5V14.5H3.5Z') + `<path d="M9.5 1.5V4.5H12.5" stroke="${C.line}"/>` +
    lines([7.5, 10.5], 6, 10),
  32: stroke('M7.5 3.5H19.5L25.5 9.5V28.5H7.5Z') + `<path d="M19.5 3.5V9.5H25.5" stroke="${C.line}"/>` +
    lines([14.5, 18.5, 22.5], 11, 22),
};
const folderOpen = {
  16: stroke('M1.5 13.5V2.5H5.5L7 4H12.5V7') + stroke('M1.5 13.5L4 7.5H15.5L13 13.5Z'),
  32: stroke('M3.5 26.5V6.5H11.5L13.5 8.5H25.5V14.5') + stroke('M3.5 26.5L8.5 14.5H29.5L24.5 26.5Z'),
};
const insertFile = {
  16: stroke('M6.5 1.5H11.5L14.5 4.5V14.5H6.5Z') + `<path d="M11.5 1.5V4.5H14.5" stroke="${C.line}"/>` +
    `<path d="M0.5 8.5H9M6.5 6L9 8.5L6.5 11" stroke="${C.line}" stroke-linecap="round" stroke-linejoin="round"/>`,
  32: stroke('M11.5 3.5H22.5L28.5 9.5V28.5H11.5Z') + `<path d="M22.5 3.5V9.5H28.5" stroke="${C.line}"/>` +
    `<path d="M2.5 16.5H18M13.5 12L18 16.5L13.5 21" stroke="${C.line}" stroke-linecap="round" stroke-linejoin="round"/>`,
};
const cog = {
  16: stroke(gear(7.5, 7.5, 6.5, 4.6, 8)) + `<circle cx="7.5" cy="7.5" r="1.8" stroke="${C.line}"/>`,
  32: stroke(gear(14.5, 14.5, 12, 9, 8)) + `<circle cx="14.5" cy="14.5" r="3.5" stroke="${C.line}"/>`,
};

/** The project's mark: split diamond, graph on the left, text lines on the right. */
const mark = {
  16: `<path d="M8 1L8 15L1 8Z" fill="${C.violetDark}"/><path d="M8 1L15 8L8 15Z" fill="${C.violet}"/>` +
    `<path d="M9 7.5H11.5M9 9.5H11" stroke="${C.paper}"/>` +
    `<path d="M5 6.5V9.5" stroke="${C.violetLight}"/>`,
  32: `<path d="M16 2L16 30L2 16Z" fill="${C.violetDark}"/><path d="M16 2L30 16L16 30Z" fill="${C.violet}"/>` +
    `<path d="M18 12.5H21M18 15.5H24M18 18.5H21" stroke="${C.paper}"/>` +
    `<path d="M9.5 16L12.5 12.5V19.5" stroke="${C.violetLight}"/>` +
    `<circle cx="12.5" cy="12" r="1.5" fill="${C.violetLight}"/><circle cx="12.5" cy="20" r="1.5" fill="${C.violetLight}"/>` +
    `<rect x="8" y="14.5" width="3" height="3" fill="${C.violetLight}"/>`,
};

// Small action glyphs for direction B, drawn inside the modifier box.
const glyph = {
  paste: {
    16: stroke('M9.5 9.5H15.5V15.5H9.5Z') + stroke('M11.5 8.5H13.5V10.5H11.5Z'),
    32: stroke('M18.5 19.5H29.5V30.5H18.5Z') + stroke('M21.5 17.5H26.5V20.5H21.5Z') + lines([24.5, 27.5], 21, 27),
  },
  copy: {
    16: stroke('M8.5 8.5H12.5V12.5H8.5Z') + stroke('M10.5 10.5H15.5V15.5H10.5Z'),
    32: stroke('M17.5 17.5H25.5V25.5H17.5Z') + stroke('M21.5 21.5H30.5V30.5H21.5Z'),
  },
  cut: {
    16: scissors(12, 11.5, 0, -1, 2.2, 3.5, 1.8, 1.4, 1),
    32: scissors(24, 22.5, 0, -1, 4.2, 5.5, 3.2, 2.4, 1),
  },
  save: {
    16: stroke('M8.5 8.5H14L15.5 10V15.5H8.5Z') + `<path d="M10.5 8.5V10.5H13.5V8.5" stroke="${C.line}"/>`,
    32: stroke('M17.5 17.5H28L30.5 20V30.5H17.5Z') + `<path d="M20.5 17.5V21.5H26.5V17.5M20.5 30.5V25.5H27.5V30.5" stroke="${C.line}"/>`,
  },
  file: {
    16: stroke('M9.5 8.5H13L15.5 11V15.5H9.5Z'),
    32: stroke('M19.5 17.5H25.5L29.5 21.5V30.5H19.5Z') + `<path d="M25.5 17.5V21.5H29.5" stroke="${C.line}"/>`,
  },
  open: {
    16: stroke('M8.5 15.5V9.5H11L12 10.5H14.5') + stroke('M8.5 15.5L10 12.5H15.5L14 15.5Z'),
    32: stroke('M17.5 30.5V18.5H22L23.5 20H28.5V23') + stroke('M17.5 30.5L20 23.5H30.5L28 30.5Z'),
  },
  insert: {
    16: `<path d="M8.5 12.5H15M12.5 10L15 12.5L12.5 15" stroke="${C.line}" stroke-linecap="round" stroke-linejoin="round"/>`,
    32: `<path d="M17.5 24.5H30M25.5 20L30 24.5L25.5 29" stroke="${C.line}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  settings: {
    16: stroke(gear(12, 12, 3.6, 2.4, 6)),
    32: stroke(gear(24, 24, 6.5, 4.6, 8)) + `<circle cx="24" cy="24" r="1.8" stroke="${C.line}"/>`,
  },
};

const ACTIONS = ['paste', 'copy', 'cut', 'file', 'open', 'insert', 'save', 'settings'];
const SUBJECT_A = { paste: clipboard, copy: twoSheets, cut: scissorsSubject, save: floppy, file: documentPage, open: folderOpen, insert: insertFile, settings: cog };

/** Command names and labels, in ribbon order (UX_SPEC §2.3). `addin` is the group and add-in icon. */
export const COMMANDS = [
  { id: 'addin', label: 'Add-in et groupe' },
  { id: 'paste', label: 'Coller du Markdown' },
  { id: 'copy', label: 'Copier en Markdown' },
  { id: 'cut', label: 'Couper en Markdown' },
  { id: 'file', label: 'Fichier .md (menu)' },
  { id: 'open', label: 'Ouvrir un fichier .md' },
  { id: 'insert', label: 'Insérer un fichier .md' },
  { id: 'save', label: 'Enregistrer en .md' },
  { id: 'settings', label: 'Réglages' },
];

function directionA(size) {
  const b = BADGE[size];
  const out = { addin: compose(size, '', mark[size]) };
  for (const a of ACTIONS) out[a] = compose(size, SUBJECT_A[a][size], badgeArt(size), diamond(b.cx, b.cy, b.cut));
  return out;
}

/** B: the brand as the subject, the action as the modifier. */
function brandSubject(size, subjectArt, subjectBox) {
  const m = MOD[size];
  const cut = size === 16 ? `M${m.x - 1} ${m.y - 1}H16V16H${m.x - 1}Z` : `M${m.x - 1} ${m.y - 1}H32V32H${m.x - 1}Z`;
  const out = { addin: compose(size, '', subjectArt) };
  for (const a of ACTIONS) {
    out[a] = compose(size, `<g transform="${subjectBox}">${subjectArt}</g>`, `<g fill="none">${glyph[a][size]}</g>`, cut);
  }
  return out;
}

// --- Direction C, drawn for every ribbon size ----------------------------------------------------

/**
 * Every size a ribbon icon of the manifest takes: 16, 32 and 80 required, the others optional, for
 * 125-300 % displays (Microsoft Learn, manifest `Image` element; 96 is not one of them).
 */
export const RIBBON_SIZES = [16, 20, 24, 32, 40, 48, 64, 80];

/** Microsoft's add-in icon guidance: outline weight and inner padding at each size. */
const OUTLINE = (s) => (s <= 32 ? 1 : 2);
const PADDING = { 16: 0, 20: 1, 24: 1, 32: 2, 40: 2, 48: 3, 64: 4, 80: 5 };

/**
 * Snap a coordinate so a stroke of weight `w` lands on whole pixels: an odd weight is centred on a
 * half pixel, an even one on a pixel edge.
 */
const snap = (v, w) => (w % 2 ? Math.floor(v) + 0.5 : Math.round(v));

/**
 * The Markdown mark at `size` px: a frame, an M and a down arrow (public domain mark, drawn here). The
 * frame has the outline weight; the letters are heavier from 32 px up, as on the review sheet, so the
 * mark reads at a glance. `box` is where the frame goes: the whole icon, or its top left when a
 * modifier takes the bottom right.
 */
function markdownMark(size, box) {
  const w = OUTLINE(size);
  const x0 = snap(box.x0, w);
  const x1 = snap(box.x1, w);
  const width = x1 - x0;
  const height = Math.round(width * 0.62);
  const y0 = snap(box.y0 ?? (size - height) / 2, w);
  const y1 = y0 + height;
  const radius = size >= 32 ? Math.round(size / 16) : 0;
  const wi = size < 32 ? 1 : Math.round(size / 16); // letter weight
  const s = (v) => snap(v, wi);
  // Letters inside the frame: M on the left half, the arrow on the right, same top and bottom.
  const top = s(y0 + height * 0.24);
  const bottom = s(y1 - height * 0.24);
  const mLeft = s(x0 + width * 0.14);
  const mRight = s(x0 + width * 0.48);
  const mMid = s((mLeft + mRight) / 2);
  const mDip = s(top + (bottom - top) * 0.5);
  const ax = s(x0 + width * 0.74);
  const head = Math.max(2, Math.round(width * 0.13));
  return `<rect x="${x0}" y="${y0}" width="${width}" height="${height}" rx="${radius}" fill="${C.fill}" stroke="${C.line}" stroke-width="${w}"/>` +
    `<path d="M${mLeft} ${bottom}V${top}L${mMid} ${mDip}L${mRight} ${top}V${bottom}M${ax} ${top}V${bottom}M${ax - head} ${bottom - head}L${ax} ${bottom}L${ax + head} ${bottom - head}" ` +
    `fill="none" stroke="${C.blue}" stroke-width="${wi}" stroke-linejoin="miter" stroke-linecap="square"/>`;
}

/** Gear path for the settings modifier, in the box (x, y, m). */
const gearIn = (x, y, m, teeth) => gear(x + m / 2, y + m / 2, m / 2, m * 0.34, teeth);

/**
 * The action modifiers of direction C, each in a square box (x, y) of side m at the icon's bottom
 * right, outline weight w. Same subjects as the ribbon actions of Word: clipboard, scissors, document, floppy disk, open
 * folder, arrow in, gear.
 */
const MODIFIERS = {
  paste(x, y, m, w) {
    const s = (v) => snap(v, w);
    const l = s(x + m * 0.08), r = s(x + m * 0.92), t = s(y + m * 0.16), b = s(y + m - w / 2);
    const cl = s(x + m * 0.3), cr = s(x + m * 0.7), ct = s(y), cb = s(y + m * 0.3);
    const inner = m >= 14 ? [0.55, 0.75].map((f) => `M${s(x + m * 0.28)} ${s(y + m * f)}H${s(x + m * 0.72)}`).join('') : '';
    return `<path d="M${l} ${t}H${r}V${b}H${l}Z" fill="${C.tan}" stroke="${C.line}" stroke-width="${w}"/>` +
      `<path d="M${cl} ${ct}H${cr}V${cb}H${cl}Z" fill="${C.fill}" stroke="${C.line}" stroke-width="${w}"/>` +
      (inner ? `<path d="${inner}" stroke="${C.fill}" stroke-width="${w}"/>` : '');
  },
  copy(x, y, m, w) {
    // Two sheets: the back one top left, the front one bottom right over it, each about two thirds of the box.
    const s = (v) => snap(v, w);
    const k = 0.62;
    const bl = s(x + w / 2), bt = s(y + w / 2), br = s(x + m * k), bb = s(y + m * k);
    const fl = s(x + m * (1 - k)), ft = s(y + m * (1 - k)), fr = s(x + m - w / 2), fb = s(y + m - w / 2);
    const inner = m >= 14 ? [0.62, 0.8].map((f) => `M${s(fl + (fr - fl) * 0.25)} ${s(y + m * f)}H${s(fr - (fr - fl) * 0.25)}`).join('') : '';
    return `<path d="M${bl} ${bt}H${br}V${bb}H${bl}Z" fill="${C.fill}" stroke="${C.line}" stroke-width="${w}"/>` +
      `<path d="M${fl} ${ft}H${fr}V${fb}H${fl}Z" fill="${C.blueLight}" stroke="${C.line}" stroke-width="${w}"/>` +
      (inner ? `<path d="${inner}" stroke="${C.blue}" stroke-width="${w}"/>` : '');
  },
  cut(x, y, m, w) {
    // Upright scissors filling the box: rings at the bottom, blade tips at the top corners.
    return scissors(x + m / 2, y + m * 0.56, 0, -1, m * 0.22, m * 0.46, m * 0.25, m * 0.17, w, C.blueMid);
  },
  file(x, y, m, w) {
    const s = (v) => snap(v, w);
    const l = s(x + m * 0.12), r = s(x + m * 0.88), t = s(y), b = s(y + m - w / 2), f = s(x + m * 0.55);
    const fold = Math.round((r - f));
    const inner = m >= 14 ? [0.55, 0.75].map((k) => `M${s(x + m * 0.3)} ${s(y + m * k)}H${s(x + m * 0.7)}`).join('') : '';
    return `<path d="M${l} ${t}H${f}L${r} ${t + fold}V${b}H${l}Z" fill="${C.fill}" stroke="${C.line}" stroke-width="${w}" stroke-linejoin="round"/>` +
      `<path d="M${f} ${t}V${t + fold}H${r}" fill="none" stroke="${C.line}" stroke-width="${w}" stroke-linejoin="round"/>` +
      (inner ? `<path d="${inner}" stroke="${C.blue}" stroke-width="${w}"/>` : '');
  },
  open(x, y, m, w) {
    const s = (v) => snap(v, w);
    const l = s(x), b = s(y + m - w / 2), t = s(y + m * 0.1), tab = s(x + m * 0.38), r = s(x + m * 0.82), mid = s(y + m * 0.42), rr = s(x + m - w / 2);
    return `<path d="M${l} ${b}V${t}H${tab}L${tab + Math.round(m * 0.1)} ${t + Math.round(m * 0.1)}H${r}V${mid}" fill="${C.yellow}" stroke="${C.line}" stroke-width="${w}" stroke-linejoin="round"/>` +
      `<path d="M${l} ${b}L${s(x + m * 0.2)} ${mid}H${rr}L${s(x + m * 0.8)} ${b}Z" fill="${C.yellow}" stroke="${C.line}" stroke-width="${w}" stroke-linejoin="round"/>`;
  },
  insert(x, y, m, w) {
    const wa = Math.max(w, Math.round(m / 8)); // the arrow alone carries the action: one weight up
    const s = (v) => snap(v, wa);
    const cy = s(y + m / 2), l = s(x + m * 0.08), r = s(x + m * 0.9), h = Math.round(m * 0.34);
    const d = `M${l} ${cy}H${r}M${r - h} ${cy - h}L${r} ${cy}L${r - h} ${cy + h}`;
    // A bare arrow has no fill to carry it on a dark ribbon, where the other modifiers show their white:
    // a white edge as thick as the outline does that job and vanishes on a light ribbon.
    return `<path d="${d}" fill="none" stroke="${C.fill}" stroke-width="${wa + 2 * w}" stroke-linecap="square" stroke-linejoin="miter"/>` +
      `<path d="${d}" fill="none" stroke="${C.blue}" stroke-width="${wa}" stroke-linecap="square" stroke-linejoin="miter"/>`;
  },
  save(x, y, m, w) {
    const s = (v) => snap(v, w);
    const l = s(x + w / 2), t = s(y + w / 2), r = s(x + m - w / 2), b = s(y + m - w / 2), notch = Math.round(m * 0.2);
    const shutter = `M${s(x + m * 0.28)} ${t}V${s(y + m * 0.34)}H${s(x + m * 0.7)}V${t}`;
    const label = m >= 10 ? `M${s(x + m * 0.22)} ${b}V${s(y + m * 0.58)}H${s(x + m * 0.78)}V${b}` : '';
    return `<path d="M${l} ${t}H${r - notch}L${r} ${t + notch}V${b}H${l}Z" fill="${C.blueMid}" stroke="${C.line}" stroke-width="${w}" stroke-linejoin="round"/>` +
      `<path d="${shutter}${label}" fill="${C.fill}" stroke="${C.line}" stroke-width="${w}"/>`;
  },
  settings(x, y, m, w) {
    const cx = x + m / 2, cy = y + m / 2;
    const hole = m >= 14 ? `<circle cx="${cx}" cy="${cy}" r="${r2(m * 0.14)}" fill="none" stroke="${C.line}" stroke-width="${w}"/>` : '';
    return `<path d="${gearIn(x, y, m, m >= 14 ? 8 : 6)}" fill="${C.gearGrey}" stroke="${C.line}" stroke-width="${w}" stroke-linejoin="round"/>` + hole;
  },
};

/** Direction C at one size: the mark alone (add-in group) and the mark with each action's modifier. */
function directionC(size) {
  const w = OUTLINE(size);
  const p = PADDING[size];
  const inner = size - 2 * p;
  const out = { addin: `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${markdownMark(size, { x0: p, x1: size - p })}</svg>` };
  // The modifier takes half the icon, bottom right. The mark goes to the top and keeps its letters whole:
  // the arrow ends above the modifier, so the transparent cut (as thick as the outline) only takes the
  // frame's bottom right corner.
  const m = Math.round(inner * 0.5);
  const mx = size - p - m;
  const my = size - p - m;
  const mark = markdownMark(size, { x0: p, x1: size - p - Math.round(inner * 0.1), y0: p });
  const gap = w + (size >= 32 ? 1 : 0);
  for (const a of ACTIONS) {
    const id = `cutC${size}${a}`;
    out[a] = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
      `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${size}" height="${size}">` +
      `<rect width="${size}" height="${size}" fill="#fff"/><rect x="${mx - gap}" y="${my - gap}" width="${m + 2 * gap}" height="${m + 2 * gap}" fill="#000"/></mask></defs>` +
      `<g mask="url(#${id})">${mark}</g>${MODIFIERS[a](mx, my, m, w)}</svg>`;
  }
  return out;
}

/** The three directions of the sheet, each a map size -> command id -> SVG text. */
export const DIRECTIONS = [
  {
    id: 'A',
    title: 'A · Le geste de Word, avec notre losange',
    pitch: 'Le dessin que Word utilise pour chaque action, et le losange du projet en pastille.',
    icons: { 16: directionA(16), 32: directionA(32) },
  },
  {
    id: 'B',
    title: 'B · Notre losange, décliné par action',
    pitch: 'Le losange du projet en sujet, l’action en petit en bas à droite.',
    icons: { 16: brandSubject(16, mark[16], 'translate(0 0) scale(0.875)'), 32: brandSubject(32, mark[32], 'scale(0.85)') },
  },
  {
    id: 'C',
    title: 'C · La marque Markdown',
    pitch: 'Le « M↓ » en sujet, l’action en bas à droite. Celle du ruban (D9).',
    icons: Object.fromEntries(RIBBON_SIZES.map((s) => [s, directionC(s)])),
  },
];

/**
 * The two ends of a direction in the pane's section titles (UX_SPEC §2.4): the Markdown mark and a Word
 * document page, set side by side with an arrow ("M↓ → page", "page → M↓"). Not commands, so not in
 * `COMMANDS`; written as `pane/mark-<name>-<16|32>.svg`, whatever the icon style.
 */
export const PANE_MARKS = {
  markdown: Object.fromEntries([16, 32].map((s) => [s, directionC(s).addin])),
  document: {
    16: compose(16, stroke('M3.5 1.5H9.5L12.5 4.5V14.5H3.5Z') + `<path d="M9.5 1.5V4.5H12.5" stroke="${C.line}"/>` +
      lines([7.5, 9.5, 11.5], 5, 11, C.blue)),
    32: compose(32, stroke('M7.5 3.5H19.5L25.5 9.5V28.5H7.5Z') + `<path d="M19.5 3.5V9.5H25.5" stroke="${C.line}"/>` +
      lines([14.5, 18.5, 22.5], 11, 22, C.blue)),
  },
};
