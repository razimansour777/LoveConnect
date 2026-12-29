// API server entry point: Express app, JSON body, CORS, public profile images, every /api route,
// the final error handler, and Socket.io on the same HTTP server.
const http = require('http');
const express = require('express');
const cors = require('cors');
const config = require('./config');
const { AppError, errorBody } = require('./utils/errors');
const { setupSocket } = require('./socket');
const { PROFILES_DIR } = require('./utils/images');

const app = express();
const server = http.createServer(app);
const io = setupSocket(server);

app.use(cors({ origin: config.clientUrl }));
app.use(express.json());
// Only profile images are public. Chat images (uploads/messages/) go through GET /api/chats/images/:name.
app.use(
  '/uploads/profiles',
  express.static(PROFILES_DIR, {
    setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
  })
);

app.use('/api/health', require('./routes/health'));
app.use('/api/meta', require('./routes/meta'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/profile', require('./routes/profile'));
app.use('/api/users', require('./routes/users'));
app.use('/api/search', require('./routes/search'));
app.use('/api/likes', require('./routes/likes'));
app.use('/api/matches', require('./routes/matches'));
app.use('/api/chats', require('./routes/chats'));
app.use('/api/reports', require('./routes/reports'));

// Unknown /api route
app.use('/api', (req, res) => {
  res.status(404).json(errorBody('NOT_FOUND'));
});

// Final error handler: always { ok:false, code, message }
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof AppError) {
    return res.status(err.status).json(errorBody(err.code));
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json(errorBody('BAD_REQUEST'));
  }
  console.error('[error]', req.method, req.originalUrl, err);
  res.status(500).json(errorBody('SERVER_ERROR'));
});

app.set('io', io);

server.listen(config.port, () => {
  console.log(`LoveConnect server on http://localhost:${config.port} (mail mode: ${config.mail.mode})`);
});
