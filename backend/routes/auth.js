// Kullanıcı girişi, oturum bilgisi ve şifre değiştirme.
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../db');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config');
const { auth } = require('../middleware/auth');
const { check, clean, httpError } = require('../utils');

// Kaba kuvvet saldırılarına karşı: 5 hatalı denemeden sonra 5 dakika kilit
const MAX_ATTEMPTS = 5;
const LOCK_MS = 5 * 60 * 1000;
const attempts = new Map(); // kullanıcıAdı -> { count, until, expires }

// Süresi dolan kayıtlar silinir; böylece sayaç bellekte süresiz büyümez
function purgeExpired(now = Date.now()) {
  for (const [name, a] of attempts) if (a.expires <= now) attempts.delete(name);
}

const publicUser = (u) => ({ id: u.id, username: u.username, full_name: u.full_name, role: u.role });

router.post('/login', (req, res) => {
  const username = clean(req.body?.username)?.toLowerCase();
  const password = req.body?.password;
  check(username && password, 'Kullanıcı adı ve şifre zorunludur.');

  purgeExpired();
  const info = attempts.get(username);
  if (info?.until && info.until > Date.now()) {
    const min = Math.ceil((info.until - Date.now()) / 60000);
    throw httpError(429, `Çok fazla hatalı deneme yapıldı. Lütfen ${min} dakika sonra tekrar deneyin.`);
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
    const count = (info?.count || 0) + 1;
    const expires = Date.now() + LOCK_MS;
    if (count >= MAX_ATTEMPTS) {
      attempts.set(username, { count: 0, until: expires, expires });
      throw httpError(429, 'Çok fazla hatalı deneme yapıldı. Hesap 5 dakika süreyle kilitlendi.');
    }
    attempts.set(username, { count, until: null, expires });
    throw httpError(401, `Kullanıcı adı veya şifre hatalı. Kalan deneme hakkı: ${MAX_ATTEMPTS - count}`);
  }

  attempts.delete(username);
  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
  res.json({ token, user: publicUser(user) });
});

router.get('/me', auth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.post('/change-password', auth, (req, res) => {
  const { current_password, new_password } = req.body || {};
  check(current_password && new_password, 'Mevcut ve yeni şifre zorunludur.');
  check(String(new_password).length >= 6, 'Yeni şifre en az 6 karakter olmalıdır.');
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(String(current_password), user.password_hash)) {
    throw httpError(400, 'Mevcut şifre hatalı.');
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
    .run(bcrypt.hashSync(String(new_password), 10), user.id);
  res.json({ message: 'Şifreniz başarıyla değiştirildi.' });
});

module.exports = router;
