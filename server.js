require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');

const authRoutes = require('./routes/auth');
const tourRoutes = require('./routes/tournaments');

const app = express();

app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, '../public')));

// API routes
app.use('/api/auth',        authRoutes);
app.use('/api/tournaments', tourRoutes);

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// Serve frontend for everything else
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api'))
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`TOURNEX running on port ${PORT}`));

module.exports = app;
