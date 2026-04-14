'use strict';

/**
 * Lightweight transformation helpers used across handlers.
 */

function num(value) {
  if (value === null || value === undefined) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function nestedAccount(opp) {
  return (opp.Account && opp.Account.Name) || null;
}

function nestedOwner(opp) {
  return (opp.Owner && opp.Owner.Name) || null;
}

/**
 * Project a raw Salesforce Opportunity into a normalized shape used by the UI.
 */
function projectOpportunity(opp) {
  return {
    id: opp.Id,
    name: opp.Name,
    account: nestedAccount(opp),
    owner: nestedOwner(opp),
    amount: num(opp.Amount),
    stage: opp.StageName,
    probability: num(opp.Probability),
    weightedAmount: Math.round(num(opp.Amount) * (num(opp.Probability) / 100)),
    closeDate: opp.CloseDate || null,
    isClosed: Boolean(opp.IsClosed),
    isWon: Boolean(opp.IsWon),
    nextStep: opp.NextStep || null,
    leadSource: opp.LeadSource || null,
    type: opp.Type || null,
    lastModified: opp.LastModifiedDate || null,
  };
}

/**
 * Build a YYYY-MM key from a CALENDAR_YEAR/CALENDAR_MONTH aggregate row.
 */
function ymKey(row) {
  const year = num(row.yr);
  const month = String(num(row.mo)).padStart(2, '0');
  return `${year}-${month}`;
}

function pct(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 1000) / 10;
}

module.exports = {
  num,
  nestedAccount,
  nestedOwner,
  projectOpportunity,
  ymKey,
  pct,
};
