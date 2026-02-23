import express from 'express';
import session from 'express-session';
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Confession from './models/Confession.js';

dotenv.config();
const app = express();

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/confessionwall')
    .then(() => console.log('✅ MongoDB connected'))
    .catch(err => console.error('❌ MongoDB connection error:', err));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use(session({
    secret: process.env.SESSION_SECRET || 'hello123',
    resave: false,
    saveUninitialized: false
}));

// Passport
app.use(passport.initialize());
app.use(passport.session());

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: 'http://localhost:3000/auth/google/callback'
}, (accessToken, refreshToken, profile, done) => {
    done(null, profile);
}));

// Auth middleware
function isAuthenticated(req, res, next) {
    if (req.isAuthenticated()) return next();
    res.status(401).json({ message: 'Not logged in' });
}

// ─── AUTH ROUTES ────────────────────────────────────────────────────────────

app.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

app.get('/auth/google/callback',
    passport.authenticate('google', { failureRedirect: '/' }),
    (req, res) => res.redirect('/dashboard')
);

app.get('/logout', (req, res) => {
    req.logout(() => res.redirect('/'));
});

app.get('/user', (req, res) => {
    if (req.isAuthenticated()) return res.json(req.user);
    res.status(401).json({ message: 'Not logged in' });
});

app.get('/dashboard', (req, res) => {
    if (!req.isAuthenticated()) return res.redirect('/');
    res.sendFile(process.cwd() + '/public/dashboard.html');
});

app.get('/history', (req, res) => {
    if (!req.isAuthenticated()) return res.redirect('/');
    res.sendFile(process.cwd() + '/public/history.html');
});

// ─── CONFESSION ROUTES ───────────────────────────────────────────────────────

// GET all confessions (newest first)
app.get('/confessions', async (req, res) => {
    try {
        const confessions = await Confession.find()
            .select('-secretCode')   // never expose the secret code
            .sort({ createdAt: -1 });
        res.json(confessions);
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// POST create confession (must be logged in)
app.post('/confessions', isAuthenticated, async (req, res) => {
    const { text, secretCode, category } = req.body;

    if (!text || !secretCode) {
        return res.status(400).json({ message: 'Text and secret code are required' });
    }
    if (secretCode.length < 4) {
        return res.status(400).json({ message: 'Secret code must be at least 4 characters' });
    }

    try {
        const confession = new Confession({
            text,
            secretCode,
            category: category || 'General',
            userId: req.user.id
        });
        await confession.save();
        const saved = confession.toObject();
        delete saved.secretCode;
        res.status(201).json(saved);
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// PUT update confession (secret code required)
app.put('/confessions/:id', async (req, res) => {
    const { secretCode, text } = req.body;
    try {
        const confession = await Confession.findById(req.params.id);
        if (!confession) return res.status(404).json({ message: 'Confession not found' });
        if (confession.secretCode !== secretCode) {
            return res.status(403).json({ message: '❌ Wrong secret code!' });
        }
        confession.text = text;
        await confession.save();
        const updated = confession.toObject();
        delete updated.secretCode;
        res.json(updated);
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE confession (secret code required)
app.delete('/confessions/:id', async (req, res) => {
    const { secretCode } = req.body;
    try {
        const confession = await Confession.findById(req.params.id);
        if (!confession) return res.status(404).json({ message: 'Confession not found' });
        if (confession.secretCode !== secretCode) {
            return res.status(403).json({ message: '❌ Wrong secret code!' });
        }
        await confession.deleteOne();
        res.json({ message: 'Confession deleted' });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// POST add reaction
app.post('/confessions/:id/react', async (req, res) => {
    const { type } = req.body; // 'like', 'love', or 'laugh'
    const validTypes = ['like', 'love', 'laugh'];
    if (!validTypes.includes(type)) {
        return res.status(400).json({ message: 'Invalid reaction type' });
    }
    try {
        const update = { $inc: { [`reactions.${type}`]: 1 } };
        const confession = await Confession.findByIdAndUpdate(req.params.id, update, { new: true })
            .select('-secretCode');
        if (!confession) return res.status(404).json({ message: 'Confession not found' });
        res.json(confession.reactions);
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── START SERVER ────────────────────────────────────────────────────────────
app.listen(3000, () => {
    console.log('🚀 Server running on http://localhost:3000');
});