'use strict';

const { query } = require('../salesforce/client');
const {
  opportunitiesThisQuarter,
  wonDealsByMonth,
} = require('../salesforce/queries');
const { num, ymKey, pct } = require('../lib/format');
const { ok, fail, getQueryParam } = require('../lib/http');
const cache = require('../lib/cache');

const TTL = Number(process.env.DASHBOARD_CACHE_TTL || 300);

/**
 * GET /api/progress?target=1000000
 *
 * Returns progress vs target for the current quarter, plus 6-month trend.
 *
 * The "target" query parameter (in account currency) lets you override the
 * default quota client-side without changing Salesforce data.
 */
exports.handler = async (event) => {
  try {
    const target = num(getQueryParam(event, 'target', 1000000));

    const payload = await cache.memoize(`progress:${target}`, TTL, async () => {
      const [quarterRes, trendRes] = await Promise.all([
        query(opportunitiesThisQuarter()),
        query(wonDealsByMonth()),
      ]);

      let won = 0;
      let lost = 0;
      let openWeighted = 0;
      let openAmount = 0;

      for (const opp of quarterRes.records) {
        const amount = num(opp.Amount);
        if (opp.IsWon) {
          won += amount;
        } else if (opp.IsClosed) {
          lost += amount;
        } else {
          openAmount += amount;
          openWeighted += amount * (num(opp.Probability) / 100);
        }
      }

      const trend = trendRes.records.map((row) => ({
        month: ymKey(row),
        count: num(row.cnt),
        amount: num(row.total),
      }));

      const forecast = won + openWeighted;

      return {
        period: 'THIS_QUARTER',
        target,
        won,
        lost,
        openAmount,
        openWeighted: Math.round(openWeighted),
        forecast: Math.round(forecast),
        attainment: pct(won, target),
        forecastAttainment: pct(forecast, target),
        gapToTarget: Math.max(0, target - forecast),
        trend,
      };
    });

    return ok(payload);
  } catch (err) {
    return fail(err);
  }
};
