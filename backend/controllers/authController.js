const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res) => {
    try {
        const { username, email, password } = req.body;

        // Basic validation
        if (!username || !email || !password) {
            return res.status(400).json({ message: 'Please provide all required fields' });
        }

        // Check if user exists
        const [existingUsers] = await pool.execute(
            'SELECT * FROM users WHERE email = ? OR username = ?',
            [email, username]
        );

        if (existingUsers.length > 0) {
            return res.status(400).json({ message: 'User already exists' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Insert new user
        const [result] = await pool.execute(
            'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
            [username, email, hashedPassword]
        );

        // Generate token
        const token = jwt.sign(
            { id: result.insertId, role: 'reader' }, // Default role is 'reader'
            process.env.JWT_SECRET,
            { expiresIn: '30d' }
        );

        res.status(201).json({
            message: 'User registered successfully',
            user: {
                id: result.insertId,
                username,
                email,
                role: 'reader'
            },
            token
        });
    } catch (error) {
        console.error('Error in register:', error);
        res.status(500).json({ message: 'Server error during registration' });
    }
};

// @desc    Authenticate a user
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Basic validation
        if (!email || !password) {
            return res.status(400).json({ message: 'Please provide email and password' });
        }

        // Check for user email
        const [users] = await pool.execute('SELECT * FROM users WHERE email = ?', [email]);

        if (users.length === 0) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const user = users[0];

        // Check password
        const isMatch = await bcrypt.compare(password, user.password_hash);

        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // Generate token
        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '30d' }
        );

        res.json({
            message: 'Login successful',
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role,
                avatar_url: user.avatar_url
            },
            token
        });
    } catch (error) {
        console.error('Error in login:', error);
        res.status(500).json({ message: 'Server error during login' });
    }
};

// @desc    Request a password reset link
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email || typeof email !== 'string' || !email.trim()) {
            return res.status(400).json({ message: 'Please provide your email address.' });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const genericMessage = 'If an account with that email exists, a password reset link has been sent.';

        const [users] = await pool.execute('SELECT id, email FROM users WHERE email = ?', [normalizedEmail]);
        if (users.length === 0) {
            return res.json({ message: genericMessage });
        }

        const user = users[0];

        // Invalidate previous unused reset tokens for this user
        await pool.execute(
            'UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0',
            [user.id]
        );

        // Generate cryptographically secure token and store only its SHA-256 hash
        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

        await pool.execute(
            'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
            [user.id, tokenHash, expiresAt]
        );

        const origin = req.headers.origin && /^https?:\/\//.test(req.headers.origin)
            ? req.headers.origin
            : (process.env.FRONTEND_URL || 'http://localhost:5500');
        const resetUrl = `${origin.replace(/\/$/, '')}/reset-password.html?token=${rawToken}`;

        // Log for server operator; integrate SMTP provider (e.g. Nodemailer/Resend) here for production
        console.log(`[Password Reset] ${user.email}: ${resetUrl}`);

        const response = { message: genericMessage };
        if (process.env.NODE_ENV !== 'production') {
            response.devResetUrl = resetUrl;
        }

        return res.json(response);
    } catch (error) {
        console.error('Error in forgotPassword:', error);
        return res.status(500).json({ message: 'Server error while processing reset request.' });
    }
};

// @desc    Reset password using a valid token
// @route   POST /api/auth/reset-password
// @access  Public
const resetPassword = async (req, res) => {
    try {
        const { token, password } = req.body;

        if (!token || typeof token !== 'string') {
            return res.status(400).json({ message: 'Reset token is required.' });
        }

        if (!password || typeof password !== 'string' || password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
        }

        const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');

        const [rows] = await pool.execute(
            `SELECT id, user_id, expires_at, used
             FROM password_resets
             WHERE token_hash = ? AND used = 0 AND expires_at > NOW()
             LIMIT 1`,
            [tokenHash]
        );

        if (rows.length === 0) {
            return res.status(400).json({ message: 'This reset link is invalid or has expired. Please request a new one.' });
        }

        const resetRecord = rows[0];
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [hashedPassword, resetRecord.user_id]);
        await pool.execute('UPDATE password_resets SET used = 1 WHERE id = ?', [resetRecord.id]);

        return res.json({ message: 'Password updated successfully. You can now log in with your new password.' });
    } catch (error) {
        console.error('Error in resetPassword:', error);
        return res.status(500).json({ message: 'Server error while resetting password.' });
    }
};

module.exports = {
    registerUser,
    loginUser,
    forgotPassword,
    resetPassword
};
