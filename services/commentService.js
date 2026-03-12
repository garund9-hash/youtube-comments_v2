'use strict';

const { CommentsDisabledError, VideoNotFoundError, NoCommentsError } = require('../errors');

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
     *
     * @param {string} videoId
     * @returns {Promise<string[]>} Array of comment text strings
     */
    async fetch(videoId) {
      let response;
      try {
        response = await youtubeClient.commentThreads.list({
          part: ['snippet'],
          videoId,
          maxResults: 100,
          order: 'relevance',
        });
      } catch (err) {
        const status = err.response && err.response.status;
        if (status === 403) throw new CommentsDisabledError();
        if (status === 404) throw new VideoNotFoundError();
        throw err;
      }

      const comments = response.data.items.map(
        item => item.snippet.topLevelComment.snippet.textDisplay
      );

      if (comments.length === 0) throw new NoCommentsError();

      return comments;
    },
  };
}

module.exports = { createCommentService };
