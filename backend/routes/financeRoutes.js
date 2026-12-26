const express = require('express');
const router = express.Router();
const {
    getEarnings,
    getAdminUserBalances,
    recordEarning,
    updateWithdrawalStatus,
    requestWithdrawal
} = require('../controllers/financeController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// STRICT: Only administrators may view or manage ANY earnings/balance data.
// Readers, writers, and editors are explicitly denied access.
router.use(protect);
router.use(authorize('admin'));

router.get('/earnings', getEarnings);
router.get('/admin/users', getAdminUserBalances);
router.post('/admin/earnings', recordEarning);
router.put('/admin/withdrawals/:id', updateWithdrawalStatus);
router.post('/withdraw', requestWithdrawal);

module.exports = router;
