const pool = require('../config/db');

const generateSlug = (title) => {
    return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
};

const isSafeImageUrl = (url) => {
    if (!url || typeof url !== 'string') return false;
    const trimmed = url.trim();
    return trimmed.startsWith('/uploads/') || trimmed.startsWith('https://') || trimmed.startsWith('http://');
};

// @desc    Create a new article
// @route   POST /api/articles
// @access  Private (Writer, Editor, Admin)
const createArticle = async (req, res) => {
    try {
        const { title, content, excerpt, category_id, status, cover_image } = req.body;
        const author_id = req.user.id;

        if (!title || !content) {
            return res.status(400).json({ message: 'Title and content are required' });
        }

        let baseSlug = generateSlug(title);
        let uniqueSlug = baseSlug;
        let counter = 1;

        // Ensure slug is unique
        while (true) {
            const [existing] = await pool.execute('SELECT id FROM articles WHERE slug = ?', [uniqueSlug]);
            if (existing.length === 0) break;
            uniqueSlug = `${baseSlug}-${counter}`;
            counter++;
        }

        const actualStatus = ['draft', 'pending'].includes(status) ? status : 'draft';
        const safeCover = cover_image && isSafeImageUrl(cover_image) ? cover_image.trim() : null;

        const [result] = await pool.execute(
            'INSERT INTO articles (author_id, category_id, title, slug, content, excerpt, cover_image, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [author_id, category_id || null, title, uniqueSlug, content, excerpt || null, safeCover, actualStatus]
        );

        res.status(201).json({
            message: 'Article created successfully',
            articleId: result.insertId,
            slug: uniqueSlug,
            cover_image: safeCover
        });
    } catch (error) {
        console.error('Error creating article:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get all published articles
// @route   GET /api/articles
// @access  Public
const getArticles = async (req, res) => {
    try {
        const [articles] = await pool.execute(
            `SELECT a.id, a.title, a.slug, a.excerpt, a.cover_image, a.published_at, u.username as author 
             FROM articles a 
             JOIN users u ON a.author_id = u.id 
             WHERE a.status = 'published' 
             ORDER BY a.published_at DESC`
        );
        res.json(articles);
    } catch (error) {
        console.error('Error fetching articles:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get a single article by slug
// @route   GET /api/articles/:slug
// @access  Public
const getArticleBySlug = async (req, res) => {
    try {
        const { slug } = req.params;
        const [articles] = await pool.execute(
            `SELECT a.*, u.username as author, u.avatar_url 
             FROM articles a 
             JOIN users u ON a.author_id = u.id 
             WHERE a.slug = ?`,
            [slug]
        );

        if (articles.length === 0) {
            return res.status(404).json({ message: 'Article not found' });
        }

        res.json(articles[0]);
    } catch (error) {
        console.error('Error fetching article:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    createArticle,
    getArticles,
    getArticleBySlug
};
