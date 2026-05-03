const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { createProxyMiddleware } = require('http-proxy-middleware');

dotenv.config();

const app = express();

app.use(helmet()); 
app.use(cors({
    origin: process.env.ALLOWED_ORIGIN || '*',
    methods: ['GET', 'POST']
}));

const limiter = rateLimit({
    windowMs: 60 * 1000, 
    max: 300,
    message: { error: "Too many requests. Please try again later." }
});
app.use(limiter);

// 1. FOOLPROOF HEADER INJECTION
// This intercepts the request and adds the API key before the proxy even sees it!
app.use('/api', (req, res, next) => {
    // Make sure your .env has FASTAPI_SECRET_KEY=test-key-123
    req.headers['x-api-key'] = process.env.FASTAPI_SECRET_KEY; 
    console.log(`Intercepted /api request. Injecting Key: ${process.env.FASTAPI_SECRET_KEY ? 'SUCCESS' : 'MISSING'}`);
    next();
});

// 2. The API Proxy
const apiProxy = createProxyMiddleware({
    target: process.env.FASTAPI_URL,
    changeOrigin: true,
    pathRewrite: {
        '^/api': '', 
    },
    onError: (err, req, res) => {
        console.error("Proxy Error:", err.message);
        res.status(502).json({ error: "Backend service is currently unavailable." });
    }
});

// 3. The Audio Proxy
const audioProxy = createProxyMiddleware({
    target: process.env.FASTAPI_URL,
    changeOrigin: true,
});

app.use('/api', apiProxy);
app.use('/audio', audioProxy);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🛡️ Secure Proxy running on http://localhost:${PORT}`);
    console.log(`🔗 Proxying /api to ${process.env.FASTAPI_URL}`);
});