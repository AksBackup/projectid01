// server/spa.js
//
// Serves the built React admin UI (client/dist) ONLY when that build is actually present next to the server.
//
// Why: in production the UI and the API are usually deployed separately (UI on Vercel, API on Render). The old
// code always tried to serve client/dist when NODE_ENV=production, so on Render — where the UI is never built —
// every non-API request (a health check on "/", a browser visiting the API URL) crashed with
//   ENOENT: no such file or directory, stat '.../client/dist/index.html'
// Now: build present  -> serve it (single-service deploy keeps working);
//      build missing  -> answer "/" with a small JSON status and 404 everything else, never an exception.
'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');

function mountClient(app, { production = process.env.NODE_ENV === 'production', distDir = path.join(__dirname, '../client/dist') } = {}) {
  const indexHtml = path.join(distDir, 'index.html');
  const hasBuild = production && fs.existsSync(indexHtml);

  if (hasBuild) {
    app.use(express.static(distDir));
    // (a plain middleware instead of app.get('*') so it works on Express 4 AND 5)
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path.startsWith('/api')) return next();      // unknown API routes get a JSON 404, not the HTML app
      res.sendFile(indexHtml);
    });
  } else {
    app.get('/', (_req, res) => res.json({
      service: 'astric-admin-api',
      status: 'ok',
      note: 'This is the API only. The admin UI is hosted separately.',
    }));
  }

  // Anything not handled above (including /api/* typos): a clean JSON 404.
  app.use((req, res) => res.status(404).json({ error: 'Not found' }));
  return hasBuild;
}

module.exports = { mountClient };
