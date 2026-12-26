const express = require('express');
const router = express.Router();
const { getPendingArticles, updateArticleStatus } = require('../controllers/moderationController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// All moderation routes require login and editor/admin privileges
router.use(protect);
router.use(authorize('editor', 'admin'));

router.get('/pending', getPendingArticles);
router.put('/articles/:articleId/status', updateArticleStatus);

module.exports = router;
