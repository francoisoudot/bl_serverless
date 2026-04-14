'use strict';

/**
 * Centralized SOQL queries used by the dashboard.
 *
 * These queries target the standard Opportunity object and assume the standard
 * Salesforce sales pipeline. Adapt the field list to your org's customizations
 * if needed.
 */

const OPP_FIELDS = [
  'Id',
  'Name',
  'Account.Name',
  'Owner.Name',
  'Amount',
  'StageName',
  'Probability',
  'CloseDate',
  'CreatedDate',
  'LastModifiedDate',
  'IsClosed',
  'IsWon',
  'NextStep',
  'LeadSource',
  'Type',
];

const CLOSED_LOST_STAGE = 'Closed Lost';
const CLOSED_WON_STAGE = 'Closed Won';

/** Top open deals ordered by amount desc. */
function topOpenDeals(limit = 10) {
  const safeLimit = Math.max(1, Math.min(parseInt(limit, 10) || 10, 100));
  return `
    SELECT ${OPP_FIELDS.join(', ')}
    FROM Opportunity
    WHERE IsClosed = false AND Amount != null
    ORDER BY Amount DESC NULLS LAST
    LIMIT ${safeLimit}
  `;
}

/** Pipeline aggregated by stage. */
function pipelineByStage() {
  return `
    SELECT StageName,
           COUNT(Id) cnt,
           SUM(Amount) total,
           AVG(Probability) avgProb
    FROM Opportunity
    WHERE IsClosed = false
    GROUP BY StageName
    ORDER BY SUM(Amount) DESC NULLS LAST
  `;
}

/** Opportunities closing this quarter (open + closed) for progress vs target. */
function opportunitiesThisQuarter() {
  return `
    SELECT Id, Name, Amount, StageName, IsClosed, IsWon, CloseDate, Probability,
           Account.Name, Owner.Name
    FROM Opportunity
    WHERE CloseDate = THIS_QUARTER
    ORDER BY CloseDate ASC
  `;
}

/** Opportunities closing in current fiscal year. */
function opportunitiesThisFiscalYear() {
  return `
    SELECT Id, Name, Amount, StageName, IsClosed, IsWon, CloseDate, Probability
    FROM Opportunity
    WHERE CloseDate = THIS_FISCAL_YEAR
  `;
}

/** Recently modified opportunities for "Recent activity". */
function recentlyUpdatedOpportunities(limit = 8) {
  const safeLimit = Math.max(1, Math.min(parseInt(limit, 10) || 8, 50));
  return `
    SELECT Id, Name, Account.Name, Owner.Name, Amount, StageName, Probability,
           CloseDate, LastModifiedDate
    FROM Opportunity
    WHERE LastModifiedDate = LAST_N_DAYS:14
    ORDER BY LastModifiedDate DESC
    LIMIT ${safeLimit}
  `;
}

/** Won deals for trend (last 6 months). */
function wonDealsByMonth() {
  return `
    SELECT CALENDAR_YEAR(CloseDate) yr,
           CALENDAR_MONTH(CloseDate) mo,
           COUNT(Id) cnt,
           SUM(Amount) total
    FROM Opportunity
    WHERE IsWon = true AND CloseDate = LAST_N_MONTHS:6
    GROUP BY CALENDAR_YEAR(CloseDate), CALENDAR_MONTH(CloseDate)
    ORDER BY CALENDAR_YEAR(CloseDate), CALENDAR_MONTH(CloseDate)
  `;
}

module.exports = {
  OPP_FIELDS,
  CLOSED_LOST_STAGE,
  CLOSED_WON_STAGE,
  topOpenDeals,
  pipelineByStage,
  opportunitiesThisQuarter,
  opportunitiesThisFiscalYear,
  recentlyUpdatedOpportunities,
  wonDealsByMonth,
};
