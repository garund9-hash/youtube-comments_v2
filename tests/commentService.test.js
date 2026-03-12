'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createCommentService } = require('../services/commentService');
const { CommentsDisabledError, VideoNotFoundError, NoCommentsError } = require('../errors');

function makeItem(text) {
  return { snippet: { topLevelComment: { snippet: { textDisplay: text } } } };
}

function makeMockYouTube(items) {
  return {
    commentThreads: {
      list: async () => ({ data: { items } }),
    },
  };
}

function makeMockYouTubeError(status) {
  return {
    commentThreads: {
      list: async () => {
        throw Object.assign(new Error('API error'), { response: { status } });
      },
    },
  };
}

test('happy path returns array of comment text strings', async () => {
  const mock = makeMockYouTube([makeItem('Hello'), makeItem('World')]);
  const service = createCommentService(mock);
  const result = await service.fetchComments('dQw4w9WgXcQ');
  assert.deepEqual(result, ['Hello', 'World']);
});

test('throws NoCommentsError when items array is empty', async () => {
  const mock = makeMockYouTube([]);
  const service = createCommentService(mock);
  await assert.rejects(() => service.fetchComments('dQw4w9WgXcQ'), NoCommentsError);
});

test('throws CommentsDisabledError on YouTube 403', async () => {
  const service = createCommentService(makeMockYouTubeError(403));
  await assert.rejects(() => service.fetchComments('dQw4w9WgXcQ'), CommentsDisabledError);
});

test('throws VideoNotFoundError on YouTube 404', async () => {
  const service = createCommentService(makeMockYouTubeError(404));
  await assert.rejects(() => service.fetchComments('dQw4w9WgXcQ'), VideoNotFoundError);
});

test('re-throws unknown errors unchanged', async () => {
  const originalError = new Error('network failure');
  const mock = {
    commentThreads: {
      list: async () => { throw originalError; },
    },
  };
  const service = createCommentService(mock);
  await assert.rejects(
    () => service.fetchComments('dQw4w9WgXcQ'),
    (err) => err === originalError,
  );
});
