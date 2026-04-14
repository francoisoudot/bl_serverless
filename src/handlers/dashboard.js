'use strict';

const { query } = require('../salesforce/client');
const {
  topOpenDeals,
  pipelineByStage,
  opportunitiesThisQuarter,
  recentlyUpdatedOpportunities,
  wonDealsByMonth,
} = require('../salesforce/queries');
const { projectOpportunity, num, ymKey, pct } = require('../lib/format');
const { ok, fail, getQueryParam } = require('../lib/http');
const cache = require('../lib/cache');

const TTL = Number(process.env.DASHBOARD_CACHE_TTL || 300);

/**
 * GET /api/dashboard?target=1000000&limit=10
 *
 * Returns everything the UI needs in a single payload to keep the dashboard
 * snappy: KPIs, pipeline by stage, key deals, recent activity, won-deals trend.
 */
exports.handler = async (event) => {
  try {
    const target = num(getQueryParam(event, 'target', 1000000));
    const limit = parseInt(getQueryParam(event, 'limit', '10'), 10);
    const cacheKey = `dashboard:${target}:${limit}`;

    const payload = await cache.memoize(cacheKey, TTL, async () => {
      const [
        topDealsRes,
        pipelineRes,
        quarterRes,
        recentRes,
        trendRes,
      ] = await Promise.all([
        query(topOpenDeals(limit)),
        query(pipelineByStage()),
        query(opportunitiesThisQuarter()),
        query(recentlyUpdatedOpportunities(8)),
        query(wonDealsByMonth()),
      ]);

      // ---- Key deals ----
      const keyDeals = topDealsRes.records.map(projectOpportunity);

      // ---- Pipeline by stage ----
      const stages = pipelineRes.records.map((row) => ({
        stage: row.StageName,
        count: num(row.cnt),
        amount: num(row.total),
        avgProbability: Math.round(num(row.avgProb) * 10) / 10,
        weightedAmount: Math.round(num(row.total) * (num(row.avgProb) / 100)),
      }));
      const totalPipelineAmount = stages.reduce((a, s) => a + s.amount, 0);
      const totalWeighted = stages.reduce((a, s) => a + s.weightedAmount, 0);
      const totalOpenCount = stages.reduce((a, s) => a + s.count, 0);
      const stagesEnriched = stages.map((s) => ({
        ...s,
        shareOfPipeline: pct(s.amount, totalPipelineAmount),
      }));

      // ---- Quarter progress ----
      let won = 0;
      let lost = 0;
      let openAmount = 0;
      let openWeighted = 0;
      let wonCount = 0;
      let lostCount = 0;
      for (const opp of quarterRes.records) {
        const amount = num(opp.Amount);
        if (opp.IsWon) { won += amount; wonCount += 1; }
        else if (opp.IsClosed) { lost += amount; lostCount += 1; }
        else {
          openAmount += amount;
          openWeighted += amount * (num(opp.Probability) / 100);
        }
      }
      const winRate = pct(wonCount, wonCount + lostCount);
      const forecast = won + openWeighted;

      // ---- Recent activity ----
      const recent = recentRes.records.map(projectOpportunity);

      // ---- Won deals trend (last 6 months) ----
      const trend = trendRes.records.map((row) => ({
        month: ymKey(row),
        count: num(row.cnt),
        amount: num(row.total),
      }));

      // ---- KPIs ----
      const avgDealSize = keyDeals.length
        ? Math.round(keyDeals.reduce((a, d) => a + d.amount, 0) / keyDeals.length)
        : 0;

      return {
        generatedAt: new Date().toISOString(),
        currency: 'EUR',
        target,
        kpis: {
          quarterWon: won,
          quarterForecast: Math.round(forecast),
          attainment: pct(won, target),
          forecastAttainment: pct(forecast, target),
          openPipeline: openAmount,
          weightedPipeline: Math.round(openWeighted + (totalWeighted - openWeighted)),
          totalOpenCount,
          winRate,
          avgKeyDealSize: avgDealSize,
        },
        pipeline: {
          stages: stagesEnriched,
          totals: {
            count: totalOpenCount,
            amount: totalPipelineAmount,
            weightedAmount: totalWeighted,
          },
        },
        progress: {
          period: 'THIS_QUARTER',
          target,
          won,
          lost,
          openAmount,
          openWeighted: Math.round(openWeighted),
          forecast: Math.round(forecast),
          gapToTarget: Math.max(0, target - forecast),
          wonCount,
          lostCount,
          winRate,
        },
        keyDeals,
        recent,
        trend,
      };
    });

    return ok(payload, { 'Cache-Control': `private, max-age=${TTL}` });
  } catch (err) {
    return fail(err);
  }
};
