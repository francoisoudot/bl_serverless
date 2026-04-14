'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  num,
  projectOpportunity,
  ymKey,
  pct,
} = require('../src/lib/format');

test('num coerces nullish and invalid to 0', () => {
  assert.equal(num(null), 0);
  assert.equal(num(undefined), 0);
  assert.equal(num('not-a-number'), 0);
  assert.equal(num('42.5'), 42.5);
  assert.equal(num(7), 7);
});

test('pct returns 0 when total is 0 and rounds to 1 decimal', () => {
  assert.equal(pct(0, 0), 0);
  assert.equal(pct(1, 3), 33.3);
  assert.equal(pct(2, 4), 50);
});

test('ymKey produces zero-padded YYYY-MM', () => {
  assert.equal(ymKey({ yr: 2026, mo: 4 }), '2026-04');
  assert.equal(ymKey({ yr: 2025, mo: 12 }), '2025-12');
});

test('projectOpportunity normalizes nested fields and weights amount', () => {
  const opp = {
    Id: '0061x000001abc',
    Name: 'Acme Renewal',
    Account: { Name: 'Acme' },
    Owner: { Name: 'F. Oudot' },
    Amount: 100000,
    StageName: 'Negotiation',
    Probability: 60,
    CloseDate: '2026-06-30',
    IsClosed: false,
    IsWon: false,
  };
  const projected = projectOpportunity(opp);
  assert.equal(projected.account, 'Acme');
  assert.equal(projected.owner, 'F. Oudot');
  assert.equal(projected.amount, 100000);
  assert.equal(projected.weightedAmount, 60000);
  assert.equal(projected.isClosed, false);
});

test('projectOpportunity tolerates missing Account/Owner', () => {
  const projected = projectOpportunity({
    Id: 'x', Name: 'Solo', Amount: null, Probability: null,
  });
  assert.equal(projected.account, null);
  assert.equal(projected.owner, null);
  assert.equal(projected.amount, 0);
  assert.equal(projected.weightedAmount, 0);
});
