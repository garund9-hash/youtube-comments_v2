'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateVideoId } = require('../validators/videoId');
const { ValidationError } = require('../errors');

test('accepts a valid 11-char alphanumeric ID', () => {
  assert.doesNotThrow(() => validateVideoId('dQw4w9WgXcQ'));
});

test('accepts IDs with hyphen and underscore', () => {
  assert.doesNotThrow(() => validateVideoId('dQw4w9WgXc-'));
  assert.doesNotThrow(() => validateVideoId('dQw4w9WgXc_'));
});

test('throws ValidationError for undefined', () => {
  assert.throws(() => validateVideoId(undefined), ValidationError);
});

test('throws ValidationError for null', () => {
  assert.throws(() => validateVideoId(null), ValidationError);
});

test('throws ValidationError for empty string', () => {
  assert.throws(() => validateVideoId(''), ValidationError);
});

test('throws ValidationError for ID shorter than 11 chars', () => {
  assert.throws(() => validateVideoId('short'), ValidationError);
});

test('throws ValidationError for ID longer than 11 chars', () => {
  assert.throws(() => validateVideoId('toolongstring12'), ValidationError);
});

test('throws ValidationError for special characters', () => {
  assert.throws(() => validateVideoId('invalid!@#$%'), ValidationError);
});

test('throws ValidationError for 11-char ID with disallowed char', () => {
  assert.throws(() => validateVideoId('dQw4w9WgXc!'), ValidationError);
});
