'use strict';

const { CommentsDisabledError, VideoNotFoundError, NoCommentsError } = require('../errors');

/**
 * Extracts the plain text from a YouTube comment thread item.
 * Navigates the nested snippet structure returned by the YouTube Data API v3.
 *
 * @param {object} item - A commentThread resource from the YouTube API
 * @returns {string} The comment's display text
 */
function extractCommentText(item) {
  return item.snippet.topLevelComment.snippet.textDisplay;
}

/**
 * Factory that creates a comment service bound to a YouTube API client.
 * Accepting the client via injection makes this unit-testable.
 *
 * @param {object} youtubeClient - Authenticated googleapis YouTube v3 client
 */
function createCommentService(youtubeClient) {
  return {
    /**
     * Fetches the top 100 relevant comments for a video.
     * Times out after 8 seconds to prevent hanging connections.
     *
     * @param {string} videoId
     * @returns {Promise<string[]>} Array of comment text strings
     */
    async fetchComments(videoId) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      let ytResponse;
      try {
        ytResponse = await youtubeClient.commentThreads.list({
          part: ['snippet'],
          videoId,
          maxResults: 100,
          order: 'relevance',
          signal: controller.signal,
        });
      } catch (err) {
        const status = err.response && err.response.status;
        if (status === 403) throw new CommentsDisabledError();
        if (status === 404) throw new VideoNotFoundError();
        throw err;
      } finally {
        clearTimeout(timeoutId);
      }

      const comments = ytResponse.data.items.map(extractCommentText);

      if (comments.length === 0) throw new NoCommentsError();

      return comments;
    },
  };
}

module.exports = { createCommentService };
