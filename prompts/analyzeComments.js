'use strict';

/**
 * Builds the OpenAI prompt for comment analysis.
 * Isolated here so the schema can evolve independently of the HTTP layer.
 *
 * @param {string[]} comments - Array of raw comment strings
 * @returns {string} Prompt string ready to send to the AI model
 */
function buildAnalyzePrompt(comments) {
  const commentsText = '- ' + comments.join('\n- ');
  return `You are a helpful assistant analyzing YouTube comments.
Below are some comments from a YouTube video:

${commentsText}

Please analyze these comments and provide a JSON response with the following structure:
{
  "summary": "A brief overall summary of the audience reaction",
  "sentiment": {
    "positive": <percentage 0-100>,
    "neutral": <percentage 0-100>,
    "negative": <percentage 0-100>
  },
  "keyTopics": [
    "topic 1", "topic 2", "topic 3"
  ],
  "representativeComments": [
    { "text": "Exact text of a representative comment from the list", "sentiment": "positive or negative or neutral" }
  ]
}
Do not include markdown or formatting, just plain JSON string. Ensure you include exactly 3 representative comments that show distinct viewpoints.`;
}

module.exports = { buildAnalyzePrompt };
