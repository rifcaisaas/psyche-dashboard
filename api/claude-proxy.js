const https = require('https');

module.exports = async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-api-key, anthropic-version');

    if (req.method === 'OPTIONS') return res.status(204).end();

    return new Promise((resolve) => {
        const options = {
            hostname: 'api.anthropic.com',
            path: '/v1/messages',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': req.headers['x-api-key'] || '',
                'anthropic-version': req.headers['anthropic-version'] || '2023-06-01',
            },
        };

        const proxyReq = https.request(options, (proxyRes) => {
            let body = '';
            proxyRes.on('data', (chunk) => { body += chunk; });
            proxyRes.on('end', () => {
                try {
                    res.status(proxyRes.statusCode).json(JSON.parse(body));
                } catch (e) {
                    res.status(502).json({ error: 'Parse error', raw: body.substring(0, 500) });
                }
                resolve();
            });
        });

        proxyReq.on('error', (e) => { res.status(502).json({ error: e.message }); resolve(); });

        if (req.body) proxyReq.write(JSON.stringify(req.body));
        proxyReq.end();
    });
};
