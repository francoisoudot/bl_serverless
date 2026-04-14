'use strict';

const jsforce = require('jsforce');

/**
 * Salesforce client wrapper.
 *
 * - Reuses a single connection across warm Lambda invocations.
 * - Re-authenticates automatically when the access token expires or is invalid.
 * - Supports both the SOAP login (username + password + security token) and the
 *   OAuth 2.0 client credentials flow (connected app).
 */

let cachedConnection = null;
let cachedConnectionExpiresAt = 0;

const CONNECTION_TTL_MS = 25 * 60 * 1000; // 25 min - well under the 2h SF default

function readConfig() {
  return {
    loginUrl: process.env.SF_LOGIN_URL || 'https://login.salesforce.com',
    username: process.env.SF_USERNAME,
    password: process.env.SF_PASSWORD,
    securityToken: process.env.SF_SECURITY_TOKEN || '',
    clientId: process.env.SF_CLIENT_ID,
    clientSecret: process.env.SF_CLIENT_SECRET,
    apiVersion: process.env.SF_API_VERSION || '59.0',
  };
}

async function authenticate(conn, config) {
  // Prefer OAuth 2.0 client credentials when a connected app is configured.
  if (config.clientId && config.clientSecret && !config.username) {
    const tokenUrl = `${config.loginUrl.replace(/\/$/, '')}/services/oauth2/token`;
    const params = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: config.clientId,
      client_secret: config.clientSecret,
    });
    const res = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Salesforce OAuth failed (${res.status}): ${text}`);
    }
    const json = await res.json();
    conn.initialize({
      instanceUrl: json.instance_url,
      accessToken: json.access_token,
      version: config.apiVersion,
    });
    return;
  }

  if (!config.username || !config.password) {
    throw new Error(
      'Missing Salesforce credentials. Set SF_USERNAME / SF_PASSWORD (+ SF_SECURITY_TOKEN), '
      + 'or SF_CLIENT_ID / SF_CLIENT_SECRET for OAuth client credentials.',
    );
  }

  await conn.login(config.username, `${config.password}${config.securityToken}`);
}

async function getConnection() {
  const now = Date.now();
  if (cachedConnection && now < cachedConnectionExpiresAt) {
    return cachedConnection;
  }

  const config = readConfig();
  const conn = new jsforce.Connection({
    loginUrl: config.loginUrl,
    version: config.apiVersion,
  });

  await authenticate(conn, config);

  cachedConnection = conn;
  cachedConnectionExpiresAt = now + CONNECTION_TTL_MS;
  return conn;
}

/**
 * Run a SOQL query, transparently re-authenticating once on INVALID_SESSION_ID.
 */
async function query(soql) {
  let conn = await getConnection();
  try {
    return await conn.query(soql);
  } catch (err) {
    if (err && (err.errorCode === 'INVALID_SESSION_ID' || err.name === 'invalid_grant')) {
      cachedConnection = null;
      conn = await getConnection();
      return conn.query(soql);
    }
    throw err;
  }
}

function resetConnection() {
  cachedConnection = null;
  cachedConnectionExpiresAt = 0;
}

module.exports = {
  getConnection,
  query,
  resetConnection,
};
