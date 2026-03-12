'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createAnalysisService, OpenAIAnalyzer } = require('../services/analysisService');

// ── createAnalysisService (strategy delegation) ───────────────────────────────

test('delegates analyze() call to the injected analyzer', async () => {
  const expectedResult = { summary: 'great', sentiment: {} };
  const mockAnalyzer = { analyze: async () => expectedResult };
  const service = createAnalysisService(mockAnalyzer);
  const result = await service.analyze(['comment 1']);
  assert.deepEqual(result, expectedResult);
});

test('propagates errors thrown by the analyzer', async () => {
  const mockAnalyzer = { analyze: async () => { throw new Error('AI down'); } };
  const service = createAnalysisService(mockAnalyzer);
  await assert.rejects(() => service.analyze(['comment']), /AI down/);
});

test('passes the comments array through to the analyzer unchanged', async () => {
  let received;
  const mockAnalyzer = {
    analyze: async (comments) => { received = comments; return {}; },
  };
  const service = createAnalysisService(mockAnalyzer);
  const input = ['c1', 'c2'];
  await service.analyze(input);
  assert.deepEqual(received, input);
});

// ── OpenAIAnalyzer ────────────────────────────────────────────────────────────

function makeOpenAIClient(responseContent) {
  return {
    chat: {
      completions: {
        create: async () => ({
          choices: [{ message: { content: responseContent } }],
        }),
      },
    },
  };
}

test('OpenAIAnalyzer parses and returns JSON from the API response', async () => {
  const expected = { summary: 'nice', sentiment: { positive: 80, neutral: 10, negative: 10 } };
  const client = makeOpenAIClient(JSON.stringify(expected));
  const analyzer = new OpenAIAnalyzer(client);
  const result = await analyzer.analyze(['test comment']);
  assert.deepEqual(result, expected);
});

test('OpenAIAnalyzer throws SyntaxError when API returns malformed JSON', async () => {
  const client = makeOpenAIClient('this is not json');
  const analyzer = new OpenAIAnalyzer(client);
  await assert.rejects(() => analyzer.analyze(['test']), SyntaxError);
});

test('OpenAIAnalyzer uses the model passed to constructor', async () => {
  let usedModel;
  const client = {
    chat: {
      completions: {
        create: async (opts) => {
          usedModel = opts.model;
          return { choices: [{ message: { content: '{}' } }] };
        },
      },
    },
  };
  const analyzer = new OpenAIAnalyzer(client, 'gpt-4-turbo');
  await analyzer.analyze(['test']);
  assert.equal(usedModel, 'gpt-4-turbo');
});

test('OpenAIAnalyzer defaults to gpt-4o model', async () => {
  let usedModel;
  const client = {
    chat: {
      completions: {
        create: async (opts) => {
          usedModel = opts.model;
          return { choices: [{ message: { content: '{}' } }] };
        },
      },
    },
  };
  const analyzer = new OpenAIAnalyzer(client);
  await analyzer.analyze(['test']);
  assert.equal(usedModel, 'gpt-4o');
});
