const express = require('express');
const router = express.Router({ mergeParams: true }); // Merge params to access :articleId
const { addComment, getComments, toggleReaction, toggleBookmark } = require('../controllers/interactionController');
const { protect } = require('../middlewares/authMiddleware');

router.route('/comments')
    .post(protect, addComment)
    .get(getComments);

router.post('/react', protect, toggleReaction);
router.post('/bookmark', protect, toggleBookmark);

module.exports = router;
