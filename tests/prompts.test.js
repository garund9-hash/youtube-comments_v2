'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildAnalyzePrompt } = require('../prompts/analyzeComments');

test('formats multiple comments with leading bullet per line', () => {
  const prompt = buildAnalyzePrompt(['Great video!', 'Loved it']);
  assert.ok(prompt.includes('- Great video!\n- Loved it'));
});

test('formats a single comment with one leading bullet', () => {
  const prompt = buildAnalyzePrompt(['Only one']);
  assert.ok(prompt.includes('- Only one'));
  // No second bullet should follow the single comment line
  assert.ok(!prompt.includes('- Only one\n- '));
});

test('includes JSON schema structure in prompt', () => {
  const prompt = buildAnalyzePrompt(['test']);
  assert.ok(prompt.includes('"summary"'));
  assert.ok(prompt.includes('"sentiment"'));
  assert.ok(prompt.includes('"keyTopics"'));
  assert.ok(prompt.includes('"representativeComments"'));
});

test('preserves special characters in comments literally', () => {
  const tricky = 'Has `backtick` and ${template}';
  const prompt = buildAnalyzePrompt([tricky]);
  assert.ok(prompt.includes(tricky));
});

test('includes all comments when given many', () => {
  const comments = Array.from({ length: 10 }, (_, i) => `Comment ${i}`);
  const prompt = buildAnalyzePrompt(comments);
  comments.forEach(c => assert.ok(prompt.includes(c)));
});
