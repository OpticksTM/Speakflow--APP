const { createHash, timingSafeEqual } = require('node:crypto');

function digest(value) {
    return createHash('sha256').update(value).digest();
}

function pilotAccess(password) {
    const expected = digest('speakflow:' + password);

    return (req, res, next) => {
        const value = req.get('Authorization') || '';
        if (value.startsWith('Basic ') && timingSafeEqual(expected, digest(Buffer.from(value.slice(6), 'base64')))) {
            return next();
        }

        res.set('WWW-Authenticate', 'Basic realm="SpeakFlow", charset="UTF-8"');
        res.set('Cache-Control', 'no-store');
        return res.status(401).json({ error: 'Este é um piloto privado do SpeakFlow.' });
    };
}

module.exports = { pilotAccess };
