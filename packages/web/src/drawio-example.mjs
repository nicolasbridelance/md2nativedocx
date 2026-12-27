/**
 * The example of the draw.io → Word page: a small `.drawio` file of two pages, an order's path and the system behind
 * it, its labels in the page's language (`drawioExample` in each language's file). Written here, as draw.io writes its own
 * files, so that the page has something to convert for whoever has no file at hand.
 */

import { drawioExampleOf } from './i18n.mjs';

/** @typedef {import('./i18n.mjs').Language} Language */
/** @typedef {import('./lang/en.mjs').DrawioExample} DrawioExample */

/** @param {string} text */
const attribute = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** @param {string} id @param {string} label @param {string} style @param {[number, number, number, number]} box x, y, width, height @param {string} [parent] */
const shape = (id, label, style, [x, y, width, height], parent = '1') =>
  `<mxCell id="${id}" value="${attribute(label)}" style="${style}whiteSpace=wrap;" vertex="1" parent="${parent}"><mxGeometry x="${x}" y="${y}" width="${width}" height="${height}" as="geometry"/></mxCell>`;

/** @param {string} id @param {string} source @param {string} target @param {string} [label] @param {string} [style] */
const link = (id, source, target, label = '', style = '') =>
  `<mxCell id="${id}" value="${attribute(label)}" style="edgeStyle=orthogonalEdgeStyle;rounded=0;${style}" edge="1" parent="1" source="${source}" target="${target}"><mxGeometry relative="1" as="geometry"/></mxCell>`;

/** @param {string} id @param {string} name @param {string[]} cells */
const diagramPage = (id, name, cells) =>
  `  <diagram id="${id}" name="${attribute(name)}">\n    <mxGraphModel><root>\n      ${['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>', ...cells].join('\n      ')}\n    </root></mxGraphModel>\n  </diagram>`;

const BLUE = 'fillColor=#dae8fc;strokeColor=#6c8ebf;';
const YELLOW = 'fillColor=#fff2cc;strokeColor=#d6b656;';
const GREEN = 'fillColor=#d5e8d4;strokeColor=#82b366;';
const ORANGE = 'fillColor=#ffe6cc;strokeColor=#d79b00;';

/**
 * @param {Language} lang
 * @returns {{ name: string, xml: string }} The file's name and its text.
 */
export function drawioExample(lang) {
  const t = drawioExampleOf(lang);
  const order = [
    shape('received', t.received, `rounded=1;${BLUE}`, [0, 15, 120, 60]),
    shape('stock', t.inStock, `rhombus;${YELLOW}`, [190, 0, 140, 90]),
    shape('ship', t.ship, `rounded=1;${GREEN}`, [410, 15, 120, 60]),
    shape('supplier', t.supplier, `rounded=1;${ORANGE}`, [200, 150, 120, 60]),
    shape('invoice', t.invoice, 'shape=document;fillColor=#f5f5f5;strokeColor=#666666;', [410, 145, 120, 70]),
    link('o1', 'received', 'stock'),
    link('o2', 'stock', 'ship', t.yes),
    link('o3', 'stock', 'supplier', t.no),
    link('o4', 'supplier', 'received', '', 'exitX=0;exitY=0.5;entryX=0.5;entryY=1;'),
    link('o5', 'ship', 'invoice'),
  ];
  const system = [
    shape('browser', t.browser, `rounded=1;${BLUE}`, [0, 60, 110, 60]),
    shape('cloud', t.cloud, 'swimlane;startSize=28;fillColor=#e1d5e7;strokeColor=#9673a6;swimlaneFillColor=#ffffff;', [190, 0, 370, 230]),
    shape('web', t.web, `rounded=1;${GREEN}`, [20, 60, 120, 60], 'cloud'),
    shape('orders', t.orders, `shape=cylinder3;boundedLbl=1;size=12;${YELLOW}`, [230, 50, 120, 80], 'cloud'),
    shape('mail', t.mail, `rounded=1;${ORANGE}`, [230, 160, 120, 45], 'cloud'),
    link('s1', 'browser', 'web', 'HTTPS'),
    link('s2', 'web', 'orders'),
    link('s3', 'web', 'mail', '', 'exitX=0.5;exitY=1;entryX=0;entryY=0.5;dashed=1;'),
  ];
  return {
    name: t.file,
    xml: `<mxfile host="md2nativedocx">\n${diagramPage('order', t.pages[0], order)}\n${diagramPage('system', t.pages[1], system)}\n</mxfile>\n`,
  };
}
