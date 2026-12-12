/**
 * What the way back from Word (word-markdown.mjs, ADR 0014) did not keep as it was, one note per kind, in the six
 * languages of the site and the Word add-in: nothing is dropped without a word, wherever a `.docx` is read.
 */

const fr = {
  links: (n) => (n === 1 ? '1 lien a gardé son texte sans sa cible : seuls http, https, mailto et tel sont gardés.' : `${n} liens ont gardé leur texte sans leur cible : seuls http, https, mailto et tel sont gardés.`),
  images: (n) => (n === 1 ? '1 image est devenue [image: …], avec son texte de remplacement.' : `${n} images sont devenues [image: …], avec leur texte de remplacement.`),
  drawings: (n) => (n === 1 ? '1 dessin (formes, SmartArt ou graphique) est devenu [drawing: …], avec son texte de remplacement.' : `${n} dessins (formes, SmartArt ou graphiques) sont devenus [drawing: …], avec leur texte de remplacement.`),
  looseEnds: (n) => (n === 1 ? '1 flèche ou libellé de flèche, rattaché à rien dans Word, n’est pas repris dans son diagramme.' : `${n} flèches ou libellés de flèche, rattachés à rien dans Word, ne sont pas repris dans leur diagramme.`),
  tables: (n) => (n === 1 ? '1 tableau avait des cellules de plusieurs lignes (paragraphes, liste, tableau imbriqué) : chacune tient sur une ligne, ses parties séparées par « ; ».' : `${n} tableaux avaient des cellules de plusieurs lignes (paragraphes, liste, tableau imbriqué) : chacune tient sur une ligne, ses parties séparées par « ; ».`),
  revisions: (n) => (n === 1 ? '1 modification suivie est écrite en CriticMarkup ({++ ajout ++}, {-- retrait --}, {~~ avant ~> après ~~}), sans son auteur.' : `${n} modifications suivies sont écrites en CriticMarkup ({++ ajout ++}, {-- retrait --}, {~~ avant ~> après ~~}), sans leur auteur.`),
  comments: (n) => (n === 1 ? '1 commentaire est écrit en CriticMarkup ({== passage ==}{>> commentaire <<}), sans son auteur.' : `${n} commentaires sont écrits en CriticMarkup ({== passage ==}{>> commentaire <<}), sans leur auteur.`),
};

const en = {
  links: (n) => (n === 1 ? '1 link kept its text without its target: only http, https, mailto and tel are kept.' : `${n} links kept their text without their target: only http, https, mailto and tel are kept.`),
  images: (n) => (n === 1 ? '1 picture became [image: …], with its alternative text.' : `${n} pictures became [image: …], with their alternative text.`),
  drawings: (n) => (n === 1 ? '1 drawing (shapes, SmartArt or chart) became [drawing: …], with its alternative text.' : `${n} drawings (shapes, SmartArt or charts) became [drawing: …], with their alternative text.`),
  looseEnds: (n) => (n === 1 ? '1 arrow or arrow label, attached to nothing in Word, is left out of its diagram.' : `${n} arrows or arrow labels, attached to nothing in Word, are left out of their diagram.`),
  tables: (n) => (n === 1 ? '1 table had cells of several lines (paragraphs, a list, a nested table): each now fits on one line, its parts separated by “;”.' : `${n} tables had cells of several lines (paragraphs, a list, a nested table): each now fits on one line, its parts separated by “;”.`),
  revisions: (n) => (n === 1 ? '1 tracked change is written as CriticMarkup ({++ added ++}, {-- deleted --}, {~~ old ~> new ~~}), without its author.' : `${n} tracked changes are written as CriticMarkup ({++ added ++}, {-- deleted --}, {~~ old ~> new ~~}), without their authors.`),
  comments: (n) => (n === 1 ? '1 comment is written as CriticMarkup ({== passage ==}{>> comment <<}), without its author.' : `${n} comments are written as CriticMarkup ({== passage ==}{>> comment <<}), without their authors.`),
};

const de = {
  links: (n) => (n === 1 ? '1 Link hat seinen Text ohne sein Ziel behalten: Nur http, https, mailto und tel bleiben erhalten.' : `${n} Links haben ihren Text ohne ihr Ziel behalten: Nur http, https, mailto und tel bleiben erhalten.`),
  images: (n) => (n === 1 ? '1 Bild wurde zu [image: …], mit seinem Alternativtext.' : `${n} Bilder wurden zu [image: …], mit ihrem Alternativtext.`),
  drawings: (n) => (n === 1 ? '1 Zeichnung (Formen, SmartArt oder Diagramm) wurde zu [drawing: …], mit ihrem Alternativtext.' : `${n} Zeichnungen (Formen, SmartArt oder Diagramme) wurden zu [drawing: …], mit ihrem Alternativtext.`),
  looseEnds: (n) => (n === 1 ? '1 Pfeil oder eine Pfeilbeschriftung, in Word mit nichts verbunden, fehlt im Diagramm.' : `${n} Pfeile oder Pfeilbeschriftungen, in Word mit nichts verbunden, fehlen in ihrem Diagramm.`),
  tables: (n) => (n === 1 ? '1 Tabelle hatte mehrzeilige Zellen (Absätze, eine Liste, eine verschachtelte Tabelle): Jede steht jetzt in einer Zeile, ihre Teile durch „;“ getrennt.' : `${n} Tabellen hatten mehrzeilige Zellen (Absätze, eine Liste, eine verschachtelte Tabelle): Jede steht jetzt in einer Zeile, ihre Teile durch „;“ getrennt.`),
  revisions: (n) => (n === 1 ? '1 nachverfolgte Änderung ist als CriticMarkup geschrieben ({++ eingefügt ++}, {-- gelöscht --}, {~~ alt ~> neu ~~}), ohne ihren Autor.' : `${n} nachverfolgte Änderungen sind als CriticMarkup geschrieben ({++ eingefügt ++}, {-- gelöscht --}, {~~ alt ~> neu ~~}), ohne ihre Autoren.`),
  comments: (n) => (n === 1 ? '1 Kommentar ist als CriticMarkup geschrieben ({== Stelle ==}{>> Kommentar <<}), ohne seinen Autor.' : `${n} Kommentare sind als CriticMarkup geschrieben ({== Stelle ==}{>> Kommentar <<}), ohne ihre Autoren.`),
};

const es = {
  links: (n) => (n === 1 ? '1 vínculo conservó su texto sin su destino: solo se conservan http, https, mailto y tel.' : `${n} vínculos conservaron su texto sin su destino: solo se conservan http, https, mailto y tel.`),
  images: (n) => (n === 1 ? '1 imagen se convirtió en [image: …], con su texto alternativo.' : `${n} imágenes se convirtieron en [image: …], con su texto alternativo.`),
  drawings: (n) => (n === 1 ? '1 dibujo (formas, SmartArt o gráfico) se convirtió en [drawing: …], con su texto alternativo.' : `${n} dibujos (formas, SmartArt o gráficos) se convirtieron en [drawing: …], con su texto alternativo.`),
  looseEnds: (n) => (n === 1 ? '1 flecha o etiqueta de flecha, sin conectar a nada en Word, no se incluye en su diagrama.' : `${n} flechas o etiquetas de flecha, sin conectar a nada en Word, no se incluyen en su diagrama.`),
  tables: (n) => (n === 1 ? '1 tabla tenía celdas de varias líneas (párrafos, una lista, una tabla anidada): cada una cabe ahora en una línea, sus partes separadas por «;».' : `${n} tablas tenían celdas de varias líneas (párrafos, una lista, una tabla anidada): cada una cabe ahora en una línea, sus partes separadas por «;».`),
  revisions: (n) => (n === 1 ? '1 cambio con seguimiento se escribe en CriticMarkup ({++ añadido ++}, {-- eliminado --}, {~~ antes ~> después ~~}), sin su autor.' : `${n} cambios con seguimiento se escriben en CriticMarkup ({++ añadido ++}, {-- eliminado --}, {~~ antes ~> después ~~}), sin sus autores.`),
  comments: (n) => (n === 1 ? '1 comentario se escribe en CriticMarkup ({== pasaje ==}{>> comentario <<}), sin su autor.' : `${n} comentarios se escriben en CriticMarkup ({== pasaje ==}{>> comentario <<}), sin sus autores.`),
};

const ru = {
  links: (n) => `Ссылки, сохранившие только текст, без адреса: ${n}. Сохраняются только http, https, mailto и tel.`,
  images: (n) => `Рисунки, ставшие [image: …] с замещающим текстом: ${n}.`,
  drawings: (n) => `Графические объекты (фигуры, SmartArt, диаграммы), ставшие [drawing: …] с замещающим текстом: ${n}.`,
  looseEnds: (n) => `Стрелки и подписи стрелок, ни к чему не присоединённые в Word и не вошедшие в схему: ${n}.`,
  tables: (n) => `Таблицы с многострочными ячейками (абзацы, список, вложенная таблица), где каждая ячейка теперь в одну строку, части разделены «;»: ${n}.`,
  revisions: (n) => `Записанные в CriticMarkup исправления ({++ добавлено ++}, {-- удалено --}, {~~ было ~> стало ~~}), без авторов: ${n}.`,
  comments: (n) => `Записанные в CriticMarkup примечания ({== фрагмент ==}{>> примечание <<}), без авторов: ${n}.`,
};

const zh = {
  links: (n) => `${n} 个链接只保留了文字，没有保留目标：仅保留 http、https、mailto 和 tel。`,
  images: (n) => `${n} 张图片变为 [image: …]，附带其替代文字。`,
  drawings: (n) => `${n} 个绘图（形状、SmartArt 或图表）变为 [drawing: …]，附带其替代文字。`,
  looseEnds: (n) => `${n} 个箭头或箭头标签在 Word 中未连接任何形状，未写入图表。`,
  tables: (n) => `${n} 个表格含有多行单元格（多个段落、列表或嵌套表格）：每个单元格现在只占一行，各部分以“;”分隔。`,
  revisions: (n) => `${n} 处修订已写成 CriticMarkup（{++ 新增 ++}、{-- 删除 --}、{~~ 原文 ~> 新文 ~~}），不含作者。`,
  comments: (n) => `${n} 条批注已写成 CriticMarkup（{== 段落 ==}{>> 批注 <<}），不含作者。`,
};

/** The notes, by language. */
export const WAY_BACK_NOTES = { fr, en, de, es, ru, zh };

/**
 * The notes of a way back as Markdown: one for each kind of thing it did not keep as it was in Word, none when
 * it kept everything.
 * @param {{ wayBack: typeof en }} t A language's texts, holding its notes as `wayBack`.
 * @param {{ unsafeLinks: number, images: number, drawings: number, looseEnds: number, tablesFlattened: number, revisions: number, comments: number }} report What
 *   `markdownFromWord()` counted.
 * @returns {string[]}
 */
export function wayBackNotes(t, report) {
  return [
    ...(report.unsafeLinks ? [t.wayBack.links(report.unsafeLinks)] : []),
    ...(report.images ? [t.wayBack.images(report.images)] : []),
    ...(report.drawings ? [t.wayBack.drawings(report.drawings)] : []),
    ...(report.looseEnds ? [t.wayBack.looseEnds(report.looseEnds)] : []),
    ...(report.tablesFlattened ? [t.wayBack.tables(report.tablesFlattened)] : []),
    ...(report.revisions ? [t.wayBack.revisions(report.revisions)] : []),
    ...(report.comments ? [t.wayBack.comments(report.comments)] : []),
  ];
}
