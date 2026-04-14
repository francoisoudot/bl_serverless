'use strict';

const { query } = require('../salesforce/client');
const { pipelineByStage } = require('../salesforce/queries');
const { num, pct } = require('../lib/format');
const { ok, fail } = require('../lib/http');
const cache = require('../lib/cache');

const TTL = Number(process.env.DASHBOARD_CACHE_TTL || 300);

/**
 * GET /api/pipeline
 *
 * Returns the open pipeline aggregated by stage with weighted forecast.
 */
exports.handler = async () => {
  try {
    const payload = await cache.memoize('pipeline:by-stage', TTL, async () => {
      const result = await query(pipelineByStage());
      const stages = result.records.map((row) => ({
        stage: row.StageName,
        count: num(row.cnt),
        amount: num(row.total),
        avgProbability: Math.round(num(row.avgProb) * 10) / 10,
        weightedAmount: Math.round(num(row.total) * (num(row.avgProb) / 100)),
      }));

      const totalAmount = stages.reduce((acc, s) => acc + s.amount, 0);
      const totalWeighted = stages.reduce((acc, s) => acc + s.weightedAmount, 0);
      const totalCount = stages.reduce((acc, s) => acc + s.count, 0);

      return {
        stages: stages.map((s) => ({
          ...s,
          shareOfPipeline: pct(s.amount, totalAmount),
        })),
        totals: {
          count: totalCount,
          amount: totalAmount,
          weightedAmount: totalWeighted,
        },
      };
    });

    return ok(payload);
  } catch (err) {
    return fail(err);
  }
};
