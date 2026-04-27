const mongoose = require('mongoose');

// ── Match subdocument ──
const MatchSchema = new mongoose.Schema({
  id: String,
  home: String,
  away: String,
  played: { type: Boolean, default: false },
  hg: { type: Number, default: null },
  ag: { type: Number, default: null },
  isBye: { type: Boolean, default: false }
}, { _id: false });

// ── Round subdocument (for knockout) ──
const KORoundSchema = new mongoose.Schema({
  ri: Number,
  teams: [String],
  matches: [MatchSchema]
}, { _id: false });

// ── Group subdocument ──
const GroupSchema = new mongoose.Schema({
  name: String,
  teams: [String],
  rounds: [[MatchSchema]],   // array of matchday arrays
  currentMatchday: { type: Number, default: 0 },
  allDone: { type: Boolean, default: false }
}, { _id: false });

// ── Fixtures subdocument ──
const FixturesSchema = new mongoose.Schema({
  type: { type: String, enum: ['league', 'knockout', 'group'] },
  players: [String],

  // League
  rounds: { type: [[MatchSchema]], default: undefined },
  leagueRounds: Number,
  totalMatchdays: Number,
  totalMatches: Number,
  currentMatchday: { type: Number, default: 0 },

  // Knockout
  cur: Number,
  done: Boolean,
  champion: String,

  // Group Stage
  groups: [GroupSchema],
  groupQualifiers: Number,
  groupSize: Number,
  totalQualifiers: Number,
  byeCount: Number,
  koRounds: [KORoundSchema],
  koCur: Number,
  koStarted: Boolean
}, { _id: false });

// ── Main Tournament schema ──
const TournamentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: [true, 'Tournament name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  fmt: {
    type: String,
    enum: ['league', 'knockout', 'group'],
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'completed', 'cancelled'],
    default: 'active',
    index: true
  },
  players: [String],
  leagueRounds: { type: Number, default: 1 },
  groupQualifiers: { type: Number, default: 2 },
  groupSize: { type: Number, default: 4 },

  // Fixture data (full match tree)
  fix: FixturesSchema,

  // Goals scored per team
  goals: {
    type: Map,
    of: Number,
    default: {}
  },
  // Goals conceded per team
  conceded: {
    type: Map,
    of: Number,
    default: {}
  },

  // Champion
  champion: { type: String, default: null }
}, {
  timestamps: true
});

// Index for fast user tournament lookup
TournamentSchema.index({ userId: 1, createdAt: -1 });
TournamentSchema.index({ userId: 1, status: 1 });

module.exports = mongoose.model('Tournament', TournamentSchema);
