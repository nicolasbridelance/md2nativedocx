/**
 * What the way back from Word (word-markdown.mjs, ADR 0014) did not keep as it was, one note per kind, in the
 * languages of the site and the Word add-in (Arabic for the site only, for now): nothing is dropped without a
 * word, wherever a `.docx` is read.
 */

import { firstPlaces } from '../../cli/src/word/word-beyond.mjs';

const fr = {
  links: (n) => (n === 1 ? '1 lien a gardé son texte sans sa cible : seuls http, https, mailto et tel sont gardés.' : `${n} liens ont gardé leur texte sans leur cible : seuls http, https, mailto et tel sont gardés.`),
  images: (n) => (n === 1 ? '1 image est devenue [image: …], avec son texte de remplacement.' : `${n} images sont devenues [image: …], avec leur texte de remplacement.`),
  drawings: (n) => (n === 1 ? '1 dessin (formes, SmartArt ou graphique) est devenu [drawing: …], avec son texte de remplacement.' : `${n} dessins (formes, SmartArt ou graphiques) sont devenus [drawing: …], avec leur texte de remplacement.`),
  looseEnds: (n) => (n === 1 ? '1 flèche ou libellé de flèche, rattaché à rien dans Word, n’est pas repris dans son diagramme.' : `${n} flèches ou libellés de flèche, rattachés à rien dans Word, ne sont pas repris dans leur diagramme.`),
  tables: (n) => (n === 1 ? '1 tableau avait une cellule avec une liste, un tableau imbriqué ou du code : son contenu est écrit en simples lignes.' : `${n} tableaux avaient des cellules avec une liste, un tableau imbriqué ou du code : leur contenu est écrit en simples lignes.`),
  headers: (n) => (n === 1 ? '1 en-tête ou pied de page n’est pas repris : il contient autre chose qu’une ligne de texte et un numéro de page, ou change d’une section à l’autre.' : `${n} en-têtes ou pieds de page ne sont pas repris : ils contiennent autre chose qu’une ligne de texte et un numéro de page, ou changent d’une section à l’autre.`),
  merged: (n) => (n === 1 ? '1 tableau avait des cellules fusionnées, que Markdown n’a pas : chaque cellule est écrite à part.' : `${n} tableaux avaient des cellules fusionnées, que Markdown n’a pas : chaque cellule est écrite à part.`),
  controls: (n) => (n === 1 ? '1 champ de formulaire (case à cocher, liste ou date) est devenu le texte qu’il affiche.' : `${n} champs de formulaire (cases à cocher, listes ou dates) sont devenus le texte qu’ils affichent.`),
  endnotes: (n) => (n === 1 ? '1 note de fin est devenue une note de bas de page.' : `${n} notes de fin sont devenues des notes de bas de page.`),
  fields: (n, names) => (n === 1 ? `1 champ que Word met à jour (${names}) est devenu le texte qu’il affiche.` : `${n} champs que Word met à jour (${names}) sont devenus le texte qu’ils affichent.`),
  calculation: 'calcul',
  objects: (n) => (n === 1 ? '1 objet d’un autre programme (une feuille de calcul, par exemple) n’est pas repris.' : `${n} objets d’un autre programme (une feuille de calcul, par exemple) ne sont pas repris.`),
  unknown: (n, names) => (n === 1 ? `1 élément que cette version ne connaît pas (${names}) n’est peut-être pas repris.` : `${n} éléments que cette version ne connaît pas (${names}) ne sont peut-être pas repris.`),
  // No-break spaces: a closing quote never starts a line.
  quote: ['«\u00a0', '\u00a0»', ', ', ' (', ')'],
  revisions: (n) => (n === 1 ? '1 modification suivie est écrite en CriticMarkup ({++ ajout ++}, {-- retrait --}, {~~ avant ~> après ~~}), sans son auteur.' : `${n} modifications suivies sont écrites en CriticMarkup ({++ ajout ++}, {-- retrait --}, {~~ avant ~> après ~~}), sans leur auteur.`),
  comments: (n) => (n === 1 ? '1 commentaire est écrit en CriticMarkup ({== passage ==}{>> commentaire <<}), sans son auteur.' : `${n} commentaires sont écrits en CriticMarkup ({== passage ==}{>> commentaire <<}), sans leur auteur.`),
  keptSources: (n) => (n === 1 ? '1 diagramme est écrit à partir du texte Mermaid ou PlantUML gardé avec lui dans le document.' : `${n} diagrammes sont écrits à partir du texte Mermaid ou PlantUML gardé avec eux dans le document.`),
  keptChanges: (n) => (n === 1 ? '1 modification faite dans Word y est reportée.' : `${n} modifications faites dans Word y sont reportées.`),
  keptNotCarried: (n) => (n === 1 ? '1 diagramme a été modifié dans Word d’une façon que son texte gardé ne peut pas reprendre : il est lu depuis son dessin, ou écrit depuis son texte sans cette modification.' : `${n} diagrammes ont été modifiés dans Word d’une façon que leur texte gardé ne peut pas reprendre : ils sont lus depuis leur dessin, ou écrits depuis leur texte sans ces modifications.`),
  keptSetAside: (n) => (n === 1 ? '1 texte de diagramme gardé dans le document n’était pas sous la forme qu’écrit md2nativedocx : son diagramme est lu depuis le dessin.' : `${n} textes de diagramme gardés dans le document n’étaient pas sous la forme qu’écrit md2nativedocx : leurs diagrammes sont lus depuis le dessin.`),
};

const en = {
  links: (n) => (n === 1 ? '1 link kept its text without its target: only http, https, mailto and tel are kept.' : `${n} links kept their text without their target: only http, https, mailto and tel are kept.`),
  images: (n) => (n === 1 ? '1 picture became [image: …], with its alternative text.' : `${n} pictures became [image: …], with their alternative text.`),
  drawings: (n) => (n === 1 ? '1 drawing (shapes, SmartArt or chart) became [drawing: …], with its alternative text.' : `${n} drawings (shapes, SmartArt or charts) became [drawing: …], with their alternative text.`),
  looseEnds: (n) => (n === 1 ? '1 arrow or arrow label, attached to nothing in Word, is left out of its diagram.' : `${n} arrows or arrow labels, attached to nothing in Word, are left out of their diagram.`),
  tables: (n) => (n === 1 ? '1 table had a cell with a list, a nested table or code: its content is written as plain lines.' : `${n} tables had cells with a list, a nested table or code: their content is written as plain lines.`),
  headers: (n) => (n === 1 ? '1 header or footer was left out: it holds more than a line of text and a page number, or changes from one section to another.' : `${n} headers or footers were left out: they hold more than a line of text and a page number, or change from one section to another.`),
  merged: (n) => (n === 1 ? '1 table had merged cells, which Markdown does not have: each cell is written apart.' : `${n} tables had merged cells, which Markdown does not have: each cell is written apart.`),
  controls: (n) => (n === 1 ? '1 form control (check box, list or date) became the text it shows.' : `${n} form controls (check boxes, lists or dates) became the text they show.`),
  endnotes: (n) => (n === 1 ? '1 endnote became a footnote.' : `${n} endnotes became footnotes.`),
  fields: (n, names) => (n === 1 ? `1 field that Word updates (${names}) became the text it shows.` : `${n} fields that Word updates (${names}) became the text they show.`),
  calculation: 'calculation',
  objects: (n) => (n === 1 ? '1 object of another program (a worksheet, for example) was left out.' : `${n} objects of another program (a worksheet, for example) were left out.`),
  unknown: (n, names) => (n === 1 ? `1 element this version does not know (${names}) may have been left out.` : `${n} elements this version does not know (${names}) may have been left out.`),
  quote: ['“', '”', ', ', ' (', ')'],
  revisions: (n) => (n === 1 ? '1 tracked change is written as CriticMarkup ({++ added ++}, {-- deleted --}, {~~ old ~> new ~~}), without its author.' : `${n} tracked changes are written as CriticMarkup ({++ added ++}, {-- deleted --}, {~~ old ~> new ~~}), without their authors.`),
  comments: (n) => (n === 1 ? '1 comment is written as CriticMarkup ({== passage ==}{>> comment <<}), without its author.' : `${n} comments are written as CriticMarkup ({== passage ==}{>> comment <<}), without their authors.`),
  keptSources: (n) => (n === 1 ? '1 diagram is written from the Mermaid or PlantUML text kept with it in the document.' : `${n} diagrams are written from the Mermaid or PlantUML text kept with them in the document.`),
  keptChanges: (n) => (n === 1 ? '1 change made in Word is carried into that text.' : `${n} changes made in Word are carried into that text.`),
  keptNotCarried: (n) => (n === 1 ? '1 diagram was changed in Word in a way its kept text cannot take: it is read from its drawing, or written from its text without that change.' : `${n} diagrams were changed in Word in ways their kept text cannot take: they are read from their drawing, or written from their text without those changes.`),
  keptSetAside: (n) => (n === 1 ? '1 diagram text kept in the document was not in the form md2nativedocx writes: its diagram is read from the drawing.' : `${n} diagram texts kept in the document were not in the form md2nativedocx writes: their diagrams are read from the drawing.`),
};

const de = {
  links: (n) => (n === 1 ? '1 Link hat seinen Text ohne sein Ziel behalten: Nur http, https, mailto und tel bleiben erhalten.' : `${n} Links haben ihren Text ohne ihr Ziel behalten: Nur http, https, mailto und tel bleiben erhalten.`),
  images: (n) => (n === 1 ? '1 Bild wurde zu [image: …], mit seinem Alternativtext.' : `${n} Bilder wurden zu [image: …], mit ihrem Alternativtext.`),
  drawings: (n) => (n === 1 ? '1 Zeichnung (Formen, SmartArt oder Diagramm) wurde zu [drawing: …], mit ihrem Alternativtext.' : `${n} Zeichnungen (Formen, SmartArt oder Diagramme) wurden zu [drawing: …], mit ihrem Alternativtext.`),
  looseEnds: (n) => (n === 1 ? '1 Pfeil oder eine Pfeilbeschriftung, in Word mit nichts verbunden, fehlt im Diagramm.' : `${n} Pfeile oder Pfeilbeschriftungen, in Word mit nichts verbunden, fehlen in ihrem Diagramm.`),
  tables: (n) => (n === 1 ? '1 Tabelle hatte eine Zelle mit einer Liste, einer verschachtelten Tabelle oder Code: Ihr Inhalt steht als einfache Zeilen da.' : `${n} Tabellen hatten Zellen mit einer Liste, einer verschachtelten Tabelle oder Code: Ihr Inhalt steht als einfache Zeilen da.`),
  headers: (n) => (n === 1 ? '1 Kopf- oder Fußzeile wurde nicht übernommen: Sie enthält mehr als eine Textzeile und eine Seitenzahl oder ändert sich von Abschnitt zu Abschnitt.' : `${n} Kopf- oder Fußzeilen wurden nicht übernommen: Sie enthalten mehr als eine Textzeile und eine Seitenzahl oder ändern sich von Abschnitt zu Abschnitt.`),
  merged: (n) => (n === 1 ? '1 Tabelle hatte verbundene Zellen, die es in Markdown nicht gibt: Jede Zelle steht für sich.' : `${n} Tabellen hatten verbundene Zellen, die es in Markdown nicht gibt: Jede Zelle steht für sich.`),
  controls: (n) => (n === 1 ? '1 Formularfeld (Kontrollkästchen, Liste oder Datum) wurde zu dem Text, den es anzeigt.' : `${n} Formularfelder (Kontrollkästchen, Listen oder Daten) wurden zu dem Text, den sie anzeigen.`),
  endnotes: (n) => (n === 1 ? '1 Endnote wurde zu einer Fußnote.' : `${n} Endnoten wurden zu Fußnoten.`),
  fields: (n, names) => (n === 1 ? `1 Feld, das Word aktualisiert (${names}), wurde zu dem Text, den es anzeigt.` : `${n} Felder, die Word aktualisiert (${names}), wurden zu dem Text, den sie anzeigen.`),
  calculation: 'Berechnung',
  objects: (n) => (n === 1 ? '1 Objekt aus einem anderen Programm (zum Beispiel ein Arbeitsblatt) wurde nicht übernommen.' : `${n} Objekte aus einem anderen Programm (zum Beispiel ein Arbeitsblatt) wurden nicht übernommen.`),
  unknown: (n, names) => (n === 1 ? `1 Element, das diese Version nicht kennt (${names}), fehlt möglicherweise.` : `${n} Elemente, die diese Version nicht kennt (${names}), fehlen möglicherweise.`),
  quote: ['„', '“', ', ', ' (', ')'],
  revisions: (n) => (n === 1 ? '1 nachverfolgte Änderung ist als CriticMarkup geschrieben ({++ eingefügt ++}, {-- gelöscht --}, {~~ alt ~> neu ~~}), ohne ihren Autor.' : `${n} nachverfolgte Änderungen sind als CriticMarkup geschrieben ({++ eingefügt ++}, {-- gelöscht --}, {~~ alt ~> neu ~~}), ohne ihre Autoren.`),
  comments: (n) => (n === 1 ? '1 Kommentar ist als CriticMarkup geschrieben ({== Stelle ==}{>> Kommentar <<}), ohne seinen Autor.' : `${n} Kommentare sind als CriticMarkup geschrieben ({== Stelle ==}{>> Kommentar <<}), ohne ihre Autoren.`),
  keptSources: (n) => (n === 1 ? '1 Diagramm ist aus dem im Dokument mitgespeicherten Mermaid- oder PlantUML-Text geschrieben.' : `${n} Diagramme sind aus dem im Dokument mitgespeicherten Mermaid- oder PlantUML-Text geschrieben.`),
  keptChanges: (n) => (n === 1 ? '1 in Word vorgenommene Änderung ist in diesen Text übernommen.' : `${n} in Word vorgenommene Änderungen sind in diesen Text übernommen.`),
  keptNotCarried: (n) => (n === 1 ? '1 Diagramm wurde in Word so geändert, dass sein gespeicherter Text die Änderung nicht aufnehmen kann: Es wird aus der Zeichnung gelesen oder ohne diese Änderung aus seinem Text geschrieben.' : `${n} Diagramme wurden in Word so geändert, dass ihr gespeicherter Text die Änderungen nicht aufnehmen kann: Sie werden aus der Zeichnung gelesen oder ohne diese Änderungen aus ihrem Text geschrieben.`),
  keptSetAside: (n) => (n === 1 ? '1 im Dokument gespeicherter Diagrammtext hatte nicht die Form, die md2nativedocx schreibt: Sein Diagramm wird aus der Zeichnung gelesen.' : `${n} im Dokument gespeicherte Diagrammtexte hatten nicht die Form, die md2nativedocx schreibt: Ihre Diagramme werden aus der Zeichnung gelesen.`),
};

const es = {
  links: (n) => (n === 1 ? '1 vínculo conservó su texto sin su destino: solo se conservan http, https, mailto y tel.' : `${n} vínculos conservaron su texto sin su destino: solo se conservan http, https, mailto y tel.`),
  images: (n) => (n === 1 ? '1 imagen se convirtió en [image: …], con su texto alternativo.' : `${n} imágenes se convirtieron en [image: …], con su texto alternativo.`),
  drawings: (n) => (n === 1 ? '1 dibujo (formas, SmartArt o gráfico) se convirtió en [drawing: …], con su texto alternativo.' : `${n} dibujos (formas, SmartArt o gráficos) se convirtieron en [drawing: …], con su texto alternativo.`),
  looseEnds: (n) => (n === 1 ? '1 flecha o etiqueta de flecha, sin conectar a nada en Word, no se incluye en su diagrama.' : `${n} flechas o etiquetas de flecha, sin conectar a nada en Word, no se incluyen en su diagrama.`),
  tables: (n) => (n === 1 ? '1 tabla tenía una celda con una lista, una tabla anidada o código: su contenido se escribe en líneas simples.' : `${n} tablas tenían celdas con una lista, una tabla anidada o código: su contenido se escribe en líneas simples.`),
  headers: (n) => (n === 1 ? '1 encabezado o pie de página no se ha incluido: contiene algo más que una línea de texto y un número de página, o cambia de una sección a otra.' : `${n} encabezados o pies de página no se han incluido: contienen algo más que una línea de texto y un número de página, o cambian de una sección a otra.`),
  merged: (n) => (n === 1 ? '1 tabla tenía celdas combinadas, que no existen en Markdown: cada celda se escribe por separado.' : `${n} tablas tenían celdas combinadas, que no existen en Markdown: cada celda se escribe por separado.`),
  controls: (n) => (n === 1 ? '1 control de formulario (casilla, lista o fecha) se convirtió en el texto que muestra.' : `${n} controles de formulario (casillas, listas o fechas) se convirtieron en el texto que muestran.`),
  endnotes: (n) => (n === 1 ? '1 nota al final se convirtió en nota al pie.' : `${n} notas al final se convirtieron en notas al pie.`),
  fields: (n, names) => (n === 1 ? `1 campo que Word actualiza (${names}) se convirtió en el texto que muestra.` : `${n} campos que Word actualiza (${names}) se convirtieron en el texto que muestran.`),
  calculation: 'cálculo',
  objects: (n) => (n === 1 ? '1 objeto de otro programa (una hoja de cálculo, por ejemplo) no se ha incluido.' : `${n} objetos de otro programa (una hoja de cálculo, por ejemplo) no se han incluido.`),
  unknown: (n, names) => (n === 1 ? `1 elemento que esta versión no conoce (${names}) puede no haberse incluido.` : `${n} elementos que esta versión no conoce (${names}) pueden no haberse incluido.`),
  quote: ['«', '»', ', ', ' (', ')'],
  revisions: (n) => (n === 1 ? '1 cambio con seguimiento se escribe en CriticMarkup ({++ añadido ++}, {-- eliminado --}, {~~ antes ~> después ~~}), sin su autor.' : `${n} cambios con seguimiento se escriben en CriticMarkup ({++ añadido ++}, {-- eliminado --}, {~~ antes ~> después ~~}), sin sus autores.`),
  comments: (n) => (n === 1 ? '1 comentario se escribe en CriticMarkup ({== pasaje ==}{>> comentario <<}), sin su autor.' : `${n} comentarios se escriben en CriticMarkup ({== pasaje ==}{>> comentario <<}), sin sus autores.`),
  keptSources: (n) => (n === 1 ? '1 diagrama se escribe a partir del texto Mermaid o PlantUML guardado con él en el documento.' : `${n} diagramas se escriben a partir del texto Mermaid o PlantUML guardado con ellos en el documento.`),
  keptChanges: (n) => (n === 1 ? '1 cambio hecho en Word se traslada a ese texto.' : `${n} cambios hechos en Word se trasladan a ese texto.`),
  keptNotCarried: (n) => (n === 1 ? '1 diagrama se modificó en Word de una forma que su texto guardado no puede recoger: se lee desde su dibujo, o se escribe desde su texto sin ese cambio.' : `${n} diagramas se modificaron en Word de formas que su texto guardado no puede recoger: se leen desde su dibujo, o se escriben desde su texto sin esos cambios.`),
  keptSetAside: (n) => (n === 1 ? '1 texto de diagrama guardado en el documento no tenía la forma que escribe md2nativedocx: su diagrama se lee desde el dibujo.' : `${n} textos de diagrama guardados en el documento no tenían la forma que escribe md2nativedocx: sus diagramas se leen desde el dibujo.`),
};

const ru = {
  links: (n) => `Ссылки, сохранившие только текст, без адреса: ${n}. Сохраняются только http, https, mailto и tel.`,
  images: (n) => `Рисунки, ставшие [image: …] с замещающим текстом: ${n}.`,
  drawings: (n) => `Графические объекты (фигуры, SmartArt, диаграммы), ставшие [drawing: …] с замещающим текстом: ${n}.`,
  looseEnds: (n) => `Стрелки и подписи стрелок, ни к чему не присоединённые в Word и не вошедшие в схему: ${n}.`,
  tables: (n) => `Таблицы, где в ячейке был список, вложенная таблица или код (содержимое записано простыми строками): ${n}.`,
  headers: (n) => `Верхние и нижние колонтитулы, не вошедшие в текст (в них не только строка текста и номер страницы, либо они меняются от раздела к разделу): ${n}.`,
  merged: (n) => `Таблицы с объединёнными ячейками, которых нет в Markdown (каждая ячейка записана отдельно): ${n}.`,
  controls: (n) => `Элементы формы (флажок, список или дата), ставшие текстом, который они показывают: ${n}.`,
  endnotes: (n) => `Концевые сноски, ставшие обычными сносками: ${n}.`,
  fields: (n, names) => `Поля, которые обновляет Word (${names}), ставшие текстом, который они показывают: ${n}.`,
  calculation: 'вычисление',
  objects: (n) => `Объекты другой программы (например, лист Excel), не вошедшие в текст: ${n}.`,
  unknown: (n, names) => `Элементы, неизвестные этой версии (${names}) и, возможно, не вошедшие в текст: ${n}.`,
  quote: ['«', '»', ', ', ' (', ')'],
  revisions: (n) => `Записанные в CriticMarkup исправления ({++ добавлено ++}, {-- удалено --}, {~~ было ~> стало ~~}), без авторов: ${n}.`,
  comments: (n) => `Записанные в CriticMarkup примечания ({== фрагмент ==}{>> примечание <<}), без авторов: ${n}.`,
  keptSources: (n) => `Диаграммы, записанные из текста Mermaid или PlantUML, сохранённого вместе с ними в документе: ${n}.`,
  keptChanges: (n) => `Правки, сделанные в Word и перенесённые в этот текст: ${n}.`,
  keptNotCarried: (n) => `Диаграммы, изменённые в Word так, что сохранённый текст не может принять правку (прочитаны из рисунка или записаны из текста без неё): ${n}.`,
  keptSetAside: (n) => `Сохранённые в документе тексты диаграмм не в том виде, в каком их пишет md2nativedocx (диаграммы прочитаны из рисунка): ${n}.`,
};

const zh = {
  links: (n) => `${n} 个链接只保留了文字，没有保留目标：仅保留 http、https、mailto 和 tel。`,
  images: (n) => `${n} 张图片变为 [image: …]，附带其替代文字。`,
  drawings: (n) => `${n} 个绘图（形状、SmartArt 或图表）变为 [drawing: …]，附带其替代文字。`,
  looseEnds: (n) => `${n} 个箭头或箭头标签在 Word 中未连接任何形状，未写入图表。`,
  tables: (n) => `${n} 个表格的单元格中含有列表、嵌套表格或代码：其内容已写成普通的行。`,
  headers: (n) => `${n} 个页眉或页脚未保留：其内容不只是一行文字和页码，或在各节之间不同。`,
  merged: (n) => `${n} 个表格含有合并单元格，而 Markdown 没有合并单元格：每个单元格已单独写出。`,
  controls: (n) => `${n} 个表单控件（复选框、列表或日期）已变为其显示的文字。`,
  endnotes: (n) => `${n} 条尾注已变为脚注。`,
  fields: (n, names) => `${n} 个由 Word 更新的域（${names}）已变为其显示的文字。`,
  calculation: '计算',
  objects: (n) => `${n} 个其他程序的对象（例如工作表）未保留。`,
  unknown: (n, names) => `${n} 个此版本无法识别的元素（${names}）可能未保留。`,
  quote: ['“', '”', '、', '（', '）'],
  revisions: (n) => `${n} 处修订已写成 CriticMarkup（{++ 新增 ++}、{-- 删除 --}、{~~ 原文 ~> 新文 ~~}），不含作者。`,
  comments: (n) => `${n} 条批注已写成 CriticMarkup（{== 段落 ==}{>> 批注 <<}），不含作者。`,
  keptSources: (n) => `${n} 个图表根据随文档保存的 Mermaid 或 PlantUML 文本写出。`,
  keptChanges: (n) => `${n} 处在 Word 中所做的修改已并入该文本。`,
  keptNotCarried: (n) => `${n} 个图表在 Word 中的修改无法并入其保存的文本：改为从图形读取，或按原文本写出（不含该修改）。`,
  keptSetAside: (n) => `${n} 段保存在文档中的图表文本不符合 md2nativedocx 写入的格式：其图表改为从图形读取。`,
};

// A count after its label, as in the site's Arabic texts (lang/ar.mjs): Arabic has six plural forms.
const ar = {
  links: (n) => `روابط احتفظت بنصها دون وجهتها (لا يُحتفظ إلا بـ http وhttps وmailto وtel): ${n}`,
  images: (n) => `صور أصبحت [image: …] مع نصها البديل: ${n}`,
  drawings: (n) => `رسوم (أشكال أو SmartArt أو مخططات) أصبحت [drawing: …] مع نصها البديل: ${n}`,
  looseEnds: (n) => `أسهم أو تسميات أسهم غير مرتبطة بشيء في Word، تُركت خارج مخططها: ${n}`,
  tables: (n) => `جداول كانت فيها خلية بها قائمة أو جدول متداخل أو شيفرة، فكُتب محتواها أسطرًا عادية: ${n}`,
  headers: (n) => `رؤوس أو تذييلات صفحات لم تُنقل (فيها أكثر من سطر نص ورقم صفحة، أو تختلف من مقطع إلى آخر): ${n}`,
  merged: (n) => `جداول فيها خلايا مدمجة، وهي غير موجودة في Markdown، فكُتبت كل خلية على حدة: ${n}`,
  controls: (n) => `عناصر نماذج (خانة اختيار أو قائمة أو تاريخ) أصبحت النص الذي تعرضه: ${n}`,
  endnotes: (n) => `تعليقات ختامية أصبحت حواشي سفلية: ${n}`,
  fields: (n, names) => `حقول يحدّثها Word ‏(${names}) أصبحت النص الذي تعرضه: ${n}`,
  calculation: 'عملية حسابية',
  objects: (n) => `كائنات من برنامج آخر (ورقة عمل مثلًا) لم تُنقل: ${n}`,
  unknown: (n, names) => `عناصر لا يعرفها هذا الإصدار (${names}) وربما لم تُنقل: ${n}`,
  quote: ['«', '»', '، ', ' (', ')'],
  revisions: (n) => `تعديلات متعقَّبة مكتوبة بصيغة CriticMarkup ({++ إضافة ++}، {-- حذف --}، {~~ قبل ~> بعد ~~})، دون مؤلفيها: ${n}`,
  comments: (n) => `تعليقات مكتوبة بصيغة CriticMarkup ({== مقطع ==}{>> تعليق <<})، دون مؤلفيها: ${n}`,
  keptSources: (n) => `مخططات مكتوبة من نص Mermaid أو PlantUML المحفوظ معها في المستند: ${n}`,
  keptChanges: (n) => `تعديلات أُجريت في Word ونُقلت إلى ذلك النص: ${n}`,
  keptNotCarried: (n) => `مخططات عُدّلت في Word بطريقة لا يستوعبها نصها المحفوظ: تُقرأ من رسمها، أو تُكتب من نصها دون ذلك التعديل: ${n}`,
  keptSetAside: (n) => `نصوص مخططات محفوظة في المستند لم تكن بالصيغة التي يكتبها md2nativedocx: تُقرأ مخططاتها من الرسم: ${n}`,
};

/** Fields or unknown elements named in one note. */
const MAX_NAMES = 5;

/** The notes, by language. */
export const WAY_BACK_NOTES = { fr, en, de, es, ru, zh, ar };

/**
 * A note with the first places it is about, before its final stop.
 * @param {string} note @param {string[]} places @param {string[]} quote Opening and closing quotes, separator, brackets.
 */
function located(note, places, [open, close, separator, before, after]) {
  const { first, more } = firstPlaces(places);
  if (first.length === 0) return note;
  const where = `${before}${first.map((place) => `${open}${place}${close}`).join(separator)}${more ? '…' : ''}${after}`;
  return note.replace(/[.。]?$/, (stop) => `${where}${stop}`);
}

/**
 * What else Markdown has no words for (word-beyond.mjs), one note per kind: the fields together, each named.
 * @param {typeof en} texts @param {import('../../cli/src/word/word-beyond.mjs').Beyond[]} beyond @param {boolean} quoting
 */
function beyondNotes(texts, beyond, quoting) {
  const write = { merged: texts.merged, control: texts.controls, endnote: texts.endnotes, field: texts.fields, object: texts.objects, unknown: texts.unknown };
  return /** @type {Array<keyof typeof write>} */ (Object.keys(write)).flatMap((kind) => {
    const same = beyond.filter((b) => b.kind === kind);
    if (same.length === 0) return [];
    const names = same.map((b) => b.name ?? texts.calculation);
    const named = names.slice(0, MAX_NAMES).join(texts.quote[2]) + (names.length > MAX_NAMES ? '…' : '');
    const note = write[kind](same.reduce((sum, b) => sum + b.count, 0), named);
    return [quoting ? located(note, same.flatMap((b) => b.places), texts.quote) : note];
  });
}

/**
 * The notes of a way back as Markdown: one for each kind of thing it did not keep as it was in Word, none when
 * it kept everything.
 * @param {{ wayBack: typeof en }} t A language's texts, holding its notes as `wayBack`.
 * @param {{ unsafeLinks: number, images: number, drawings: number, looseEnds: number, tablesFlattened: number, revisions: number, comments: number, headersLeft?: number, keptSources?: number, keptChanges?: number, keptNotCarried?: number, keptSetAside?: number, beyond?: import('../../cli/src/word/word-beyond.mjs').Beyond[] }} report What
 *   `markdownFromWord()` counted, and for a `.docx` what bringing its kept diagram texts up to date did (ADR 0018).
 * @param {{ quoting?: boolean }} [how] `quoting: false`: without the document's words that say where something is, for a
 *   note that leaves the page.
 * @returns {string[]}
 */
export function wayBackNotes(t, report, { quoting = true } = {}) {
  return [
    ...(report.unsafeLinks ? [t.wayBack.links(report.unsafeLinks)] : []),
    ...(report.images ? [t.wayBack.images(report.images)] : []),
    ...(report.drawings ? [t.wayBack.drawings(report.drawings)] : []),
    ...(report.looseEnds ? [t.wayBack.looseEnds(report.looseEnds)] : []),
    ...(report.tablesFlattened ? [t.wayBack.tables(report.tablesFlattened)] : []),
    ...beyondNotes(t.wayBack, report.beyond ?? [], quoting),
    ...(report.headersLeft ? [t.wayBack.headers(report.headersLeft)] : []),
    ...(report.revisions ? [t.wayBack.revisions(report.revisions)] : []),
    ...(report.comments ? [t.wayBack.comments(report.comments)] : []),
    ...(report.keptSources ? [t.wayBack.keptSources(report.keptSources)] : []),
    ...(report.keptChanges ? [t.wayBack.keptChanges(report.keptChanges)] : []),
    ...(report.keptNotCarried ? [t.wayBack.keptNotCarried(report.keptNotCarried)] : []),
    ...(report.keptSetAside ? [t.wayBack.keptSetAside(report.keptSetAside)] : []),
  ];
}
