const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { createProxyMiddleware } = require('http-proxy-middleware');

dotenv.config();

const app = express();

app.use(helmet()); 

// ============================================
// CORS Configuration - Restrict to trusted origins
// ============================================
const allowedOrigins = process.env.ALLOWED_ORIGIN 
  ? process.env.ALLOWED_ORIGIN.split(',').map(origin => origin.trim())
  : ['https://ethan-alpha.vercel.app'];

console.log('✅ CORS Allowed Origins:', allowedOrigins);

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl requests, etc.)
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`❌ CORS rejected origin: ${origin}`);
      callback(new Error('CORS policy: Origin not allowed'));
    }
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'x-api-key', 'Authorization'],
  credentials: true,
  maxAge: 86400, // 24 hours
};

app.use(cors(corsOptions));

// Rate limiting
const limiter = rateLimit({
    windowMs: 60 * 1000, 
    max: 300,
    message: { error: "Too many requests. Please try again later." }
});
app.use(limiter);

// ============================================
// API Key Injection Middleware
// ============================================
app.use('/api', (req, res, next) => {
    req.headers['x-api-key'] = process.env.FASTAPI_SECRET_KEY; 
    console.log(`🔑 Intercepted /api request. Injecting Key: ${process.env.FASTAPI_SECRET_KEY ? 'SUCCESS' : 'MISSING'}`);
    next();
});

// ============================================
// Proxy Middleware
// ============================================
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
    console.log(`✅ CORS enabled for: ${allowedOrigins.join(', ')}`);
});
