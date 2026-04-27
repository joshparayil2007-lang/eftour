const express  = require('express');
const router   = express.Router();
const supabase = require('../db');
const { protect } = require('../middleware/auth');

router.use(protect);

// ── List user's tournaments (no fixture payload) ──
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('tournaments')
      .select('id, name, fmt, status, players, created_at')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ tournaments: data });
  } catch (e) {
    res.status(500).json({ error: 'Failed to load tournaments.' });
  }
});

// ── Create tournament ──
router.post('/', async (req, res) => {
  try {
    const { name, fmt, players, leagueRounds, groupQualifiers, groupSize, fix, goals, conceded } = req.body;
    if (!name || !fmt || !players || !fix)
      return res.status(400).json({ error: 'Missing required fields.' });

    const { data, error } = await supabase
      .from('tournaments')
      .insert({
        user_id: req.user.id,
        name, fmt, players,
        league_rounds: leagueRounds || 1,
        group_qualifiers: groupQualifiers || 2,
        group_size: groupSize || 4,
        fix, goals: goals || {}, conceded: conceded || {},
        status: 'active'
      })
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ tournament: normalize(data) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to create tournament.' });
  }
});

// ── Get single tournament (full data) ──
router.get('/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('tournaments')
      .select('*')
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .single();

    if (error || !data) return res.status(404).json({ error: 'Tournament not found.' });
    res.json({ tournament: normalize(data) });
  } catch (e) {
    res.status(500).json({ error: 'Failed to load tournament.' });
  }
});

// ── Update tournament (save scores / progress) ──
router.put('/:id', async (req, res) => {
  try {
    const allowed = ['fix', 'goals', 'conceded', 'status', 'champion'];
    const updates = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });

    const { data, error } = await supabase
      .from('tournaments')
      .update(updates)
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .single();

    if (error) throw error;
    res.json({ tournament: normalize(data) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to save tournament.' });
  }
});

// ── Cancel tournament ──
router.patch('/:id/cancel', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('tournaments')
      .update({ status: 'cancelled' })
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .eq('status', 'active')
      .select()
      .single();

    if (error || !data) return res.status(404).json({ error: 'Tournament not found.' });
    res.json({ tournament: normalize(data) });
  } catch (e) {
    res.status(500).json({ error: 'Failed to cancel.' });
  }
});

// ── Delete tournament ──
router.delete('/:id', async (req, res) => {
  try {
    const { error } = await supabase
      .from('tournaments')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.id);

    if (error) throw error;
    res.json({ message: 'Deleted.' });
  } catch (e) {
    res.status(500).json({ error: 'Failed to delete.' });
  }
});

// Normalize Supabase snake_case to camelCase for frontend
function normalize(t) {
  if (!t) return t;
  return {
    ...t,
    id: t.id,
    userId: t.user_id,
    leagueRounds: t.league_rounds,
    groupQualifiers: t.group_qualifiers,
    groupSize: t.group_size,
    createdAt: t.created_at
  };
}

module.exports = router;
