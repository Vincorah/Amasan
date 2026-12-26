const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UPLOADS_DIR = path.resolve(__dirname, '..', '..', 'frontend', 'uploads');
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_TYPES = {
    'image/jpeg': {
        ext: '.jpg',
        checkMagic: (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
    },
    'image/png': {
        ext: '.png',
        checkMagic: (buf) =>
            buf.length >= 8 &&
            buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
            buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
    },
    'image/gif': {
        ext: '.gif',
        checkMagic: (buf) =>
            buf.length >= 6 &&
            (buf.toString('ascii', 0, 6) === 'GIF87a' || buf.toString('ascii', 0, 6) === 'GIF89a')
    },
    'image/webp': {
        ext: '.webp',
        checkMagic: (buf) =>
            buf.length >= 12 &&
            buf.toString('ascii', 0, 4) === 'RIFF' &&
            buf.toString('ascii', 8, 12) === 'WEBP'
    }
};

// @desc    Upload a validated image (base64 data URL)
// @route   POST /api/uploads/image
// @access  Private (Any authenticated user)
const uploadImage = async (req, res) => {
    try {
        const { image } = req.body;

        if (!image || typeof image !== 'string') {
            return res.status(400).json({ message: 'Please provide an image to upload.' });
        }

        const match = image.match(/^data:(image\/(?:jpeg|png|gif|webp));base64,([A-Za-z0-9+/=\s]+)$/);
        if (!match) {
            return res.status(400).json({
                message: 'Unsupported image format. Allowed: JPEG, PNG, GIF, WebP.'
            });
        }

        const mimeType = match[1];
        const base64Data = match[2].replace(/\s+/g, '');
        const rule = ALLOWED_TYPES[mimeType];

        if (!rule) {
            return res.status(400).json({ message: 'Unsupported image MIME type.' });
        }

        const buffer = Buffer.from(base64Data, 'base64');

        if (buffer.length === 0) {
            return res.status(400).json({ message: 'Uploaded image is empty.' });
        }

        if (buffer.length > MAX_BYTES) {
            return res.status(413).json({ message: 'Image exceeds the 5 MB limit.' });
        }

        if (!rule.checkMagic(buffer)) {
            return res.status(400).json({ message: 'File contents do not match the declared image type.' });
        }

        if (!fs.existsSync(UPLOADS_DIR)) {
            fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        }

        const filename = `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${rule.ext}`;
        const filePath = path.join(UPLOADS_DIR, filename);

        await fs.promises.writeFile(filePath, buffer);

        const relativeUrl = `/uploads/${filename}`;
        const baseUrl = `${req.protocol}://${req.get('host')}`;

        return res.status(201).json({
            message: 'Image uploaded successfully.',
            url: relativeUrl,
            fullUrl: `${baseUrl}${relativeUrl}`
        });
    } catch (error) {
        console.error('Error uploading image:', error);
        return res.status(500).json({ message: 'Server error while uploading image.' });
    }
};

module.exports = { uploadImage };
