const express = require('express');
const path = require('path');
const cors = require('cors');
const dotenv = require('dotenv');

// Load env vars
dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve uploaded images statically
app.use('/uploads', express.static(path.resolve(__dirname, '..', 'frontend', 'uploads')));

// Basic route
app.get('/', (req, res) => {
    res.json({ message: 'Welcome to the News Platform API' });
});

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/articles', require('./routes/articleRoutes'));
app.use('/api/articles/:articleId', require('./routes/interactionRoutes'));
app.use('/api/moderation', require('./routes/moderationRoutes'));
app.use('/api/finance', require('./routes/financeRoutes'));
app.use('/api/forum', require('./routes/forumRoutes'));
app.use('/api/uploads', require('./routes/uploadRoutes'));

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
