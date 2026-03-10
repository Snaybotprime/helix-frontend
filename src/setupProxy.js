const { createProxyMiddleware } = require('http-proxy-middleware');

// DAML JSON API must be running on this port (e.g. run `daml start` in project root first).
const DAML_JSON_API_PORT = 7575;

module.exports = function (app) {
  app.use(
    '/v1',
    createProxyMiddleware({
      target: `http://localhost:${DAML_JSON_API_PORT}`,
      changeOrigin: true,
      onProxyReq: (proxyReq, req) => {
        if (req.headers.authorization) {
          proxyReq.setHeader('Authorization', req.headers.authorization);
        }
      },
      onError: (err, req, res) => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            errors: [
              `Proxy to DAML JSON API failed. Is it running on port ${DAML_JSON_API_PORT}? Start it with: daml start (in project root), then refresh.`,
            ],
          })
        );
      },
    })
  );

  app.use(
    '/v2',
    createProxyMiddleware({
      target: `http://localhost:${DAML_JSON_API_PORT}`,
      changeOrigin: true,
      onProxyReq: (proxyReq, req) => {
        if (req.headers.authorization) {
          proxyReq.setHeader('Authorization', req.headers.authorization);
        }
      },
      onError: (err, req, res) => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            errors: [
              `Proxy to DAML JSON API failed. Is it running on port ${DAML_JSON_API_PORT}? Start it with: daml start (in project root), then refresh.`,
            ],
          })
        );
      },
    })
  );

  app.use(
    '/realms',
    createProxyMiddleware({
      target: 'http://localhost:8080',
      changeOrigin: true,
      onProxyReq: (proxyReq, req) => {
        if (req.headers.authorization) {
          proxyReq.setHeader('Authorization', req.headers.authorization);
        }
      },
      onError: (err, req, res) => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ errors: ['Proxy to Keycloak failed. Is it running on port 8080?'] }));
      },
    })
  );
};
