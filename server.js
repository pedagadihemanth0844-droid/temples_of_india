const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PASSWORD = process.env.ADMIN_PASSWORD;
if (!PASSWORD || PASSWORD.length < 8) {
  console.error('Set ADMIN_PASSWORD (8 or more characters) and start again.');
  process.exit(1);
}
const DATA = path.join(__dirname, 'data', 'temples.json');
const IMAGES = path.join(__dirname, 'public', 'images');
fs.mkdirSync(IMAGES, { recursive: true });
const read = () => JSON.parse(fs.readFileSync(DATA, 'utf8'));
const write = list => { fs.writeFileSync(DATA + '.tmp', JSON.stringify(list, null, 1)); fs.renameSync(DATA + '.tmp', DATA); };
const hash = v => crypto.createHash('sha256').update(String(v)).digest();
const FIELDS = ['name', 'city', 'state', 'deity', 'history', 'rituals', 'festivals', 'timings'];
const sessions = new Map();
let fails = 0, lockedUntil = 0;

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.get('/api/temples', (req, res) => res.json(read()));

app.post('/api/login', express.json(), (req, res) => {
  if (Date.now() < lockedUntil) return res.status(429).json({ error: 'Too many attempts. Wait a minute.' });
  if (!crypto.timingSafeEqual(hash(req.body.password), hash(PASSWORD))) {
    if (++fails >= 5) { fails = 0; lockedUntil = Date.now() + 60000; }
    return res.status(401).json({ error: 'Wrong password' });
  }
  fails = 0;
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + 8 * 3600e3);
  res.json({ token });
});

const auth = (req, res, next) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  if (sessions.get(token) > Date.now()) return next();
  res.status(401).json({ error: 'Please log in again' });
};

app.put('/api/temples/:id', auth, express.json({ limit: '8mb' }), (req, res) => {
  const { id } = req.params;
  if (!/^[a-z0-9-]{2,60}$/.test(id)) return res.status(400).json({ error: 'ID: use small letters, numbers and hyphens' });
  const list = read();
  const i = list.findIndex(t => t.id === id);
  if (req.body.isNew && i >= 0) return res.status(409).json({ error: 'That ID already exists' });
  const temple = { id, photo: i >= 0 ? list[i].photo : `images/${id}.jpg` };
  for (const f of FIELDS) temple[f] = String(req.body[f] || '').trim();
  if (!temple.name || !temple.city || !temple.state) return res.status(400).json({ error: 'Name, city and state are required' });
  if (req.body.image) {
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(req.body.image);
    if (!m) return res.status(400).json({ error: 'Photo must be JPG, PNG or WebP' });
    const file = `${id}-${Date.now()}.${m[1]}`;
    fs.writeFileSync(path.join(IMAGES, file), Buffer.from(m[2], 'base64'));
    temple.photo = `images/${file}`;
  }
  if (i >= 0) list[i] = temple; else list.push(temple);
  write(list);
  res.json(temple);
});

app.delete('/api/temples/:id', auth, (req, res) => {
  write(read().filter(t => t.id !== req.params.id));
  res.json({ ok: true });
});

app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.status === 413 ? 'Photo is too large (5 MB maximum)' : 'Request failed' }));
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Open http://localhost:${PORT}`));
