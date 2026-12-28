import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withInlineMarks, withoutSpareSelectors } from '../src/word/word-inlines.mjs';

const str = (c) => ({ t: 'Str', c });
const raw = (c) => ({ t: 'RawInline', c: ['gfm', c] });

test('underlined text and small capitals are written as spans, their formatting kept', () => {
  const bold = { t: 'Strong', c: [str('b')] };
  assert.deepEqual(withInlineMarks([{ t: 'Underline', c: [str('a'), bold] }]), [raw('['), str('a'), bold, raw(']{.underline}')]);
  assert.deepEqual(withInlineMarks({ t: 'Para', c: [{ t: 'SmallCaps', c: [str('Ab')] }] }), { t: 'Para', c: [raw('['), str('Ab'), raw(']{.smallcaps}')] });
});

test('the underline of a link, or of spaces alone, is not text to mark', () => {
  const link = (inlines) => ({ t: 'Link', c: [['', [], []], inlines, ['https://a.b', '']] });
  assert.deepEqual(withInlineMarks([link([{ t: 'Underline', c: [str('a')] }])]), [link([str('a')])]);
  assert.deepEqual(withInlineMarks([{ t: 'Underline', c: [{ t: 'Space' }, str('\u00a0')] }]), [{ t: 'Space' }, str('\u00a0')]);
});

test('a superscript is marked only when Unicode has no characters for it', () => {
  const sup = (...c) => ({ t: 'Superscript', c });
  assert.deepEqual(withInlineMarks([sup(str('er'))]), [raw('^'), str('er'), raw('^')]);
  for (const left of [sup(str('-2')), sup(str('a'), { t: 'Space' }, str('b'))]) assert.deepEqual(withInlineMarks([left]), [left]);
});

test('the emoji selector goes only where it changes nothing', () => {
  assert.equal(withoutSpareSelectors('\u2705\uFE0F \u26A0\uFE0F \u2764\uFE0F 1\uFE0F\u20E3'), '\u2705 \u26A0\uFE0F \u2764\uFE0F 1\uFE0F\u20E3');
});
