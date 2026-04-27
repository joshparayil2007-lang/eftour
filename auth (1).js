const jwt     = require('jsonwebtoken');
const supabase = require('../db');

const SECRET = process.env.JWT_SECRET || 'tournex_secret_change_me';

function makeToken(userId) {
  return jwt.sign({ id: userId }, SECRET, { expiresIn: '30d' });
}

async function protect(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer '))
    return res.status(401).json({ error: 'Not authenticated.' });

  const token = header.split(' ')[1];
  try {
    const decoded = jwt.verify(token, SECRET);
    const { data, error } = await supabase
      .from('users')
      .select('id, username, email')
      .eq('id', decoded.id)
      .single();

    if (error || !data) return res.status(401).json({ error: 'User not found.' });
    req.user = data;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

module.exports = { makeToken, protect };
