const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const isSafeImageUrl = (url) => {
    if (!url || typeof url !== 'string') return false;
    const trimmed = url.trim();
    return trimmed.startsWith('/uploads/') || trimmed.startsWith('https://') || trimmed.startsWith('http://');
};

const getOptionalUserId = (req) => {
    try {
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
            const token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            return decoded.id || null;
        }
    } catch {
        // Ignore invalid optional token on public GET
    }
    return null;
};

// @desc    List community forum posts with counts
// @route   GET /api/forum/posts
// @access  Public
const getPosts = async (req, res) => {
    try {
        const category = (req.query.category || '').trim();
        const q = (req.query.q || '').trim();
        const viewerId = getOptionalUserId(req);

        const where = [];
        const params = [];

        if (category && category !== 'All') {
            where.push('p.category = ?');
            params.push(category);
        }
        if (q) {
            where.push('(p.title LIKE ? OR p.content LIKE ? OR u.username LIKE ?)');
            const like = `%${q}%`;
            params.push(like, like, like);
        }

        const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
        const queryParams = [viewerId || 0, ...params];

        const [posts] = await pool.execute(
            `SELECT
                p.id,
                p.user_id,
                p.category,
                p.title,
                p.content,
                p.image_url,
                p.created_at,
                p.updated_at,
                u.username AS author,
                u.role AS author_role,
                u.avatar_url,
                (SELECT COUNT(*) FROM forum_replies r WHERE r.post_id = p.id) AS reply_count,
                (SELECT COUNT(*) FROM forum_likes l WHERE l.post_id = p.id) AS like_count,
                (SELECT COUNT(*) FROM forum_likes l WHERE l.post_id = p.id AND l.user_id = ?) AS user_liked
             FROM forum_posts p
             JOIN users u ON p.user_id = u.id
             ${whereSql}
             ORDER BY p.created_at DESC`,
            queryParams
        );

        return res.json(posts.map(p => ({
            ...p,
            reply_count: Number(p.reply_count || 0),
            like_count: Number(p.like_count || 0),
            user_liked: Boolean(Number(p.user_liked || 0))
        })));
    } catch (error) {
        console.error('Error fetching forum posts:', error);
        return res.status(500).json({ message: 'Server error while loading forum posts.' });
    }
};

// @desc    Get single forum post with replies
// @route   GET /api/forum/posts/:id
// @access  Public
const getPostById = async (req, res) => {
    try {
        const postId = parseInt(req.params.id, 10);
        if (!postId) return res.status(400).json({ message: 'Invalid post ID.' });

        const viewerId = getOptionalUserId(req);

        const [posts] = await pool.execute(
            `SELECT
                p.*,
                u.username AS author,
                u.role AS author_role,
                u.avatar_url,
                (SELECT COUNT(*) FROM forum_likes l WHERE l.post_id = p.id) AS like_count,
                (SELECT COUNT(*) FROM forum_likes l WHERE l.post_id = p.id AND l.user_id = ?) AS user_liked
             FROM forum_posts p
             JOIN users u ON p.user_id = u.id
             WHERE p.id = ?`,
            [viewerId || 0, postId]
        );

        if (posts.length === 0) {
            return res.status(404).json({ message: 'Discussion not found.' });
        }

        const [replies] = await pool.execute(
            `SELECT r.id, r.post_id, r.parent_id, r.content, r.created_at, u.username AS author, u.role AS author_role, u.avatar_url
             FROM forum_replies r
             JOIN users u ON r.user_id = u.id
             WHERE r.post_id = ?
             ORDER BY r.created_at ASC`,
            [postId]
        );

        return res.json({
            post: {
                ...posts[0],
                like_count: Number(posts[0].like_count || 0),
                user_liked: Boolean(Number(posts[0].user_liked || 0))
            },
            replies
        });
    } catch (error) {
        console.error('Error fetching forum post:', error);
        return res.status(500).json({ message: 'Server error while loading discussion.' });
    }
};

// @desc    Create a new forum post (with optional image)
// @route   POST /api/forum/posts
// @access  Private
const createPost = async (req, res) => {
    try {
        const { title, content, category, image_url } = req.body;
        const userId = req.user.id;

        if (!title || !title.trim() || !content || !content.trim()) {
            return res.status(400).json({ message: 'Title and message are required.' });
        }

        const safeCategory = (category || 'General').trim().slice(0, 80);
        const safeImage = image_url && isSafeImageUrl(image_url) ? image_url.trim() : null;

        const [result] = await pool.execute(
            'INSERT INTO forum_posts (user_id, category, title, content, image_url) VALUES (?, ?, ?, ?, ?)',
            [userId, safeCategory, title.trim().slice(0, 200), content.trim(), safeImage]
        );

        return res.status(201).json({
            message: 'Discussion posted successfully!',
            postId: result.insertId,
            image_url: safeImage
        });
    } catch (error) {
        console.error('Error creating forum post:', error);
        return res.status(500).json({ message: 'Server error while creating discussion.' });
    }
};

// @desc    Add a reply to a forum post
// @route   POST /api/forum/posts/:id/replies
// @access  Private
const addReply = async (req, res) => {
    try {
        const postId = parseInt(req.params.id, 10);
        const { content, parent_id } = req.body;
        const userId = req.user.id;

        if (!postId || !content || !content.trim()) {
            return res.status(400).json({ message: 'Reply content is required.' });
        }

        const [exists] = await pool.execute('SELECT id FROM forum_posts WHERE id = ?', [postId]);
        if (exists.length === 0) {
            return res.status(404).json({ message: 'Discussion not found.' });
        }

        const [result] = await pool.execute(
            'INSERT INTO forum_replies (post_id, user_id, parent_id, content) VALUES (?, ?, ?, ?)',
            [postId, userId, parent_id || null, content.trim()]
        );

        return res.status(201).json({
            message: 'Reply posted!',
            replyId: result.insertId
        });
    } catch (error) {
        console.error('Error adding forum reply:', error);
        return res.status(500).json({ message: 'Server error while posting reply.' });
    }
};

// @desc    Toggle like on a forum post
// @route   POST /api/forum/posts/:id/like
// @access  Private
const toggleLike = async (req, res) => {
    try {
        const postId = parseInt(req.params.id, 10);
        const userId = req.user.id;

        if (!postId) return res.status(400).json({ message: 'Invalid post ID.' });

        const [existing] = await pool.execute(
            'SELECT id FROM forum_likes WHERE post_id = ? AND user_id = ?',
            [postId, userId]
        );

        let liked;
        if (existing.length > 0) {
            await pool.execute('DELETE FROM forum_likes WHERE id = ?', [existing[0].id]);
            liked = false;
        } else {
            await pool.execute('INSERT INTO forum_likes (post_id, user_id) VALUES (?, ?)', [postId, userId]);
            liked = true;
        }

        const [countRows] = await pool.execute(
            'SELECT COUNT(*) AS count FROM forum_likes WHERE post_id = ?',
            [postId]
        );

        return res.json({
            liked,
            like_count: Number(countRows[0]?.count || 0)
        });
    } catch (error) {
        console.error('Error toggling forum like:', error);
        return res.status(500).json({ message: 'Server error while updating like.' });
    }
};

// @desc    Delete a forum post (owner or admin only)
// @route   DELETE /api/forum/posts/:id
// @access  Private
const deletePost = async (req, res) => {
    try {
        const postId = parseInt(req.params.id, 10);
        const [rows] = await pool.execute('SELECT id, user_id FROM forum_posts WHERE id = ?', [postId]);

        if (rows.length === 0) {
            return res.status(404).json({ message: 'Discussion not found.' });
        }

        if (rows[0].user_id !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Not authorized to delete this discussion.' });
        }

        await pool.execute('DELETE FROM forum_posts WHERE id = ?', [postId]);
        return res.json({ message: 'Discussion deleted.' });
    } catch (error) {
        console.error('Error deleting forum post:', error);
        return res.status(500).json({ message: 'Server error while deleting discussion.' });
    }
};

module.exports = {
    getPosts,
    getPostById,
    createPost,
    addReply,
    toggleLike,
    deletePost
};
