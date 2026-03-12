'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  AppError,
  ValidationError,
  CommentsFetchError,
  CommentsDisabledError,
  VideoNotFoundError,
  NoCommentsError,
} = require('../errors');

test('AppError sets message, statusCode, and name', () => {
  const err = new AppError('oops', 422);
  assert.equal(err.message, 'oops');
  assert.equal(err.statusCode, 422);
  assert.equal(err.name, 'AppError');
  assert.ok(err instanceof Error);
});

test('AppError defaults to statusCode 500', () => {
  const err = new AppError('server error');
  assert.equal(err.statusCode, 500);
});

test('ValidationError has statusCode 400 and extends AppError', () => {
  const err = new ValidationError('bad input');
  assert.equal(err.statusCode, 400);
  assert.ok(err instanceof AppError);
  assert.ok(err instanceof Error);
});

test('CommentsDisabledError has statusCode 403 and correct message', () => {
  const err = new CommentsDisabledError();
  assert.equal(err.statusCode, 403);
  assert.ok(err.message.includes('disabled'));
  assert.ok(err instanceof CommentsFetchError);
  assert.ok(err instanceof AppError);
});

test('VideoNotFoundError has statusCode 404', () => {
  const err = new VideoNotFoundError();
  assert.equal(err.statusCode, 404);
  assert.ok(err instanceof CommentsFetchError);
});

test('NoCommentsError has statusCode 404', () => {
  const err = new NoCommentsError();
  assert.equal(err.statusCode, 404);
  assert.ok(err instanceof CommentsFetchError);
});
