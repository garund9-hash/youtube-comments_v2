'use strict';

const NodeCache = require('node-cache');

// TTL: 1 hour
const cache = new NodeCache({
  stdTTL: 3600,
  maxKeys: 500, // cap memory; evicts entries when limit is reached
});

const cacheService = {
  get(key) {
    const value = cache.get(key);
    return value !== undefined ? value : null; // NodeCache returns undefined on miss; normalize to null
  },

  set(key, value) {
    cache.set(key, value);
  },
};

module.exports = cacheService;
