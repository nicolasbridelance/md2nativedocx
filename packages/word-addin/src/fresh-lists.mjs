/**
 * Pandoc gives its lists the same identity (`w:nsid`) in every document it writes, and Word takes two lists of one
 * identity for the same list: the numbers of a second paste went on from the first one's (3, 4, 5…), whatever its own
 * start (seen in Word, 2026-12-29). Each insertion therefore gets identities of its own.
 * @param {string} numberingXml `word/numbering.xml`.
 * @param {() => number} [random] From 0 to 1, for tests.
 */
export function withFreshLists(numberingXml, random = Math.random) {
  // Eight hexadecimal digits (ST_LongHexNumber), as Word writes them.
  const identity = () => Math.floor(random() * 0xffffffff).toString(16).toUpperCase().padStart(8, '0');
  return numberingXml.replace(/(<w:nsid\s+w:val=")[^"]*(")/g, (_, before, after) => before + identity() + after);
}
