import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { Server } from 'socket.io';
import 'dotenv/config';

import { pool } from './db.js';
import { signJwt, requireAuth } from './middleware/auth.js';
import { attachSocketHandlers } from './socket.js';

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' } });

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json());
const upload = multer({ dest: 'uploads/' });

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.get('/api/doctors', async (req, res) => {
  const { city = '', speciality = '' } = req.query;
  let sql = 'SELECT * FROM v_top_doctors WHERE 1=1';
  const params = [];
  if (city) {
    sql += ' AND LOWER(city) = LOWER(?)';
    params.push(city);
  }
  if (speciality) {
    sql += ' AND LOWER(speciality) = LOWER(?)';
    params.push(speciality);
  }
  const [rows] = await pool.query(sql, params);
  res.json({ doctors: rows });
});

app.get('/api/hospitals', async (_req, res) => {
  const [rows] = await pool.query('SELECT * FROM hospitals ORDER BY rating DESC');
  res.json({ hospitals: rows });
});

app.post('/api/auth/patient/register', async (req, res) => {
  const { fullName, age, mobile, email, address, city, pincode, password } = req.body || {};
  const hash = await bcrypt.hash(String(password), 10);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [uRes] = await conn.query(
      'INSERT INTO users (role, full_name, email, mobile, password_hash) VALUES (?, ?, ?, ?, ?)',
      ['patient', fullName, email || null, mobile, hash]
    );
    const [pRes] = await conn.query(
      'INSERT INTO patients (user_id, age, address, city, pincode) VALUES (?, ?, ?, ?, ?)',
      [uRes.insertId, Number(age), address, city, pincode]
    );
    await conn.commit();
    const token = signJwt({ userId: uRes.insertId, profileId: pRes.insertId, role: 'patient', name: fullName });
    res.status(201).json({ token });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ error: err.message });
  } finally {
    conn.release();
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { identifier, password } = req.body || {};
  const [rows] = await pool.query(
    'SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR mobile = ? LIMIT 1',
    [identifier, identifier]
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(String(password), user.password_hash))) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const table = user.role === 'doctor' ? 'doctors' : 'patients';
  const [profRows] = await pool.query(`SELECT id FROM ${table} WHERE user_id = ? LIMIT 1`, [user.id]);
  const token = signJwt({
    userId: user.id,
    profileId: profRows[0]?.id,
    role: user.role,
    name: user.full_name,
  });
  res.json({ token, role: user.role, name: user.full_name });
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const { identifier } = req.body || {};
  const otp = String(crypto.randomInt(100000, 999999));
  await pool.query(
    'INSERT INTO otp_tokens (identifier, otp_code, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))',
    [identifier, otp]
  );
  res.json({ message: 'OTP generated', demoOtpPreview: otp });
});

app.post('/api/patient/appointments', requireAuth(['patient']), async (req, res) => {
  const { doctorId, hospitalId, appointmentDate, slotTime, visitType, selectedCity, notes } = req.body;
  try {
    await pool.query(
      'CALL sp_book_appointment(?, ?, ?, ?, ?, ?, ?, ?, @appt_id)',
      [req.user.profileId, doctorId, hospitalId, appointmentDate, slotTime, visitType, selectedCity, notes || null]
    );
    const [[out]] = await pool.query('SELECT @appt_id AS appointmentId');
    res.status(201).json(out);
  } catch (err) {
    res.status(409).json({ error: err.message });
  }
});

app.post('/api/ml/predict-disease', async (req, res) => {
  const mlUrl = process.env.ML_SERVICE_URL || 'http://127.0.0.1:5001';
  const r = await fetch(`${mlUrl}/predict-disease`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req.body),
  });
  res.status(r.status).json(await r.json());
});

app.post('/api/ml/recommend-hospitals', async (req, res) => {
  const mlUrl = process.env.ML_SERVICE_URL || 'http://127.0.0.1:5001';
  const [hospitals] = await pool.query(`
    SELECT h.*, (SELECT COUNT(*) FROM availability_slots av WHERE av.hospital_id = h.id AND av.is_available = TRUE) AS availableSlotsCount
    FROM hospitals h
  `);
  const r = await fetch(`${mlUrl}/recommend-hospitals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...req.body, hospitals }),
  });
  res.status(r.status).json(await r.json());
});

app.post('/api/reports', requireAuth(['patient']), upload.single('reportFile'), async (req, res) => {
  await pool.query(
    'INSERT INTO reports (patient_id, title, report_type, file_url, file_name) VALUES (?, ?, ?, ?, ?)',
    [req.user.profileId, req.body.title, req.body.reportType || 'Diagnosis Report', `/uploads/${req.file.filename}`, req.file.originalname]
  );
  res.status(201).json({ message: 'Report uploaded' });
});

attachSocketHandlers(io);

const PORT = Number(process.env.PORT || 4000);
server.listen(PORT, () => console.log(`Get Well Soon Node API running on :${PORT}`));
