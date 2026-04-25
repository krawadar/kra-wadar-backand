const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'product_showcase_super_secret_key';

const verifyToken = (req, res, next) => {
    const token = req.headers['authorization'];

    if (!token) {
        return res.status(403).json({ message: 'No token provided.' });
    }

    try {
        const decoded = jwt.verify(token.split(' ')[1], JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ message: 'Unauthorized.' });
    }
};

module.exports = {
    verifyToken,
    JWT_SECRET
};
