const express = require('express');
const router = express.Router();
const { createArticle, getArticles, getArticleBySlug } = require('../controllers/articleController');
const { protect, authorize } = require('../middlewares/authMiddleware');

router.get('/', getArticles);
router.get('/:slug', getArticleBySlug);

// Only writers, editors, and admins can create articles
router.post('/', protect, authorize('writer', 'editor', 'admin'), createArticle);

module.exports = router;
