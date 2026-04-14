'use strict';

const fs = require('fs');
const path = require('path');
const { html, fail } = require('../lib/http');

let cachedHtml = null;

/**
 * GET /  and  GET /dashboard
 *
 * Serves the static dashboard HTML. The HTML loads JSON from /api/dashboard
 * client-side, so the rendered page is cacheable and instant.
 */
exports.handler = async () => {
  try {
    if (!cachedHtml) {
      const filePath = path.join(__dirname, '..', '..', 'public', 'index.html');
      cachedHtml = fs.readFileSync(filePath, 'utf8');
    }
    return html(cachedHtml);
  } catch (err) {
    return fail(err);
  }
};
