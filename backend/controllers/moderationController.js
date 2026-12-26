const pool = require('../config/db');

// @desc    Get all pending articles
// @route   GET /api/moderation/pending
// @access  Private (Editor, Admin)
const getPendingArticles = async (req, res) => {
    try {
        const [articles] = await pool.execute(
            `SELECT a.id, a.title, a.slug, a.created_at, u.username as author 
             FROM articles a 
             JOIN users u ON a.author_id = u.id 
             WHERE a.status = 'pending' 
             ORDER BY a.created_at ASC`
        );
        res.json(articles);
    } catch (error) {
        console.error('Error fetching pending articles:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Update article status (approve/reject)
// @route   PUT /api/moderation/articles/:articleId/status
// @access  Private (Editor, Admin)
const updateArticleStatus = async (req, res) => {
    try {
        const { articleId } = req.params;
        const { status } = req.body; // 'published' or 'rejected'

        if (!['published', 'rejected'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        const publishedAt = status === 'published' ? new Date() : null;

        await pool.execute(
            'UPDATE articles SET status = ?, published_at = ? WHERE id = ?',
            [status, publishedAt, articleId]
        );

        res.json({ message: `Article status updated to ${status}` });
    } catch (error) {
        console.error('Error updating status:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getPendingArticles,
    updateArticleStatus
};
