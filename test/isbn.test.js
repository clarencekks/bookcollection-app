import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeIsbn } from '../src/isbn.js';

test('ISBN-10 and ISBN-13 address the same edition', () => {
  assert.equal(normalizeIsbn('0-14-032872-6'), '9780140328721');
  assert.equal(normalizeIsbn(' 978 0 14 032872 1 '), '9780140328721');
  assert.equal(normalizeIsbn('0-8044-2957-x'), '9780804429573');
});

test('invalid checksums, text and non-ISBN EAN codes are rejected', () => {
  for (const input of ['9780140328720', '0140328725', '4006381333931', 'garbage', '']) {
    assert.equal(normalizeIsbn(input), null);
  }
});
