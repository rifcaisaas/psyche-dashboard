const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 8766;
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };

function proxyRequest(targetHost, targetPath, req, res) {
    const options = {
        hostname: targetHost,
        path: targetPath,
        method: req.method,
        headers: { ...req.headers, host: targetHost },
    };
    delete options.headers['origin'];
    delete options.headers['referer'];

    const proxyReq = https.request(options, (proxyRes) => {
        res.writeHead(proxyRes.statusCode, {
            ...proxyRes.headers,
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, anthropic-version',
        });
        proxyRes.pipe(res);
    });
    proxyReq.on('error', (e) => { res.writeHead(502); res.end(JSON.stringify({ error: e.message })); });
    req.pipe(proxyReq);
}

const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key, anthropic-version');

    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

    // OMI API proxy
    if (req.url.startsWith('/api/omi/')) {
        const targetPath = req.url.replace('/api/omi/', '/');
        proxyRequest('api.omi.me', targetPath, req, res);
        return;
    }

    // Claude API proxy
    if (req.url.startsWith('/api/claude/')) {
        const targetPath = req.url.replace('/api/claude/', '/');
        proxyRequest('api.anthropic.com', targetPath, req, res);
        return;
    }

    // Static files
    let filePath = req.url === '/' ? '/index.html' : req.url.split('?')[0];
    filePath = path.join(__dirname, filePath);
    const ext = path.extname(filePath);

    fs.readFile(filePath, (err, data) => {
        if (err) { res.writeHead(404); res.end('Not found'); return; }
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        res.end(data);
    });
});

server.listen(PORT, () => {
    console.log('PSYCHE Dashboard running at http://localhost:' + PORT);
    console.log('OMI proxy:    /api/omi/*    -> api.omi.me/*');
    console.log('Claude proxy: /api/claude/* -> api.anthropic.com/*');
});
