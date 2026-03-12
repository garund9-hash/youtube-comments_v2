'use strict';

class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
  }
}

class ValidationError extends AppError {
  constructor(message) {
    super(message, 400);
  }
}

class CommentsFetchError extends AppError {
  constructor(message) {
    super(message, 500);
  }
}

class CommentsDisabledError extends CommentsFetchError {
  constructor() {
    super('Comments are disabled for this video, or the video is private.');
    this.statusCode = 403;
  }
}

class VideoNotFoundError extends CommentsFetchError {
  constructor() {
    super('Video not found. Please verify the URL.');
    this.statusCode = 404;
  }
}

class NoCommentsError extends CommentsFetchError {
  constructor() {
    super('No comments found for this video.');
    this.statusCode = 404;
  }
}

module.exports = {
  AppError,
  ValidationError,
  CommentsFetchError,
  CommentsDisabledError,
  VideoNotFoundError,
  NoCommentsError,
};
