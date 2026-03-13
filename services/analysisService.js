'use strict';

const { buildAnalyzePrompt } = require('../prompts/analyzeComments');

/**
 * Strategy interface for AI analyzers.
 * Any analyzer must implement: analyze(comments: string[]) → Promise<AnalysisResult>
 */

/**
 * OpenAI implementation of the analyzer strategy.
 * Swap this for GeminiAnalyzer (or any other) without touching the route.
 */
class OpenAIAnalyzer {
  /**
   * @param {import('openai').default} openaiClient - Authenticated OpenAI client
   * @param {string} [model='gpt-4o']
   */
  constructor(openaiClient, model = 'gpt-4o') {
    this.openai = openaiClient;
    this.model = model;
  }

  async analyze(comments) {
    const prompt = buildAnalyzePrompt(comments);
    const completion = await this.openai.chat.completions.create(
      {
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
      },
      { timeout: 30000 },
    );
    return JSON.parse(completion.choices[0].message.content);
  }
}

/**
 * Factory that creates the analysis service using an injected analyzer strategy.
 *
 * @param {object} analyzer - Object with analyze(comments) method
 */
function createAnalysisService(analyzer) {
  return {
    /**
     * @param {string[]} comments
     * @returns {Promise<object>} Parsed analysis result
     */
    async analyze(comments) {
      return analyzer.analyze(comments);
    },
  };
}

module.exports = { OpenAIAnalyzer, createAnalysisService };
