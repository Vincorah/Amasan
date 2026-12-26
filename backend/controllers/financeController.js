const pool = require('../config/db');

// Defense-in-depth guard ensuring only admins can ever read or mutate balances
const isAdmin = (req) => req.user && req.user.role === 'admin';

// @desc    Get earnings summary (platform-wide or filtered by user_id)
// @route   GET /api/finance/earnings
// @access  Private (Admin ONLY)
const getEarnings = async (req, res) => {
    if (!isAdmin(req)) {
        return res.status(403).json({ message: 'Forbidden: Only administrators can view earnings and balances.' });
    }

    try {
        const filterUserId = req.query.user_id ? parseInt(req.query.user_id, 10) : null;
        if (req.query.user_id && Number.isNaN(filterUserId)) {
            return res.status(400).json({ message: 'Invalid user_id parameter.' });
        }

        const [earnings] = filterUserId
            ? await pool.execute(
                `SELECT e.*, u.username, u.email, u.role
                 FROM earnings e
                 JOIN users u ON e.user_id = u.id
                 WHERE e.user_id = ?
                 ORDER BY e.created_at DESC`,
                [filterUserId]
            )
            : await pool.execute(
                `SELECT e.*, u.username, u.email, u.role
                 FROM earnings e
                 JOIN users u ON e.user_id = u.id
                 ORDER BY e.created_at DESC`
            );

        const [withdrawals] = filterUserId
            ? await pool.execute(
                `SELECT w.*, u.username, u.email, u.role
                 FROM withdrawals w
                 JOIN users u ON w.user_id = u.id
                 WHERE w.user_id = ?
                 ORDER BY w.created_at DESC`,
                [filterUserId]
            )
            : await pool.execute(
                `SELECT w.*, u.username, u.email, u.role
                 FROM withdrawals w
                 JOIN users u ON w.user_id = u.id
                 ORDER BY w.created_at DESC`
            );

        const totalEarned = earnings.reduce((acc, curr) => acc + parseFloat(curr.amount), 0);
        const totalWithdrawn = withdrawals
            .filter(w => w.status === 'approved')
            .reduce((acc, curr) => acc + parseFloat(curr.amount), 0);
        const pendingWithdrawal = withdrawals
            .filter(w => w.status === 'pending')
            .reduce((acc, curr) => acc + parseFloat(curr.amount), 0);

        const availableBalance = totalEarned - totalWithdrawn - pendingWithdrawal;

        return res.json({
            summary: {
                totalEarned,
                totalWithdrawn,
                pendingWithdrawal,
                availableBalance
            },
            history: {
                earnings,
                withdrawals
            }
        });
    } catch (error) {
        console.error('Error fetching earnings:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get per-user balance breakdown for admin dashboard
// @route   GET /api/finance/admin/users
// @access  Private (Admin ONLY)
const getAdminUserBalances = async (req, res) => {
    if (!isAdmin(req)) {
        return res.status(403).json({ message: 'Forbidden: Only administrators can view user balances.' });
    }

    try {
        const [rows] = await pool.execute(`
            SELECT
                u.id,
                u.username,
                u.email,
                u.role,
                COALESCE(e.total_earned, 0) AS totalEarned,
                COALESCE(w.total_withdrawn, 0) AS totalWithdrawn,
                COALESCE(w.pending_withdrawal, 0) AS pendingWithdrawal,
                (COALESCE(e.total_earned, 0) - COALESCE(w.total_withdrawn, 0) - COALESCE(w.pending_withdrawal, 0)) AS availableBalance
            FROM users u
            LEFT JOIN (
                SELECT user_id, SUM(amount) AS total_earned
                FROM earnings
                GROUP BY user_id
            ) e ON u.id = e.user_id
            LEFT JOIN (
                SELECT
                    user_id,
                    SUM(CASE WHEN status = 'approved' THEN amount ELSE 0 END) AS total_withdrawn,
                    SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END) AS pending_withdrawal
                FROM withdrawals
                GROUP BY user_id
            ) w ON u.id = w.user_id
            ORDER BY availableBalance DESC, u.username ASC
        `);

        return res.json(rows.map(r => ({
            ...r,
            totalEarned: parseFloat(r.totalEarned),
            totalWithdrawn: parseFloat(r.totalWithdrawn),
            pendingWithdrawal: parseFloat(r.pendingWithdrawal),
            availableBalance: parseFloat(r.availableBalance)
        })));
    } catch (error) {
        console.error('Error fetching admin user balances:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Record an earning entry for a user
// @route   POST /api/finance/admin/earnings
// @access  Private (Admin ONLY)
const recordEarning = async (req, res) => {
    if (!isAdmin(req)) {
        return res.status(403).json({ message: 'Forbidden: Only administrators can record earnings.' });
    }

    try {
        const { user_id, amount, month, status } = req.body;
        const parsedUserId = parseInt(user_id, 10);
        const parsedAmount = parseFloat(amount);

        if (!parsedUserId || Number.isNaN(parsedUserId)) {
            return res.status(400).json({ message: 'Valid user is required.' });
        }
        if (!parsedAmount || parsedAmount <= 0) {
            return res.status(400).json({ message: 'Amount must be greater than zero.' });
        }
        if (!month || !/^\d{4}-\d{2}$/.test(month)) {
            return res.status(400).json({ message: 'Month must use YYYY-MM format.' });
        }

        const safeStatus = ['pending', 'cleared'].includes(status) ? status : 'pending';

        const [users] = await pool.execute('SELECT id FROM users WHERE id = ?', [parsedUserId]);
        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found.' });
        }

        const [result] = await pool.execute(
            'INSERT INTO earnings (user_id, amount, status, month) VALUES (?, ?, ?, ?)',
            [parsedUserId, parsedAmount, safeStatus, month]
        );

        return res.status(201).json({
            message: 'Earning entry recorded successfully.',
            earningId: result.insertId
        });
    } catch (error) {
        console.error('Error recording earning:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Approve or reject a withdrawal request
// @route   PUT /api/finance/admin/withdrawals/:id
// @access  Private (Admin ONLY)
const updateWithdrawalStatus = async (req, res) => {
    if (!isAdmin(req)) {
        return res.status(403).json({ message: 'Forbidden: Only administrators can manage withdrawals.' });
    }

    try {
        const withdrawalId = parseInt(req.params.id, 10);
        const { status } = req.body;

        if (!withdrawalId || !['approved', 'rejected'].includes(status)) {
            return res.status(400).json({ message: 'Invalid withdrawal ID or status.' });
        }

        const [result] = await pool.execute(
            'UPDATE withdrawals SET status = ? WHERE id = ?',
            [status, withdrawalId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Withdrawal record not found.' });
        }

        return res.json({ message: `Withdrawal marked as ${status}.` });
    } catch (error) {
        console.error('Error updating withdrawal status:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Record a withdrawal (Admin ONLY)
// @route   POST /api/finance/withdraw
// @access  Private (Admin ONLY)
const requestWithdrawal = async (req, res) => {
    if (!isAdmin(req)) {
        return res.status(403).json({ message: 'Forbidden: Only administrators can process withdrawals.' });
    }

    try {
        const targetUserId = parseInt(req.body.user_id || req.user.id, 10);
        const amount = parseFloat(req.body.amount);

        if (!targetUserId || !amount || amount <= 0) {
            return res.status(400).json({ message: 'Valid user and withdrawal amount are required.' });
        }

        const [earnings] = await pool.execute('SELECT amount FROM earnings WHERE user_id = ?', [targetUserId]);
        const [withdrawals] = await pool.execute('SELECT amount, status FROM withdrawals WHERE user_id = ?', [targetUserId]);

        const totalEarned = earnings.reduce((acc, curr) => acc + parseFloat(curr.amount), 0);
        const totalUsed = withdrawals
            .filter(w => w.status !== 'rejected')
            .reduce((acc, curr) => acc + parseFloat(curr.amount), 0);

        const availableBalance = totalEarned - totalUsed;

        if (amount > availableBalance) {
            return res.status(400).json({ message: 'Insufficient balance to cover this withdrawal.' });
        }

        const [result] = await pool.execute(
            'INSERT INTO withdrawals (user_id, amount, status) VALUES (?, ?, ?)',
            [targetUserId, amount, 'pending']
        );

        return res.status(201).json({
            message: 'Withdrawal recorded successfully.',
            withdrawalId: result.insertId
        });
    } catch (error) {
        console.error('Error requesting withdrawal:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getEarnings,
    getAdminUserBalances,
    recordEarning,
    updateWithdrawalStatus,
    requestWithdrawal
};
