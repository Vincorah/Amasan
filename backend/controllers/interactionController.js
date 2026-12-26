const pool = require('../config/db');

// @desc    Add a comment to an article
// @route   POST /api/articles/:articleId/comments
// @access  Private
const addComment = async (req, res) => {
    try {
        const { articleId } = req.params;
        const { content, parent_id } = req.body;
        const user_id = req.user.id;

        if (!content) {
            return res.status(400).json({ message: 'Comment content is required' });
        }

        const [result] = await pool.execute(
            'INSERT INTO comments (article_id, user_id, parent_id, content) VALUES (?, ?, ?, ?)',
            [articleId, user_id, parent_id || null, content]
        );

        res.status(201).json({ message: 'Comment added successfully', commentId: result.insertId });
    } catch (error) {
        console.error('Error adding comment:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get comments for an article
// @route   GET /api/articles/:articleId/comments
// @access  Public
const getComments = async (req, res) => {
    try {
        const { articleId } = req.params;
        const [comments] = await pool.execute(
            `SELECT c.id, c.parent_id, c.content, c.created_at, u.username, u.avatar_url 
             FROM comments c 
             JOIN users u ON c.user_id = u.id 
             WHERE c.article_id = ? 
             ORDER BY c.created_at ASC`,
            [articleId]
        );
        res.json(comments);
    } catch (error) {
        console.error('Error fetching comments:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Toggle a reaction on an article (like, insightful)
// @route   POST /api/articles/:articleId/react
// @access  Private
const toggleReaction = async (req, res) => {
    try {
        const { articleId } = req.params;
        const { type } = req.body; // 'like', 'insightful', 'funny'
        const user_id = req.user.id;

        if (!['like', 'insightful', 'funny'].includes(type)) {
            return res.status(400).json({ message: 'Invalid reaction type' });
        }

        // Check if reaction exists
        const [existing] = await pool.execute(
            'SELECT id, type FROM reactions WHERE article_id = ? AND user_id = ?',
            [articleId, user_id]
        );

        if (existing.length > 0) {
            if (existing[0].type === type) {
                // If same type, toggle off (remove)
                await pool.execute('DELETE FROM reactions WHERE id = ?', [existing[0].id]);
                return res.json({ message: 'Reaction removed' });
            } else {
                // Change reaction type
                await pool.execute('UPDATE reactions SET type = ? WHERE id = ?', [type, existing[0].id]);
                return res.json({ message: 'Reaction updated' });
            }
        }

        // Add new reaction
        await pool.execute(
            'INSERT INTO reactions (article_id, user_id, type) VALUES (?, ?, ?)',
            [articleId, user_id, type]
        );

        res.status(201).json({ message: 'Reaction added' });
    } catch (error) {
        console.error('Error toggling reaction:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Toggle bookmark for an article
// @route   POST /api/articles/:articleId/bookmark
// @access  Private
const toggleBookmark = async (req, res) => {
    try {
        const { articleId } = req.params;
        const user_id = req.user.id;

        const [existing] = await pool.execute(
            'SELECT id FROM bookmarks WHERE article_id = ? AND user_id = ?',
            [articleId, user_id]
        );

        if (existing.length > 0) {
            await pool.execute('DELETE FROM bookmarks WHERE id = ?', [existing[0].id]);
            return res.json({ message: 'Bookmark removed' });
        }

        await pool.execute(
            'INSERT INTO bookmarks (article_id, user_id) VALUES (?, ?)',
            [articleId, user_id]
        );

        res.status(201).json({ message: 'Article bookmarked' });
    } catch (error) {
        console.error('Error toggling bookmark:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    addComment,
    getComments,
    toggleReaction,
    toggleBookmark
};
