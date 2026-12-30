#!/usr/bin/env node
/**
 * Build `packages/cli/assets/reference.pptx`, the template handed to Pandoc (`--reference-doc`) for the slides of an
 * ordinary document (ADR 0019). Every part is written here, by this project: Pandoc's own default template is GPL,
 * the project is CC0 (same reason as `build-reference-docx.mjs`). The theme is the Word template's.
 *
 * The zones come from `packages/cli/src/deck/geometry.mjs`, which the slide layout measures against. The layout names
 * are the ones Pandoc looks for; "Content with Caption" puts its text above its content, across the slide.
 *
 *   node scripts/build-reference-pptx.mjs
 */

import AdmZip from 'adm-zip';
import { readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEVEL_INDENT, PARAGRAPH_GAP_PT, SLIDE, TEXT_PT, ZONES } from '../packages/cli/src/deck/geometry.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outFile = join(root, 'packages', 'cli', 'assets', 'reference.pptx');
const theme = readFileSync(join(root, 'packages', 'cli', 'reference-docx-src', 'word', 'theme', 'theme1.xml'), 'utf8');

/** Fixed timestamp so rebuilding unchanged parts gives a byte-identical file. */
const FIXED_DATE = new Date('2026-12-30T00:00:00Z');

const DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const CT = 'application/vnd.openxmlformats-officedocument.presentationml';
const TITLE_FILL = '<a:solidFill><a:srgbClr val="1F3A5B"/></a:solidFill>';
const BODY_FILL = '<a:solidFill><a:srgbClr val="333333"/></a:solidFill>';
const MUTED_FILL = '<a:solidFill><a:srgbClr val="595959"/></a:solidFill>';
const TREE_HEAD =
  '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

const FOOTER_Y = 6400800;
const FOOTERS = {
  dt: { x: ZONES.body.x, y: FOOTER_Y, cx: 2743200, cy: 274320 },
  ftr: { x: 4038600, y: FOOTER_Y, cx: 4114800, cy: 274320 },
  sldNum: { x: ZONES.body.x + ZONES.body.cx - 2743200, y: FOOTER_Y, cx: 2743200, cy: 274320 },
};

const xfrm = (z) => `<a:xfrm><a:off x="${z.x}" y="${z.y}"/><a:ext cx="${z.cx}" cy="${z.cy}"/></a:xfrm>`;

/** One placeholder; `ph` its attributes, `body` its `a:bodyPr` attributes, `style` its `a:lstStyle` content. */
function placeholder(id, name, ph, zone, { body = '', style = '', text = '<a:p><a:endParaRPr lang="en-US"/></a:p>' } = {}) {
  return (
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph ${ph}/></p:nvPr></p:nvSpPr>` +
    `<p:spPr>${zone ? xfrm(zone) + (body ? '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' : '') : ''}</p:spPr>` +
    `<p:txBody><a:bodyPr${body}><a:normAutofit/></a:bodyPr><a:lstStyle>${style}</a:lstStyle>${text}</p:txBody></p:sp>`
  );
}

const say = (text) => `<a:p><a:r><a:rPr lang="en-US"/><a:t>${text}</a:t></a:r></a:p>`;
const LEVELS_TEXT = ['Text', 'Second level', 'Third level', 'Fourth level', 'Fifth level']
  .map((text, i) => `<a:p><a:pPr lvl="${i}"/><a:r><a:rPr lang="en-US"/><a:t>${text}</a:t></a:r></a:p>`)
  .join('');
const SLIDE_NUMBER = '<a:p><a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum"><a:rPr lang="en-US"/><a:t>‹#›</a:t></a:fld></a:p>';

function footers(firstId, onMaster) {
  const style = (align) => (onMaster ? `<a:lvl1pPr algn="${align}"><a:defRPr sz="1100">${MUTED_FILL}</a:defRPr></a:lvl1pPr>` : '');
  const body = onMaster ? ' vert="horz" anchor="ctr"' : '';
  const of = (key, i, name, size, align, text) =>
    placeholder(firstId + i, name, `type="${key}" sz="${size}" idx="${onMaster ? i + 2 : i + 10}"`, onMaster ? FOOTERS[key] : null, { body, style: style(align), ...(text ? { text } : {}) });
  return of('dt', 0, 'Date', 'half', 'l') + of('ftr', 1, 'Footer', 'quarter', 'ctr') + of('sldNum', 2, 'Slide Number', 'quarter', 'r', SLIDE_NUMBER);
}

const bodyLevels = TEXT_PT.levels
  .map((size, i) => {
    const indent = LEVEL_INDENT;
    return (
      `<a:lvl${i + 1}pPr marL="${indent * (i + 1)}" indent="-${indent}" algn="l" rtl="0" eaLnBrk="1" latinLnBrk="0" hangingPunct="1"><a:lnSpc><a:spcPct val="100000"/></a:lnSpc>` +
      `<a:spcBef><a:spcPts val="${(i === 0 ? PARAGRAPH_GAP_PT : PARAGRAPH_GAP_PT / 2) * 100}"/></a:spcBef><a:buFont typeface="Arial"/><a:buChar char="•"/>` +
      `<a:defRPr sz="${size * 100}" kern="1200">${BODY_FILL}<a:latin typeface="+mn-lt"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl${i + 1}pPr>`
    );
  })
  .join('');

/**
 * The text of a table and of a caption: neither is in a placeholder. Pandoc also takes the indent of a numbered item
 * from the next level's margin here: 0 at every level glues the number to its text.
 */
const otherLevels = (size) =>
  '<a:defPPr><a:defRPr lang="en-US"/></a:defPPr>' +
  [1, 2, 3, 4, 5, 6, 7, 8, 9]
    .map(
      (n) =>
        `<a:lvl${n}pPr marL="${(n - 1) * LEVEL_INDENT}" algn="l" rtl="0" eaLnBrk="1" latinLnBrk="0" hangingPunct="1"><a:defRPr sz="${size * 100}" kern="1200"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl${n}pPr>`,
    )
    .join('');

const NO_BULLET = (size, extra = '', fill = BODY_FILL) => `<a:lvl1pPr marL="0" indent="0" algn="l"><a:buNone/><a:defRPr sz="${size * 100}"${extra}>${fill}</a:defRPr></a:lvl1pPr>`;
const TITLE_ANCHOR = ' vert="horz" anchor="ctr"';

const master =
  `${DECL}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree>${TREE_HEAD}` +
  placeholder(2, 'Title', 'type="title"', ZONES.title, { body: TITLE_ANCHOR, text: say('Title') }) +
  placeholder(3, 'Text', 'type="body" idx="1"', ZONES.body, { body: ' vert="horz"', text: LEVELS_TEXT }) +
  footers(4, true) +
  '</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
  `<p:sldLayoutIdLst>${Array.from({ length: 7 }, (_, i) => `<p:sldLayoutId id="${2147483649 + i}" r:id="rId${i + 1}"/>`).join('')}</p:sldLayoutIdLst>` +
  `<p:txStyles><p:titleStyle><a:lvl1pPr algn="l" rtl="0" eaLnBrk="1" latinLnBrk="0" hangingPunct="1"><a:lnSpc><a:spcPct val="90000"/></a:lnSpc><a:buNone/><a:defRPr sz="${TEXT_PT.title * 100}" b="1" kern="1200">${TITLE_FILL}<a:latin typeface="+mj-lt"/><a:ea typeface="+mj-ea"/><a:cs typeface="+mj-cs"/></a:defRPr></a:lvl1pPr></p:titleStyle>` +
  `<p:bodyStyle>${bodyLevels}</p:bodyStyle><p:otherStyle>${otherLevels(TEXT_PT.table)}</p:otherStyle></p:txStyles></p:sldMaster>`;

const layout = (name, type, shapes) =>
  `${DECL}<p:sldLayout ${NS} type="${type}" preserve="1"><p:cSld name="${name}"><p:spTree>${TREE_HEAD}${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
const title = placeholder(2, 'Title', 'type="title"', null, { text: say('Title') });
const content = (id, ph, zone) => placeholder(id, `Content ${id}`, ph, zone, { text: LEVELS_TEXT });

const half = (ZONES.body.cx - 228600) / 2;
const column = (i, y, cy) => ({ x: ZONES.body.x + i * (half + 228600), y, cx: half, cy });
const HEAD_CY = 457200;
const under = ZONES.body.y + HEAD_CY + 91440;
const underCy = ZONES.body.cy - HEAD_CY - 91440;
const heading = (id, idx, i) => placeholder(id, `Heading ${id}`, `type="body" idx="${idx}"`, column(i, ZONES.body.y, HEAD_CY), { body: ' anchor="b"', style: NO_BULLET(20, ' b="1"', TITLE_FILL), text: say('Text') });

const OPENING = { x: 1219200, cx: SLIDE.cx - 2 * 1219200 };
const layouts = [
  layout('Title Slide', 'title',
    placeholder(2, 'Title', 'type="ctrTitle"', { ...OPENING, y: 1737360, cy: 1737360 }, { body: ' anchor="b"', style: '<a:lvl1pPr algn="l"><a:defRPr sz="4000" b="1"/></a:lvl1pPr>', text: say('Title') }) +
      placeholder(3, 'Subtitle', 'type="subTitle" idx="1"', { ...OPENING, y: 3611880, cy: 1371600 }, { style: NO_BULLET(22, '', MUTED_FILL), text: say('Subtitle') }) + footers(4, false)),
  layout('Title and Content', 'obj', title + content(3, 'idx="1"', ZONES.body) + footers(4, false)),
  layout('Section Header', 'secHead',
    placeholder(2, 'Title', 'type="title"', { ...OPENING, y: 2286000, cy: 1463040 }, { body: ' anchor="b"', style: '<a:lvl1pPr algn="l"><a:defRPr sz="3600" b="1"/></a:lvl1pPr>', text: say('Title') }) +
      placeholder(3, 'Text', 'type="body" idx="1"', { ...OPENING, y: 3840480, cy: 1371600 }, { style: NO_BULLET(20, '', MUTED_FILL), text: say('Text') }) + footers(4, false)),
  layout('Two Content', 'twoObj', title + content(3, 'sz="half" idx="1"', ZONES.sideText) + content(4, 'sz="half" idx="2"', ZONES.sidePicture) + footers(5, false)),
  layout('Comparison', 'twoTxTwoObj', title + heading(3, 1, 0) + content(4, 'sz="half" idx="2"', column(0, under, underCy)) + heading(5, 3, 1) + content(6, 'sz="quarter" idx="4"', column(1, under, underCy)) + footers(7, false)),
  layout('Content with Caption', 'objTx', title + content(3, 'idx="1"', ZONES.underBand) +
    placeholder(4, 'Text', 'type="body" sz="half" idx="2"', ZONES.bandText, { text: LEVELS_TEXT }) + footers(5, false)),
  layout('Blank', 'blank', footers(2, false)),
];

const rels = (entries) =>
  `${DECL}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${entries.map(([type, target], i) => `<Relationship Id="rId${i + 1}" Type="${type.includes('/') ? type : `${REL}/${type}`}" Target="${target}"/>`).join('')}</Relationships>`;
const override = (name, type) => `<Override PartName="/${name}" ContentType="${type}"/>`;

/** @type {Array<[string, string]>} */
const parts = [
  ['[Content_Types].xml',
    `${DECL}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
      override('ppt/presentation.xml', `${CT}.presentation.main+xml`) + override('ppt/slideMasters/slideMaster1.xml', `${CT}.slideMaster+xml`) +
      layouts.map((_, i) => override(`ppt/slideLayouts/slideLayout${i + 1}.xml`, `${CT}.slideLayout+xml`)).join('') +
      override('ppt/theme/theme1.xml', 'application/vnd.openxmlformats-officedocument.theme+xml') + override('ppt/presProps.xml', `${CT}.presProps+xml`) +
      override('ppt/viewProps.xml', `${CT}.viewProps+xml`) + override('ppt/tableStyles.xml', `${CT}.tableStyles+xml`) +
      override('docProps/core.xml', 'application/vnd.openxmlformats-package.core-properties+xml') + override('docProps/app.xml', 'application/vnd.openxmlformats-officedocument.extended-properties+xml') + '</Types>'],
  ['_rels/.rels', rels([['officeDocument', 'ppt/presentation.xml'], ['http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml'], ['extended-properties', 'docProps/app.xml']])],
  ['docProps/core.xml', `${DECL}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title></dc:title></cp:coreProperties>`],
  ['docProps/app.xml', `${DECL}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>md2nativedocx</Application></Properties>`],
  ['ppt/presentation.xml', `${DECL}<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldSz cx="${SLIDE.cx}" cy="${SLIDE.cy}"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle>${otherLevels(TEXT_PT.table)}</p:defaultTextStyle></p:presentation>`],
  ['ppt/_rels/presentation.xml.rels', rels([['slideMaster', 'slideMasters/slideMaster1.xml'], ['presProps', 'presProps.xml'], ['viewProps', 'viewProps.xml'], ['theme', 'theme/theme1.xml'], ['tableStyles', 'tableStyles.xml']])],
  ['ppt/presProps.xml', `${DECL}<p:presentationPr ${NS}/>`],
  ['ppt/viewProps.xml', `${DECL}<p:viewPr ${NS}/>`],
  ['ppt/tableStyles.xml', `${DECL}<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>`],
  ['ppt/theme/theme1.xml', theme],
  ['ppt/slideMasters/slideMaster1.xml', master],
  ['ppt/slideMasters/_rels/slideMaster1.xml.rels', rels([...layouts.map((_, i) => ['slideLayout', `../slideLayouts/slideLayout${i + 1}.xml`]), ['theme', '../theme/theme1.xml']])],
  ...layouts.flatMap((xml, i) => [
    [`ppt/slideLayouts/slideLayout${i + 1}.xml`, xml],
    [`ppt/slideLayouts/_rels/slideLayout${i + 1}.xml.rels`, rels([['slideMaster', '../slideMasters/slideMaster1.xml']])],
  ]),
];

const zip = new AdmZip();
for (const [name, text] of parts) {
  zip.addFile(name, Buffer.from(text, 'utf8'));
  zip.getEntry(name).header.time = FIXED_DATE;
}
zip.writeZip(outFile);
console.log(`Wrote ${relative(process.cwd(), outFile)} (${parts.length} parts)`);
