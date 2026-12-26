const express = require('express');
const router = express.Router();
const {
    getPosts,
    getPostById,
    createPost,
    addReply,
    toggleLike,
    deletePost
} = require('../controllers/forumController');
const { protect } = require('../middlewares/authMiddleware');

router.get('/posts', getPosts);
router.get('/posts/:id', getPostById);

router.post('/posts', protect, createPost);
router.post('/posts/:id/replies', protect, addReply);
router.post('/posts/:id/like', protect, toggleLike);
router.delete('/posts/:id', protect, deletePost);

module.exports = router;
