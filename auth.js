const express  = require('express');
const bcrypt   = require('bcryptjs');
const router   = express.Router();
const supabase = require('../db');
const { makeToken, protect } = require('../middleware/auth');

// ── Register ──
router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password)
      return res.status(400).json({ error: 'Fill in all fields.' });
    if (password.length < 6)
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });

    // Check duplicates
    const { data: existing } = await supabase
      .from('users')
      .select('id, username, email')
      .or(`email.eq.${email.toLowerCase()},username.ilike.${username}`)
      .limit(1);

    if (existing && existing.length > 0) {
      const clash = existing[0];
      if (clash.email === email.toLowerCase())
        return res.status(400).json({ error: 'Email already registered.' });
      return res.status(400).json({ error: 'Username already taken.' });
    }

    const hashed = await bcrypt.hash(password, 12);
    const { data: user, error } = await supabase
      .from('users')
      .insert({ username, email: email.toLowerCase(), password: hashed })
      .select('id, username, email')
      .single();

    if (error) throw error;

    res.status(201).json({ token: makeToken(user.id), user });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error. Try again.' });
  }
});

// ── Login ──
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: 'Fill in all fields.' });

    const { data: user } = await supabase
      .from('users')
      .select('id, username, email, password')
      .eq('email', email.toLowerCase())
      .single();

    if (!user) return res.status(401).json({ error: 'Incorrect email or password.' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Incorrect email or password.' });

    const { password: _, ...safe } = user;
    res.json({ token: makeToken(user.id), user: safe });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error. Try again.' });
  }
});

// ── Get current user ──
router.get('/me', protect, (req, res) => {
  res.json({ user: req.user });
});

// ── Update profile / password ──
router.put('/update', protect, async (req, res) => {
  try {
    const { username, email, currentPassword, newPassword } = req.body;
    if (!username || !email)
      return res.status(400).json({ error: 'Username and email are required.' });

    // Check conflicts with other users
    const { data: conflict } = await supabase
      .from('users')
      .select('id, username, email')
      .or(`email.eq.${email.toLowerCase()},username.ilike.${username}`)
      .neq('id', req.user.id)
      .limit(1);

    if (conflict && conflict.length > 0) {
      const c = conflict[0];
      if (c.email === email.toLowerCase())
        return res.status(400).json({ error: 'Email already in use.' });
      return res.status(400).json({ error: 'Username already taken.' });
    }

    const updates = { username, email: email.toLowerCase() };

    if (newPassword) {
      if (!currentPassword)
        return res.status(400).json({ error: 'Enter current password to change it.' });

      const { data: full } = await supabase
        .from('users').select('password').eq('id', req.user.id).single();

      const match = await bcrypt.compare(currentPassword, full.password);
      if (!match) return res.status(400).json({ error: 'Current password is incorrect.' });
      if (newPassword.length < 6)
        return res.status(400).json({ error: 'New password must be at least 6 characters.' });

      updates.password = await bcrypt.hash(newPassword, 12);
    }

    const { data: updated, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', req.user.id)
      .select('id, username, email')
      .single();

    if (error) throw error;
    res.json({ user: updated });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error. Try again.' });
  }
});

module.exports = router;
