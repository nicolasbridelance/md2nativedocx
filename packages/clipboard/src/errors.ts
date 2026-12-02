/** The drawing fragment could not be turned into clipboard HTML (malformed or disallowed input). */
export class ClipboardConversionError extends Error {
  override readonly name = 'ClipboardConversionError';
}
