const jwt = require('jsonwebtoken');
const prisma = require('../config/db');

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing auth token' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  if (typeof payload.userId !== 'string' || !payload.userId) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  try {
    const user = await prisma.user.findUnique({ where: { id: payload.userId }, select: { id: true } });
    if (!user) return res.status(401).json({ error: 'Invalid or expired token' });
    req.userId = user.id;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { requireAuth };
