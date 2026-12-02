import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ODT_DRAWING_EXTENT } from '../src/engine.mjs';
import { resolveMaxDrawingExtentEmu } from '../../cli/src/referenceDocBuilder.mjs';

test('a .odt diagram gets the same room as in the CLI (A4, the bundled reference.odt)', () => {
  assert.deepEqual({ ...ODT_DRAWING_EXTENT }, resolveMaxDrawingExtentEmu({ pageSize: 'A4' }));
});
