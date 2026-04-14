'use strict';

/**
 * Helpers for building API Gateway / HTTP API responses.
 */

const DEFAULT_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  'Access-Control-Allow-Methods': 'GET,OPTIONS',
};

function ok(body, extraHeaders = {}) {
  return {
    statusCode: 200,
    headers: { ...DEFAULT_HEADERS, ...extraHeaders },
    body: JSON.stringify(body),
  };
}

function html(body, extraHeaders = {}) {
  return {
    statusCode: 200,
    headers: {
      ...DEFAULT_HEADERS,
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=60',
      ...extraHeaders,
    },
    body,
  };
}

function fail(err, statusCode = 500) {
  const message = err && err.message ? err.message : String(err);
  // eslint-disable-next-line no-console
  console.error('[handler error]', message, err && err.stack);
  return {
    statusCode,
    headers: DEFAULT_HEADERS,
    body: JSON.stringify({
      error: message,
      code: (err && err.errorCode) || 'INTERNAL_ERROR',
    }),
  };
}

function getQueryParam(event, name, fallback) {
  const qs = (event && event.queryStringParameters) || {};
  return qs[name] !== undefined ? qs[name] : fallback;
}

module.exports = { ok, html, fail, getQueryParam };
