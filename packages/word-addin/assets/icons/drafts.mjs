/**
 * Draft ribbon icons of the Word add-in, three directions for the review sheet (UX_SPEC §2.12, D6).
 *
 * Every icon has two hand-placed masters: a 16 px one (the small ribbon button at 100 %) and a 32 px
 * one (the large button at 100 %, the small one at 200 %). Strokes are 1 px on half-pixel
 * coordinates so they land on whole pixels, as Microsoft's add-in icon guidance asks up to 32 px.
 * The 24 and 48 px sizes of the sheet are the 32 px master scaled, and look it: once a direction is
 * chosen, 20-24 and 40-96 get masters of their own.
 *
 * Drawn for this project (CC0): no Fluent icon file is copied or traced. The subjects are the
 * everyday metaphors Word uses for the same actions (clipboard, folder, document, gear).
 */

/** Colours: neutral greys for the subject, the project's violet for the badge (never a vendor hue). */
export const C = {
  line: '#3d3d3d',
  fill: '#ffffff',
  detail: '#8c8c8c',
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

/** The modifier box of directions B and C: bottom right, 8 px at 16, 14 px at 32, with a cut. */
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

// --- Subjects, at 16 and 32 px -------------------------------------------------------------------

const clipboard = {
  16: stroke('M2.5 2.5H12.5V14.5H2.5Z') + stroke('M5.5 1.5H9.5V3.5H5.5Z') + lines([6.5, 9.5], 5, 10),
  32: stroke('M5.5 5.5H24.5V28.5H5.5Z') + stroke('M10.5 3.5H19.5V7.5H10.5Z') + lines([12.5, 16.5, 20.5], 9, 21),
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

/** The Markdown mark (M and down arrow in a rounded frame), public domain, drawn here. */
const mdMark = {
  16: `<path d="M0.5 3.5H15.5V12.5H0.5Z" fill="${C.fill}" stroke="${C.line}"/>` +
    `<path d="M2.5 10.5V5.5L4.5 7.5L6.5 5.5V10.5M11.5 5.5V10.5M9.5 8.5L11.5 10.5L13.5 8.5" stroke="${C.line}" stroke-linejoin="round"/>`,
  32: `<rect x="1.5" y="7.5" width="29" height="17" rx="2" fill="${C.fill}" stroke="${C.line}"/>` +
    `<path d="M5.5 20.5V11.5L9.5 15.5L13.5 11.5V20.5M22.5 11.5V20.5M18.5 16.5L22.5 20.5L26.5 16.5" stroke="${C.line}" stroke-width="2" stroke-linejoin="round"/>`,
};

// Small action glyphs for directions B and C, drawn inside the modifier box.
const glyph = {
  paste: {
    16: stroke('M9.5 9.5H15.5V15.5H9.5Z') + stroke('M11.5 8.5H13.5V10.5H11.5Z'),
    32: stroke('M18.5 19.5H29.5V30.5H18.5Z') + stroke('M21.5 17.5H26.5V20.5H21.5Z') + lines([24.5, 27.5], 21, 27),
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

const ACTIONS = ['paste', 'file', 'open', 'insert', 'settings'];
const SUBJECT_A = { paste: clipboard, file: documentPage, open: folderOpen, insert: insertFile, settings: cog };

/** Command names and labels, in ribbon order (UX_SPEC §2.3). `addin` is the group and add-in icon. */
export const COMMANDS = [
  { id: 'addin', label: 'Add-in et groupe' },
  { id: 'paste', label: 'Coller du Markdown' },
  { id: 'file', label: 'Fichier .md (menu)' },
  { id: 'open', label: 'Ouvrir un fichier .md' },
  { id: 'insert', label: 'Insérer un fichier .md' },
  { id: 'settings', label: 'Réglages' },
];

function directionA(size) {
  const b = BADGE[size];
  const out = { addin: compose(size, '', mark[size]) };
  for (const a of ACTIONS) out[a] = compose(size, SUBJECT_A[a][size], badgeArt(size), diamond(b.cx, b.cy, b.cut));
  return out;
}

/** B and C: the brand as the subject, the action as the modifier. */
function brandSubject(size, subjectArt, subjectBox) {
  const m = MOD[size];
  const cut = size === 16 ? `M${m.x - 1} ${m.y - 1}H16V16H${m.x - 1}Z` : `M${m.x - 1} ${m.y - 1}H32V32H${m.x - 1}Z`;
  const out = { addin: compose(size, '', subjectArt) };
  for (const a of ACTIONS) {
    out[a] = compose(size, `<g transform="${subjectBox}">${subjectArt}</g>`, `<g fill="none">${glyph[a][size]}</g>`, cut);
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
    pitch: 'Le « M↓ » en sujet. Contraire à la règle « pas de texte » : montré pour comparer.',
    icons: { 16: brandSubject(16, mdMark[16], 'scale(0.8)'), 32: brandSubject(32, mdMark[32], 'scale(0.8)') },
  },
];
