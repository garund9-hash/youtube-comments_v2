'use strict';

const NodeCache = require('node-cache');

// TTL: 1 hour
const cache = new NodeCache({ stdTTL: 3600 });

const cacheService = {
  get(key) {
    return cache.get(key) || null; // NodeCache returns undefined on miss; normalize to null
  },

  set(key, value) {
    cache.set(key, value);
  },
};

module.exports = cacheService;
