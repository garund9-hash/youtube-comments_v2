'use strict';

const { ValidationError } = require('../errors');

const YOUTUBE_VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

function validateVideoId(id) {
  if (!id || !YOUTUBE_VIDEO_ID_REGEX.test(id)) {
    throw new ValidationError('Invalid or missing videoId. Must be an 11-character YouTube video ID.');
  }
}

module.exports = { validateVideoId };
