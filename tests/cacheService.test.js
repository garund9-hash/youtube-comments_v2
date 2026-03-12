'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const cacheService = require('../services/cacheService');

test('get returns null for unknown key', () => {
  assert.equal(cacheService.get('nonexistent-key-xyz'), null);
});

test('set and get round-trips a value', () => {
  const payload = { analysis: { summary: 'great' } };
  cacheService.set('vid123', payload);
  assert.deepEqual(cacheService.get('vid123'), payload);
});

test('get returns null for a different key after set', () => {
  cacheService.set('keyA', { data: 1 });
  assert.equal(cacheService.get('keyB'), null);
});

test('set overwrites existing value', () => {
  cacheService.set('overwrite', { v: 1 });
  cacheService.set('overwrite', { v: 2 });
  assert.equal(cacheService.get('overwrite').v, 2);
});
