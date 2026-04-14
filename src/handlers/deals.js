'use strict';

const { query } = require('../salesforce/client');
const { topOpenDeals } = require('../salesforce/queries');
const { projectOpportunity } = require('../lib/format');
const { ok, fail, getQueryParam } = require('../lib/http');
const cache = require('../lib/cache');

const TTL = Number(process.env.DASHBOARD_CACHE_TTL || 300);

/**
 * GET /api/deals?limit=10
 *
 * Returns the top open opportunities by amount.
 */
exports.handler = async (event) => {
  try {
    const limit = parseInt(getQueryParam(event, 'limit', '10'), 10);
    const cacheKey = `deals:top:${limit}`;

    const deals = await cache.memoize(cacheKey, TTL, async () => {
      const result = await query(topOpenDeals(limit));
      return result.records.map(projectOpportunity);
    });

    return ok({
      count: deals.length,
      deals,
    });
  } catch (err) {
    return fail(err);
  }
};
