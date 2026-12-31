/**
 * An id for a box added in Word, from its text.
 * @param {string} text @param {Set<string>} taken The ids in use; the new one joins them.
 */
export function newId(text, taken) {
  const words = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const base = words.slice(0, 3).join('_') || 'box';
  // Never a word of Mermaid's or PlantUML's by itself, nor an id like the ones the readers make up.
  const safe = /^(?:end|style|class|click|graph|subgraph|flowchart|direction|default|call|href|state|note|entity|namespace|title|[ox]|n\d+|\d.*)$/.test(base) ? `box_${base}` : base;
  let id = safe;
  for (let n = 2; taken.has(id); n++) id = `${safe}_${n}`;
  taken.add(id);
  return id;
}
