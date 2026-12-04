import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import multer from 'multer';
import { Server as SocketIOServer } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import 'dotenv/config';

import { pool, testDatabaseConnection, allowedOrigins } from './server/mysql.ts';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  requireAuth,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  predictDiseaseFromSymptoms,
  rankHospitals,
  KNOWN_SYMPTOMS,
  type HospitalCandidate,
} from './server/mlEngine.ts';


type DbRow = RowDataPacket & Record<string, any>;
async function queryRows<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  const [rows] = await pool.execute<T[]>(sql, params as any[]);
  return rows;
}
async function queryOne<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  const rows = await queryRows<T>(sql, params);
  return rows[0];
}
async function execute(sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
  const [result] = await pool.execute<ResultSetHeader>(sql, params as any[]);
  return result;
}

// Process-local deduplication: entries expire after 24 hours and the cache is
// capped at 10,000 keys. Restarts and multiple server instances have separate caches.
const chatDeduplication = new Map<string, number>();
const CHAT_DEDUP_TTL_MS = 24 * 60 * 60 * 1000;
const CHAT_DEDUP_MAX_ENTRIES = 10_000;
let lastChatCacheCleanup = 0;
function hasRecentChatMessage(key: string): boolean {
  const now = Date.now();
  if (now - lastChatCacheCleanup > 60_000) {
    for (const [cacheKey, expiresAt] of chatDeduplication) if (expiresAt <= now) chatDeduplication.delete(cacheKey);
    lastChatCacheCleanup = now;
  }
  return (chatDeduplication.get(key) || 0) > now;
}
function rememberChatMessage(key: string): void {
  const now = Date.now();
  if (chatDeduplication.size >= CHAT_DEDUP_MAX_ENTRIES) {
    for (const [cacheKey, expiresAt] of chatDeduplication) {
      if (expiresAt <= now || chatDeduplication.size >= CHAT_DEDUP_MAX_ENTRIES * 0.8) chatDeduplication.delete(cacheKey);
      if (chatDeduplication.size < CHAT_DEDUP_MAX_ENTRIES * 0.8) break;
    }
  }
  chatDeduplication.set(key, now + CHAT_DEDUP_TTL_MS);
}
function forgetChatMessage(key: string): void { chatDeduplication.delete(key); }

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
  },
});

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  }
  if (req.method === 'OPTIONS') { res.sendStatus(origin && !allowedOrigins.includes(origin) ? 403 : 204); return; }
  next();
});

app.use(express.json({ limit: '4mb' }));

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.bin';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXTENSIONS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, PNG, JPG, JPEG, and WEBP files are allowed'));
    }
  },
});

app.get('/api/uploads/:filename', async (req, res) => {
  const filename = path.basename(String(req.params.filename || ''));
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }
  res.sendFile(resolved);
});

// ==========================================
// PUBLIC / GENERAL PORTAL ROUTES
// ==========================================

app.get('/api/health', async (_req, res) => {
  res.json({ status: 'ok', service: 'get-well-soon-api' });
});

app.get('/api/meta', async (_req, res) => {
  const cities = await queryRows(`SELECT DISTINCT city FROM hospitals ORDER BY city ASC`, []) as Array<{ city: string }>;
  const specialities = await queryRows(`SELECT id, name, description FROM specialities ORDER BY name ASC`, []);
  res.json({
    cities: cities.map((c) => c.city),
    specialities,
    knownSymptoms: KNOWN_SYMPTOMS,
  });
});

app.get('/api/doctors', async (req, res) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const speciality = typeof req.query.speciality === 'string' ? req.query.speciality.trim() : '';
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  let sql = `
    SELECT
      d.id, u.full_name, u.email, u.mobile, d.age, d.degree,
      s.name AS speciality, d.experience_years, d.working_hospital_name,
      d.city, d.profile_photo_url, d.consultation_fee, d.rating, d.total_reviews,
      d.approval_status,
      (SELECT hospital_id FROM doctor_hospital dh WHERE dh.doctor_id = d.id AND dh.is_primary = 1 LIMIT 1) AS primary_hospital_id
    FROM doctors d
    JOIN users u ON u.id = d.user_id
    JOIN specialities s ON s.id = d.speciality_id
    WHERE d.approval_status = 'Approved'
  `;
  const params: Array<string | number> = [];

  if (city && city !== 'All') {
    sql += ` AND LOWER(d.city) = LOWER(?)`;
    params.push(city);
  }
  if (speciality && speciality !== 'All') {
    sql += ` AND LOWER(s.name) = LOWER(?)`;
    params.push(speciality);
  }
  if (search) {
    sql += ` AND (LOWER(u.full_name) LIKE LOWER(?) OR LOWER(s.name) LIKE LOWER(?) OR LOWER(d.working_hospital_name) LIKE LOWER(?) OR LOWER(d.degree) LIKE LOWER(?))`;
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }

  sql += ` ORDER BY d.rating DESC, d.experience_years DESC`;
  const doctors = await queryRows(sql, [...params]);
  res.json({ doctors });
});

app.get('/api/doctors/:id/slots', async (req, res) => {
  const doctorId = Number(req.params.id);
  const date = typeof req.query.date === 'string' ? req.query.date : '';
  let sql = `
    SELECT id, doctor_id, hospital_id, slot_date, slot_time, is_available
    FROM availability_slots
    WHERE doctor_id = ?
  `;
  const params: Array<string | number> = [doctorId];
  if (date) {
    sql += ` AND slot_date = ?`;
    params.push(date);
  }
  sql += ` ORDER BY slot_date ASC, slot_time ASC`;
  const slots = await queryRows(sql, [...params]);
  res.json({ slots });
});

app.get('/api/hospitals', async (req, res) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  let sql = `
    SELECT h.*,
      (SELECT image_url FROM hospital_images hi WHERE hi.hospital_id = h.id AND hi.is_primary = 1 LIMIT 1) AS primary_image
    FROM hospitals h
    WHERE 1=1
  `;
  const params: Array<string> = [];
  if (city && city !== 'All') {
    sql += ` AND LOWER(h.city) = LOWER(?)`;
    params.push(city);
  }
  if (search) {
    sql += ` AND (LOWER(h.name) LIKE LOWER(?) OR LOWER(h.city) LIKE LOWER(?) OR EXISTS (
      SELECT 1 FROM hospital_departments hd JOIN specialities s ON s.id = hd.speciality_id
      WHERE hd.hospital_id = h.id AND LOWER(s.name) LIKE LOWER(?)
    ))`;
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  sql += ` ORDER BY h.rating DESC`;
  const rows = await queryRows(sql, [...params]) as Array<Record<string, unknown>>;
  const departmentRows = await queryRows(`SELECT hd.hospital_id, s.name FROM hospital_departments hd JOIN specialities s ON s.id = hd.speciality_id ORDER BY s.name`, []);
  const departmentsByHospital = new Map<number, string[]>();
  for (const row of departmentRows) {
    const key = Number(row.hospital_id);
    departmentsByHospital.set(key, [...(departmentsByHospital.get(key) || []), String(row.name)]);
  }
  const hospitals = rows.map((h) => ({ ...h, departments: departmentsByHospital.get(Number(h.id)) || [] }));
  res.json({ hospitals });
});

app.get('/api/hospitals/:id', async (req, res) => {
  const id = Number(req.params.id);
  const hospital = await queryOne(`SELECT * FROM hospitals WHERE id = ?`, [id]) as
    | Record<string, unknown>
    | undefined;
  if (!hospital) {
    res.status(404).json({ error: 'Hospital not found' });
    return;
  }
  const images = await queryRows(`SELECT id, image_url, caption, is_primary FROM hospital_images WHERE hospital_id = ?`, [id]);
  const doctors = await queryRows(`
      SELECT d.id, u.full_name, d.age, d.degree, s.name AS speciality,
             d.experience_years, d.profile_photo_url, d.consultation_fee, d.rating
      FROM doctor_hospital dh
      JOIN doctors d ON d.id = dh.doctor_id
      JOIN users u ON u.id = d.user_id
      JOIN specialities s ON s.id = d.speciality_id
      WHERE dh.hospital_id = ? AND d.approval_status = 'Approved'
    `, [id]);

  res.json({
    hospital: {
      ...hospital,
      departments: (await queryRows(`SELECT s.name FROM hospital_departments hd JOIN specialities s ON s.id = hd.speciality_id WHERE hd.hospital_id = ? ORDER BY s.name`, [id])).map((row) => String(row.name)),
      images,
      doctors,
    },
  });
});

app.post('/api/hospitals/:id/inquiries', async (req, res) => {
  const hospitalId = Number(req.params.id);
  const { callerName, callerPhone, message } = req.body || {};
  if (!callerName || !callerPhone || !message) {
    res.status(400).json({ error: 'Name, phone number, and inquiry message are required' });
    return;
  }
  const exists = await queryOne(`SELECT id, name, reception_phone FROM hospitals WHERE id = ?`, [hospitalId]) as
    | { id: number; name: string; reception_phone: string }
    | undefined;
  if (!exists) {
    res.status(404).json({ error: 'Hospital not found' });
    return;
  }
  await execute(`INSERT INTO hospital_inquiries (hospital_id, caller_name, caller_phone, inquiry_message) VALUES (?, ?, ?, ?)`, [hospitalId, String(callerName).trim(), String(callerPhone).trim(), String(message).trim()]);

  res.status(201).json({
    message: `Inquiry logged for ${exists.name}. You can also call reception directly at ${exists.reception_phone}.`,
  });
});

// ==========================================
// AUTHENTICATION & OTP FORGOT PASSWORD
// ==========================================

app.post('/api/auth/patient/register', async (req, res) => {
  const { fullName, age, mobile, email, address, city, pincode, password } = req.body || {};
  if (!fullName || !age || !mobile || !address || !city || !pincode || !password) {
    res.status(400).json({ error: 'All required patient profile fields must be provided' });
    return;
  }
  if (String(password).length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters' });
    return;
  }

  const cleanMobile = String(mobile).trim();
  const cleanEmail = email && String(email).trim() ? String(email).trim().toLowerCase() : null;

  const existing = await queryOne(`SELECT id FROM users WHERE mobile = ? OR (email IS NOT NULL AND email = ?)`, [cleanMobile, cleanEmail]);
  if (existing) {
    res.status(409).json({ error: 'An account with this mobile number or email already exists' });
    return;
  }

  const passwordHash = hashPassword(String(password));
  const connection = await pool.getConnection();
  let userId: number;
  let patientId: number;
  try {
    await connection.beginTransaction();
    const [uRes] = await connection.execute<ResultSetHeader>(`INSERT INTO users (role, full_name, email, mobile, password_hash) VALUES ('patient', ?, ?, ?, ?)`, [String(fullName).trim(), cleanEmail, cleanMobile, passwordHash]);
    userId = Number(uRes.insertId);
    const [pRes] = await connection.execute<ResultSetHeader>(`INSERT INTO patients (user_id, age, address, city, pincode) VALUES (?, ?, ?, ?, ?)`, [userId, Number(age), String(address).trim(), String(city).trim(), String(pincode).trim()]);
    patientId = Number(pRes.insertId);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  const token = signToken({
    userId,
    role: 'patient',
    email: cleanEmail,
    mobile: cleanMobile,
    name: String(fullName).trim(),
    profileId: patientId,
  });

  res.status(201).json({
    token,
    user: {
      userId,
      patientId,
      role: 'patient',
      fullName: String(fullName).trim(),
      email: cleanEmail,
      mobile: cleanMobile,
      age: Number(age),
      address: String(address).trim(),
      city: String(city).trim(),
      pincode: String(pincode).trim(),
    },
  });
});

app.post(
  '/api/auth/doctor/register',
  upload.fields([
    { name: 'profilePhoto', maxCount: 1 },
    { name: 'proofDocument', maxCount: 1 },
  ]),
  async (req, res) => {
    const {
      fullName,
      age,
      mobile,
      email,
      degree,
      speciality,
      experienceYears,
      workingHospitalName,
      city,
      consultationFee,
      password,
    } = req.body || {};

    if (
      !fullName ||
      !age ||
      !mobile ||
      !email ||
      !degree ||
      !speciality ||
      !experienceYears ||
      !workingHospitalName ||
      !city ||
      !password
    ) {
      res.status(400).json({ error: 'Please complete all required doctor registration fields' });
      return;
    }

    const cleanMobile = String(mobile).trim();
    const cleanEmail = String(email).trim().toLowerCase();

    const existing = await queryOne(`SELECT id FROM users WHERE mobile = ? OR email = ?`, [cleanMobile, cleanEmail]);
    if (existing) {
      res.status(409).json({ error: 'A user with this official mobile or email already exists' });
      return;
    }

    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const photoFile = files?.profilePhoto?.[0];
    const proofFile = files?.proofDocument?.[0];

    if (!proofFile) {
      res.status(400).json({ error: 'Degree certificate / Medical Council ID / College proof upload is required' });
      return;
    }

    let specRow = await queryOne(`SELECT id FROM specialities WHERE LOWER(name) = LOWER(?)`, [String(speciality).trim()]) as
      | { id: number }
      | undefined;
    if (!specRow) {
      const sRes = await execute(`INSERT INTO specialities (name, description) VALUES (?, ?)`, [String(speciality).trim(), 'Specialist clinical practice']);
      specRow = { id: Number(sRes.insertId) };
    }

    const passwordHash = hashPassword(String(password));
    const uRes = await execute(`INSERT INTO users (role, full_name, email, mobile, password_hash) VALUES ('doctor', ?, ?, ?, ?)`, [String(fullName).trim(), cleanEmail, cleanMobile, passwordHash]);
    const userId = Number(uRes.insertId);

    const photoUrl = photoFile
      ? `/api/uploads/${photoFile.filename}`
      : '/src/assets/images/doctor_neuro_male_1795280568664.jpg';
    const proofUrl = `/api/uploads/${proofFile.filename}`;

    const dRes = await execute(`INSERT INTO doctors (user_id, age, degree, speciality_id, experience_years, working_hospital_name, city, profile_photo_url, consultation_fee, approval_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`, [userId, Number(age), String(degree).trim(), specRow.id, Number(experienceYears), String(workingHospitalName).trim(), String(city).trim(), photoUrl, Number(consultationFee || 700)]);
    const doctorId = Number(dRes.insertId);

    await execute(`INSERT INTO doctor_documents (doctor_id, document_type, file_url, file_name) VALUES (?, ?, ?, ?)`, [doctorId, 'Degree Certificate / Medical Council Proof', proofUrl, proofFile.originalname]);

    // Link to matching hospital in that city if one exists
    const hospRow = await queryOne(`SELECT id FROM hospitals WHERE LOWER(city) = LOWER(?) LIMIT 1`, [String(city).trim()]) as { id: number } | undefined;
    if (hospRow) {
      await execute(`INSERT IGNORE INTO doctor_hospital (doctor_id, hospital_id, is_primary) VALUES (?, ?, 1)`, [doctorId, hospRow.id]);
    }

    const token = signToken({
      userId,
      role: 'doctor',
      email: cleanEmail,
      mobile: cleanMobile,
      name: String(fullName).trim(),
      profileId: doctorId,
    });

    res.status(201).json({
      token,
      message: 'Registration submitted. Your profile is Pending admin verification of your uploaded proof.',
      user: {
        userId,
        doctorId,
        role: 'doctor',
        fullName: String(fullName).trim(),
        email: cleanEmail,
        mobile: cleanMobile,
        approvalStatus: 'Pending',
      },
    });
  }
);

app.post('/api/auth/login', async (req, res) => {
  const { identifier, password, expectedRole } = req.body || {};
  if (!identifier || !password) {
    res.status(400).json({ error: 'Email/mobile and password are required' });
    return;
  }

  const clean = String(identifier).trim();
  const user = await queryOne(`SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR mobile = ?`, [clean, clean]) as
    | {
        id: number;
        role: 'patient' | 'doctor' | 'admin';
        full_name: string;
        email: string | null;
        mobile: string;
        password_hash: string;
      }
    | undefined;

  if (!user || !verifyPassword(String(password), user.password_hash)) {
    res.status(401).json({ error: 'Invalid credentials. Please check your email/mobile and password.' });
    return;
  }

  if (expectedRole && user.role !== expectedRole) {
    res.status(403).json({ error: `This account belongs to the ${user.role} portal.` });
    return;
  }

  if (user.role === 'patient') {
    const p = await queryOne(`SELECT * FROM patients WHERE user_id = ?`, [user.id]) as Record<string, unknown>;
    const token = signToken({
      userId: user.id,
      role: 'patient',
      email: user.email,
      mobile: user.mobile,
      name: user.full_name,
      profileId: Number(p.id),
    });
    res.json({
      token,
      user: {
        userId: user.id,
        patientId: p.id,
        role: 'patient',
        fullName: user.full_name,
        email: user.email,
        mobile: user.mobile,
        age: p.age,
        address: p.address,
        city: p.city,
        pincode: p.pincode,
      },
    });
    return;
  }

  if (user.role === 'doctor') {
    const d = await queryOne(`SELECT d.*, s.name AS speciality
         FROM doctors d JOIN specialities s ON s.id = d.speciality_id
         WHERE d.user_id = ?`, [user.id]) as Record<string, unknown>;
    const token = signToken({
      userId: user.id,
      role: 'doctor',
      email: user.email,
      mobile: user.mobile,
      name: user.full_name,
      profileId: Number(d.id),
    });
    res.json({
      token,
      user: {
        userId: user.id,
        doctorId: d.id,
        role: 'doctor',
        fullName: user.full_name,
        email: user.email,
        mobile: user.mobile,
        age: d.age,
        degree: d.degree,
        speciality: d.speciality,
        experienceYears: d.experience_years,
        workingHospitalName: d.working_hospital_name,
        city: d.city,
        profilePhotoUrl: d.profile_photo_url,
        consultationFee: d.consultation_fee,
        rating: d.rating,
        approvalStatus: d.approval_status,
        rejectionReason: d.rejection_reason,
      },
    });
    return;
  }

  res.status(400).json({ error: 'Use the admin verification login endpoint for admin access' });
});

app.get('/api/auth/me', requireAuth(), async (req: AuthenticatedRequest, res) => {
  const u = req.user!;
  if (u.role === 'patient') {
    const row = await queryOne(`SELECT u.id AS userId, p.id AS patientId, u.role, u.full_name AS fullName, u.email, u.mobile,
                p.age, p.address, p.city, p.pincode
         FROM users u JOIN patients p ON p.user_id = u.id WHERE u.id = ?`, [u.userId]);
    res.json({ user: row });
    return;
  }
  if (u.role === 'doctor') {
    const row = await queryOne(`SELECT u.id AS userId, d.id AS doctorId, u.role, u.full_name AS fullName, u.email, u.mobile,
                d.age, d.degree, s.name AS speciality, d.experience_years AS experienceYears,
                d.working_hospital_name AS workingHospitalName, d.city, d.profile_photo_url AS profilePhotoUrl,
                d.consultation_fee AS consultationFee, d.rating, d.approval_status AS approvalStatus,
                d.rejection_reason AS rejectionReason
         FROM users u JOIN doctors d ON d.user_id = u.id JOIN specialities s ON s.id = d.speciality_id WHERE u.id = ?`, [u.userId]);
    res.json({ user: row });
    return;
  }
  res.json({ user: u });
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const { identifier } = req.body || {};
  if (!identifier) {
    res.status(400).json({ error: 'Please enter your registered email or mobile number' });
    return;
  }
  const clean = String(identifier).trim();
  const user = await queryOne(`SELECT id, full_name, email, mobile FROM users WHERE LOWER(email) = LOWER(?) OR mobile = ?`, [clean, clean]) as { id: number; full_name: string; email: string | null; mobile: string } | undefined;

  if (!user) {
    res.status(404).json({ error: 'No account found with that email or mobile number' });
    return;
  }

  const otpCode = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');

  await execute(`INSERT INTO otp_tokens (identifier, otp_code, expires_at) VALUES (?, ?, ?)`, [clean, otpCode, expiresAt]);

  res.json({
    message: `A 6-digit OTP has been sent to ${clean}.`,
    demoOtpPreview: otpCode,
    expiresInMinutes: 10,
  });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { identifier, otpCode, newPassword } = req.body || {};
  if (!identifier || !otpCode || !newPassword) {
    res.status(400).json({ error: 'Identifier, OTP code, and new password are required' });
    return;
  }
  if (String(newPassword).length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters' });
    return;
  }

  const clean = String(identifier).trim();
  const tokenRow = await queryOne(`SELECT * FROM otp_tokens WHERE identifier = ? AND otp_code = ? AND used = 0 ORDER BY id DESC LIMIT 1`, [clean, String(otpCode).trim()]) as { id: number; expires_at: string } | undefined;

  if (!tokenRow || new Date(tokenRow.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'Invalid or expired OTP code' });
    return;
  }

  const user = await queryOne(`SELECT id FROM users WHERE LOWER(email) = LOWER(?) OR mobile = ?`, [clean, clean]) as { id: number } | undefined;

  if (!user) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  await execute(`UPDATE users SET password_hash = ? WHERE id = ?`, [hashPassword(String(newPassword)), user.id]);
  await execute(`UPDATE otp_tokens SET used = 1 WHERE id = ?`, [tokenRow.id]);

  res.json({ message: 'Password updated successfully. You can now log in with your new password.' });
});

// ==========================================
// ML MICROSERVICE ENDPOINTS (PROXY OR LOCAL)
// ==========================================

app.post('/api/ml/predict-disease', async (req, res) => {
  const { symptoms = [], freeText = '', age } = req.body || {};
  const mlUrl = process.env.ML_SERVICE_URL;

  if (mlUrl && mlUrl.startsWith('http')) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 1500);
      const r = await fetch(`${mlUrl}/predict-disease`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symptoms, freeText, age }),
        signal: controller.signal,
      });
      clearTimeout(t);
      if (r.ok) {
        const data = await r.json();
        res.json(data);
        return;
      }
    } catch {
      // Fallback to local statistical model when external Flask service is offline
    }
  }

  const result = predictDiseaseFromSymptoms({
    symptoms: Array.isArray(symptoms) ? symptoms.map(String) : [],
    freeText: String(freeText || ''),
    age: age ? Number(age) : undefined,
  });
  res.json(result);
});

app.post('/api/ml/recommend-hospitals', async (req, res) => {
  const { targetCity, speciality = '', patientCity = '' } = req.body || {};
  if (!targetCity) {
    res.status(400).json({ error: 'Target city is required' });
    return;
  }

  const rows = await queryRows(`
      SELECT h.*,
        (SELECT image_url FROM hospital_images hi WHERE hi.hospital_id = h.id AND hi.is_primary = 1 LIMIT 1) AS primary_image,
        (SELECT COUNT(*) FROM availability_slots av WHERE av.hospital_id = h.id AND av.is_available = 1) AS available_slots_count
      FROM hospitals h
    `, []) as Array<Record<string, unknown>>;

  const departmentRows = await queryRows(`SELECT hd.hospital_id, s.name FROM hospital_departments hd JOIN specialities s ON s.id = hd.speciality_id ORDER BY s.name`, []);
  const departmentsByHospital = new Map<number, string[]>();
  for (const row of departmentRows) {
    const key = Number(row.hospital_id);
    departmentsByHospital.set(key, [...(departmentsByHospital.get(key) || []), String(row.name)]);
  }
  const candidates: HospitalCandidate[] = await Promise.all(rows.map(async (h) => {
    let matchingDoctorsCount = 0;
    if (speciality) {
      const cRow = await queryOne(`SELECT COUNT(*) AS cnt FROM doctor_hospital dh
           JOIN doctors d ON d.id = dh.doctor_id
           JOIN specialities s ON s.id = d.speciality_id
           WHERE dh.hospital_id = ? AND d.approval_status = 'Approved' AND LOWER(s.name) LIKE LOWER(?)`, [Number(h.id), `%${String(speciality).trim()}%`]) as { cnt: number };
      matchingDoctorsCount = cRow.cnt;
    }

    return {
      id: Number(h.id),
      name: String(h.name),
      city: String(h.city),
      address: String(h.address),
      phone: String(h.reception_phone),
      rating: Number(h.rating),
      latitude: Number(h.latitude),
      longitude: Number(h.longitude),
      image_url: String(h.primary_image || '/src/assets/images/hospital_campus_exterior_1795280566618.jpg'),
      departments: departmentsByHospital.get(Number(h.id)) || [],
      availableSlotsCount: Number(h.available_slots_count || 0),
      matchingDoctorsCount,
    };
  }));

  const ranked = rankHospitals(candidates, String(targetCity).trim(), String(speciality || '').trim());
  const isRelocated =
    patientCity && String(patientCity).trim().toLowerCase() !== String(targetCity).trim().toLowerCase();

  res.json({
    targetCity,
    isRelocated: Boolean(isRelocated),
    recommendations: ranked.slice(0, 5),
  });
});

// ==========================================
// PATIENT PORTAL ROUTES
// ==========================================

app.get('/api/patient/appointments', requireAuth(['patient']), async (req: AuthenticatedRequest, res) => {
  const patientId = req.user!.profileId!;
  const appointments = await queryRows(`
      SELECT a.*, u.full_name AS doctor_name, d.degree AS doctor_degree,
             s.name AS speciality, d.profile_photo_url AS doctor_photo,
             d.consultation_fee, h.name AS hospital_name, h.address AS hospital_address,
             h.reception_phone AS hospital_phone,
             (SELECT id FROM reviews r WHERE r.appointment_id = a.id LIMIT 1) AS review_id
      FROM appointments a
      JOIN doctors d ON d.id = a.doctor_id
      JOIN users u ON u.id = d.user_id
      JOIN specialities s ON s.id = d.speciality_id
      JOIN hospitals h ON h.id = a.hospital_id
      WHERE a.patient_id = ?
      ORDER BY a.appointment_date DESC, a.id DESC
    `, [patientId]);

  const prescriptions = await queryRows(`
      SELECT p.*, u.full_name AS doctor_name, s.name AS speciality
      FROM prescriptions p
      JOIN doctors d ON d.id = p.doctor_id
      JOIN users u ON u.id = d.user_id
      JOIN specialities s ON s.id = d.speciality_id
      WHERE p.patient_id = ?
      ORDER BY p.created_at DESC
    `, [patientId]);

  const reminders = await queryRows(`
      SELECT rl.* FROM reminder_logs rl
      JOIN appointments a ON a.id = rl.appointment_id
      WHERE a.patient_id = ?
      ORDER BY rl.sent_at DESC LIMIT 10
    `, [patientId]);

  res.json({ appointments, prescriptions, reminders });
});

app.post('/api/patient/appointments', requireAuth(['patient']), async (req: AuthenticatedRequest, res) => {
  const patientId = req.user!.profileId!;
  const { doctorId, hospitalId, appointmentDate, slotTime, visitType, selectedCity, notes } = req.body || {};

  if (!doctorId || !hospitalId || !appointmentDate || !slotTime || !visitType || !selectedCity) {
    res.status(400).json({ error: 'Hospital, doctor, date, time slot, visit type, and city are required' });
    return;
  }

  const doc = await queryOne(`SELECT id, approval_status FROM doctors WHERE id = ?`, [Number(doctorId)]) as { id: number; approval_status: string } | undefined;
  if (!doc || doc.approval_status !== 'Approved') {
    res.status(400).json({ error: 'Selected doctor is not verified for appointments yet' });
    return;
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [slotRows] = await connection.execute<RowDataPacket[]>(`SELECT id, is_available FROM availability_slots
         WHERE doctor_id = ? AND hospital_id = ? AND slot_date = ? AND slot_time = ? FOR UPDATE`, [Number(doctorId), Number(hospitalId), String(appointmentDate), String(slotTime)]);
    const slotRow = slotRows[0] as { id: number; is_available: number } | undefined;
    const conflict = await queryOne(`SELECT id FROM appointments
       WHERE doctor_id = ? AND appointment_date = ? AND slot_time = ? AND status IN ('Pending', 'Confirmed', 'Completed')`, [Number(doctorId), String(appointmentDate), String(slotTime)]);
    if (conflict || !slotRow || !slotRow.is_available) {
      await connection.rollback();
      res.status(409).json({ error: 'This time slot is already booked. Please choose another slot.' });
      return;
    }
    const [aRes] = await connection.execute<ResultSetHeader>(`INSERT INTO appointments (patient_id, doctor_id, hospital_id, slot_id, appointment_date, slot_time, visit_type, selected_city, notes, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`, [patientId, Number(doctorId), Number(hospitalId), slotRow.id, String(appointmentDate), String(slotTime), String(visitType), String(selectedCity), notes ? String(notes).trim() : null]);
    await connection.execute(`UPDATE availability_slots SET is_available = 0 WHERE id = ?`, [slotRow.id]);
    await connection.commit();
    res.status(201).json({ appointmentId: Number(aRes.insertId), message: 'Appointment booked successfully.' });
  } catch (err) {
    await connection.rollback();
    res.status(409).json({ error: 'Slot conflict detected. Please pick another available time.' });
  } finally {
    connection.release();
  }
});

app.patch('/api/patient/appointments/:id', requireAuth(['patient']), async (req: AuthenticatedRequest, res) => {
  const patientId = req.user!.profileId!;
  const apptId = Number(req.params.id);
  const { action, appointmentDate, slotTime } = req.body || {};

  const appt = await queryOne(`SELECT * FROM appointments WHERE id = ? AND patient_id = ?`, [apptId, patientId]) as Record<string, unknown> | undefined;
  if (!appt) {
    res.status(404).json({ error: 'Appointment not found' });
    return;
  }

  if (action === 'cancel') {
    await execute(`UPDATE appointments SET status = 'Cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [apptId]);
    if (appt.slot_id) {
      await execute(`UPDATE availability_slots SET is_available = 1 WHERE id = ?`, [Number(appt.slot_id)]);
    }
    res.json({ message: 'Appointment cancelled and slot released.' });
    return;
  }

  if (action === 'reschedule') {
    if (!appointmentDate || !slotTime) {
      res.status(400).json({ error: 'New date and time slot are required to reschedule' });
      return;
    }
    const conflict = await queryOne(`SELECT id FROM appointments
         WHERE doctor_id = ? AND appointment_date = ? AND slot_time = ? AND status IN ('Pending', 'Confirmed') AND id != ?`, [Number(appt.doctor_id), String(appointmentDate), String(slotTime), apptId]);
    if (conflict) {
      res.status(409).json({ error: 'Requested slot is already booked' });
      return;
    }

    if (appt.slot_id) {
      await execute(`UPDATE availability_slots SET is_available = 1 WHERE id = ?`, [Number(appt.slot_id)]);
    }

    const newSlot = await queryOne(`SELECT id FROM availability_slots
         WHERE doctor_id = ? AND slot_date = ? AND slot_time = ? AND is_available = 1`, [Number(appt.doctor_id), String(appointmentDate), String(slotTime)]) as { id: number } | undefined;

    if (newSlot) {
      await execute(`UPDATE availability_slots SET is_available = 0 WHERE id = ?`, [newSlot.id]);
    }

    await execute(`UPDATE appointments
       SET appointment_date = ?, slot_time = ?, slot_id = ?, status = 'Pending', updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`, [String(appointmentDate), String(slotTime), newSlot ? newSlot.id : null, apptId]);

    res.json({ message: 'Appointment rescheduled successfully.' });
    return;
  }

  res.status(400).json({ error: 'Unsupported action' });
});

app.post('/api/patient/reviews', requireAuth(['patient']), async (req: AuthenticatedRequest, res) => {
  const patientId = req.user!.profileId!;
  const { appointmentId, rating, comment } = req.body || {};
  const numRating = Number(rating);
  if (!appointmentId || !(numRating >= 1 && numRating <= 5)) {
    res.status(400).json({ error: 'Valid appointment and rating (1-5) are required' });
    return;
  }
  const appt = await queryOne(`SELECT id, doctor_id FROM appointments WHERE id = ? AND patient_id = ?`, [Number(appointmentId), patientId]) as { id: number; doctor_id: number } | undefined;
  if (!appt) {
    res.status(404).json({ error: 'Appointment not found' });
    return;
  }

  await execute(`INSERT INTO reviews (appointment_id, patient_id, doctor_id, rating, comment) VALUES (?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE rating = VALUES(rating), comment = VALUES(comment)`, [appt.id, patientId, appt.doctor_id, numRating, String(comment || '').trim()]);

  // Trigger equivalent: recalculate doctor rating
  const avgRow = await queryOne(`SELECT AVG(rating) AS avg_r, COUNT(*) AS cnt FROM reviews WHERE doctor_id = ?`, [appt.doctor_id]) as { avg_r: number; cnt: number };
  await execute(`UPDATE doctors SET rating = ?, total_reviews = ? WHERE id = ?`, [Number(avgRow.avg_r.toFixed(1)), avgRow.cnt, appt.doctor_id]);

  res.status(201).json({ message: 'Review submitted and doctor rating updated.' });
});

app.get('/api/reports', requireAuth(['patient']), async (req: AuthenticatedRequest, res) => {
  const patientId = req.user!.profileId!;
  const reports = await queryRows(`SELECT * FROM reports WHERE patient_id = ? ORDER BY uploaded_at DESC`, [patientId]);
  res.json({ reports });
});

app.post('/api/reports', requireAuth(['patient']), upload.single('reportFile'), async (req: AuthenticatedRequest, res) => {
  const patientId = req.user!.profileId!;
  const { title, reportType, appointmentId } = req.body || {};
  if (!req.file || !title) {
    res.status(400).json({ error: 'Report title and PDF/Image file are required' });
    return;
  }
  const fileUrl = `/api/uploads/${req.file.filename}`;
  const rRes = await execute(`INSERT INTO reports (patient_id, appointment_id, title, report_type, file_url, file_name) VALUES (?, ?, ?, ?, ?, ?)`, [patientId, appointmentId ? Number(appointmentId) : null, String(title).trim(), String(reportType || 'Diagnosis Report').trim(), fileUrl, req.file.originalname]);
  res.status(201).json({
    id: Number(rRes.insertId),
    fileUrl,
    message: 'Diagnosis report uploaded successfully.',
  });
});

// ==========================================
// DOCTOR PORTAL ROUTES
// ==========================================

app.get('/api/doctor/dashboard', requireAuth(['doctor']), async (req: AuthenticatedRequest, res) => {
  const doctorId = req.user!.profileId!;
  const docInfo = await queryOne(`SELECT d.*, u.full_name, u.email, u.mobile, s.name AS speciality
       FROM doctors d JOIN users u ON u.id = d.user_id JOIN specialities s ON s.id = d.speciality_id
       WHERE d.id = ?`, [doctorId]);

  const appointments = await queryRows(`
      SELECT a.*, u.full_name AS patient_name, u.mobile AS patient_mobile,
             p.age AS patient_age, p.city AS patient_city, p.address AS patient_address,
             h.name AS hospital_name
      FROM appointments a
      JOIN patients p ON p.id = a.patient_id
      JOIN users u ON u.id = p.user_id
      JOIN hospitals h ON h.id = a.hospital_id
      WHERE a.doctor_id = ?
      ORDER BY a.appointment_date ASC, a.slot_time ASC
    `, [doctorId]) as Array<Record<string, unknown>>;

  const patientIds = Array.from(new Set(appointments.map((a) => Number(a.patient_id))));
  let patientReports: unknown[] = [];
  if (patientIds.length > 0) {
    const placeholders = patientIds.map(() => '?').join(',');
    patientReports = await queryRows(`SELECT * FROM reports WHERE patient_id IN (${placeholders}) ORDER BY uploaded_at DESC`, [...patientIds]);
  }

  const slots = await queryRows(`SELECT av.*, h.name AS hospital_name
       FROM availability_slots av JOIN hospitals h ON h.id = av.hospital_id
       WHERE av.doctor_id = ?
       ORDER BY av.slot_date ASC, av.slot_time ASC`, [doctorId]);

  const prescriptions = await queryRows(`SELECT pr.*, u.full_name AS patient_name
       FROM prescriptions pr
       JOIN patients p ON p.id = pr.patient_id
       JOIN users u ON u.id = p.user_id
       WHERE pr.doctor_id = ?
       ORDER BY pr.created_at DESC`, [doctorId]);

  res.json({
    doctor: docInfo,
    appointments,
    patientReports,
    slots,
    prescriptions,
  });
});

app.patch('/api/doctor/appointments/:id/status', requireAuth(['doctor']), async (req: AuthenticatedRequest, res) => {
  const doctorId = req.user!.profileId!;
  const apptId = Number(req.params.id);
  const { status } = req.body || {};
  if (!['Confirmed', 'Rejected', 'Completed'].includes(String(status))) {
    res.status(400).json({ error: 'Invalid status transition' });
    return;
  }

  const doc = await queryOne(`SELECT approval_status FROM doctors WHERE id = ?`, [doctorId]) as {
    approval_status: string;
  };
  if (doc.approval_status !== 'Approved') {
    res.status(403).json({ error: 'Your doctor profile must be approved by an administrator first' });
    return;
  }

  const appt = await queryOne(`SELECT * FROM appointments WHERE id = ? AND doctor_id = ?`, [apptId, doctorId]) as Record<string, unknown> | undefined;
  if (!appt) {
    res.status(404).json({ error: 'Appointment not found' });
    return;
  }

  await execute(`UPDATE appointments SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [String(status), apptId]);
  if (status === 'Rejected' && appt.slot_id) {
    await execute(`UPDATE availability_slots SET is_available = 1 WHERE id = ?`, [Number(appt.slot_id)]);
  }
  res.json({ message: `Appointment marked as ${status}.` });
});

app.post('/api/doctor/slots', requireAuth(['doctor']), async (req: AuthenticatedRequest, res) => {
  const doctorId = req.user!.profileId!;
  const { slotDate, slotTime, hospitalId } = req.body || {};
  if (!slotDate || !slotTime) {
    res.status(400).json({ error: 'Date and time slot are required' });
    return;
  }

  const doc = await queryOne(`SELECT approval_status, city FROM doctors WHERE id = ?`, [doctorId]) as {
    approval_status: string;
    city: string;
  };
  if (doc.approval_status !== 'Approved') {
    res.status(403).json({ error: 'Only approved doctors can publish availability slots' });
    return;
  }

  let targetHospId = hospitalId ? Number(hospitalId) : 0;
  if (!targetHospId) {
    const link = await queryOne(`SELECT hospital_id FROM doctor_hospital WHERE doctor_id = ? LIMIT 1`, [doctorId]) as { hospital_id: number } | undefined;
    targetHospId = link
      ? link.hospital_id
      : Number((await queryOne(`SELECT id FROM hospitals LIMIT 1`, []) as { id: number }).id);
  }

  await execute(`INSERT IGNORE INTO availability_slots (doctor_id, hospital_id, slot_date, slot_time, is_available)
     VALUES (?, ?, ?, ?, 1)`, [doctorId, targetHospId, String(slotDate), String(slotTime)]);

  res.status(201).json({ message: 'Availability slot published.' });
});

app.post('/api/doctor/prescriptions', requireAuth(['doctor']), async (req: AuthenticatedRequest, res) => {
  const doctorId = req.user!.profileId!;
  const { appointmentId, diagnosis, medications, advice } = req.body || {};
  if (!appointmentId || !diagnosis || !medications) {
    res.status(400).json({ error: 'Appointment, diagnosis, and medications are required' });
    return;
  }

  const appt = await queryOne(`SELECT id, patient_id FROM appointments WHERE id = ? AND doctor_id = ?`, [Number(appointmentId), doctorId]) as { id: number; patient_id: number } | undefined;
  if (!appt) {
    res.status(404).json({ error: 'Appointment not found' });
    return;
  }

  await execute(`INSERT INTO prescriptions (appointment_id, doctor_id, patient_id, diagnosis, medications, advice)
     VALUES (?, ?, ?, ?, ?, ?)`, [appt.id, doctorId, appt.patient_id, String(diagnosis).trim(), String(medications).trim(), String(advice || '').trim()]);

  await execute(`UPDATE appointments SET status = 'Completed', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [appt.id]);
  res.status(201).json({ message: 'Prescription saved and appointment completed.' });
});

// ==========================================
// CHAT MESSAGES FOR CONFIRMED APPOINTMENTS
// ==========================================

app.get('/api/appointments/:id/messages', requireAuth(['patient', 'doctor']), async (req: AuthenticatedRequest, res) => {
  const apptId = Number(req.params.id);
  const u = req.user!;
  const appt = await queryOne(`SELECT patient_id, doctor_id, status FROM appointments WHERE id = ?`, [apptId]) as { patient_id: number; doctor_id: number; status: string } | undefined;

  if (!appt) {
    res.status(404).json({ error: 'Appointment not found' });
    return;
  }
  const authorized =
    (u.role === 'patient' && u.profileId === appt.patient_id) ||
    (u.role === 'doctor' && u.profileId === appt.doctor_id);
  if (!authorized) {
    res.status(403).json({ error: 'Not authorized to view messages for this appointment' });
    return;
  }

  const messages = await queryRows(`SELECT cm.*, u.full_name AS sender_name FROM chat_messages cm JOIN users u ON u.id = cm.sender_user_id WHERE cm.appointment_id = ? ORDER BY cm.id ASC`, [apptId]);
  res.json({ messages });
});

// ==========================================
// ADMIN APPROVAL PORTAL (SECURE CLAIM OR ENV)
// ==========================================

app.get('/api/admin/status', async (_req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  const adminCount = (await queryOne(`SELECT COUNT(*) AS c FROM admin_users`, []) as { c: number }).c;
  res.json({
    isConfigured: envConfigured || adminCount > 0,
    mode: envConfigured ? 'env' : adminCount > 0 ? 'claimed' : 'unclaimed',
  });
});

app.post('/api/admin/claim', async (req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  if (envConfigured) {
    res.status(403).json({ error: 'Admin passcode is already managed via environment configuration' });
    return;
  }
  const adminCount = (await queryOne(`SELECT COUNT(*) AS c FROM admin_users`, []) as { c: number }).c;
  if (adminCount > 0) {
    res.status(403).json({ error: 'Admin access has already been claimed' });
    return;
  }
  const { passcode } = req.body || {};
  if (!passcode || String(passcode).length < 6) {
    res.status(400).json({ error: 'Please choose an admin passcode of at least 6 characters' });
    return;
  }

  await execute(`INSERT INTO admin_users (username, password_hash) VALUES ('admin', ?)`, [hashPassword(String(passcode))]);
  const token = signToken({
    userId: 0,
    role: 'admin',
    email: null,
    mobile: 'admin',
    name: 'Verification Admin',
  });
  res.status(201).json({ token, message: 'Admin workspace claimed successfully.' });
});

app.post('/api/admin/login', async (req, res) => {
  const { passcode } = req.body || {};
  if (!passcode) {
    res.status(400).json({ error: 'Admin passcode is required' });
    return;
  }

  const envPass = process.env.ADMIN_PASSCODE;
  if (envPass && envPass.trim().length > 0) {
    const a = Buffer.from(String(passcode));
    const b = Buffer.from(envPass.trim());
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Invalid admin passcode' });
      return;
    }
  } else {
    const adminRow = await queryOne(`SELECT password_hash FROM admin_users WHERE username = 'admin'`, []) as
      | { password_hash: string }
      | undefined;
    if (!adminRow || !verifyPassword(String(passcode), adminRow.password_hash)) {
      res.status(401).json({ error: 'Invalid admin passcode' });
      return;
    }
  }

  const token = signToken({
    userId: 0,
    role: 'admin',
    email: null,
    mobile: 'admin',
    name: 'Verification Admin',
  });
  res.json({ token });
});

app.get('/api/admin/doctors', requireAuth(['admin']), async (_req, res) => {
  const doctors = await queryRows(`
      SELECT d.*, u.full_name, u.email, u.mobile, s.name AS speciality,
             dd.document_type, dd.file_url AS proof_url, dd.file_name AS proof_name
      FROM doctors d
      JOIN users u ON u.id = d.user_id
      JOIN specialities s ON s.id = d.speciality_id
      LEFT JOIN doctor_documents dd ON dd.doctor_id = d.id
      ORDER BY CASE d.approval_status WHEN 'Pending' THEN 0 WHEN 'Approved' THEN 1 ELSE 2 END, d.id DESC
    `, []);
  res.json({ doctors });
});

app.post('/api/admin/doctors/:id/decision', requireAuth(['admin']), async (req, res) => {
  const doctorId = Number(req.params.id);
  const { decision, reason } = req.body || {};
  if (!['Approved', 'Rejected'].includes(String(decision))) {
    res.status(400).json({ error: 'Decision must be Approved or Rejected' });
    return;
  }

  const doc = await queryOne(`SELECT id, city FROM doctors WHERE id = ?`, [doctorId]) as
    | { id: number; city: string }
    | undefined;
  if (!doc) {
    res.status(404).json({ error: 'Doctor not found' });
    return;
  }

  await execute(`UPDATE doctors SET approval_status = ?, rejection_reason = ? WHERE id = ?`, [String(decision), decision === 'Rejected' ? String(reason || 'Incomplete credential proof') : null, doctorId]);

  // Seed default slots if newly approved and none exist
  if (decision === 'Approved') {
    const slotCount = (
      await queryOne(`SELECT COUNT(*) AS c FROM availability_slots WHERE doctor_id = ?`, [doctorId]) as { c: number }
    ).c;
    if (slotCount === 0) {
      const hospRow = await queryOne(`SELECT hospital_id FROM doctor_hospital WHERE doctor_id = ? LIMIT 1`, [doctorId]) as { hospital_id: number } | undefined;
      const fallbackHosp = hospRow
        ? hospRow.hospital_id
        : Number((await queryOne(`SELECT id FROM hospitals LIMIT 1`, []) as { id: number }).id);
      for (let d = 0; d <= 3; d++) {
        const dt = new Date();
        dt.setDate(dt.getDate() + d);
        const dateStr = dt.toISOString().slice(0, 10);
        for (const t of ['10:00 AM', '11:30 AM', '04:30 PM']) {
          await execute(`INSERT IGNORE INTO availability_slots (doctor_id, hospital_id, slot_date, slot_time, is_available) VALUES (?, ?, ?, ?, 1)`, [doctorId, fallbackHosp, dateStr, t]);
        }
      }
    }
  }

  res.json({ message: `Doctor registration ${decision}.` });
});

// ==========================================
// SOCKET.IO REAL-TIME CHAT & WEBRTC SIGNALING
// ==========================================

io.use((socket, next) => {
  const token = socket.handshake.auth?.token as string | undefined;
  if (!token) {
    next(new Error('Authentication required'));
    return;
  }
  const decoded = verifyToken(token);
  if (!decoded) {
    next(new Error('Invalid session token'));
    return;
  }
  socket.data.user = decoded;
  next();
});

io.on('connection', (socket) => {
  const user = socket.data.user as {
    userId: number;
    role: 'patient' | 'doctor';
    name: string;
    profileId?: number;
  };

  socket.on('appointment:join', async ({ appointmentId }: { appointmentId: number }) => {
    const appt = await queryOne(`SELECT id, patient_id, doctor_id, status FROM appointments WHERE id = ?`, [Number(appointmentId)]) as { id: number; patient_id: number; doctor_id: number; status: string } | undefined;
    if (!appt) return;
    const isParticipant =
      (user.role === 'patient' && user.profileId === appt.patient_id) ||
      (user.role === 'doctor' && user.profileId === appt.doctor_id);
    if (!isParticipant) return;

    const room = `appointment:${appt.id}`;
    socket.join(room);
    socket.to(room).emit('presence:joined', { userName: user.name, role: user.role });
  });

  socket.on(
    'chat:send',
    async ({ appointmentId, text, clientMsgId }: { appointmentId: number; text: string; clientMsgId?: string }) => {
      const cleanText = String(text || '').trim();
      if (!cleanText) return;
      const appt = await queryOne(`SELECT id, patient_id, doctor_id, status FROM appointments WHERE id = ?`, [Number(appointmentId)]) as { id: number; patient_id: number; doctor_id: number; status: string } | undefined;
      if (!appt) return;
      const isParticipant =
        (user.role === 'patient' && user.profileId === appt.patient_id) ||
        (user.role === 'doctor' && user.profileId === appt.doctor_id);
      if (!isParticipant) return;

      const msgId = clientMsgId || crypto.randomUUID();
      try {
        const cacheKey = `${appt.id}:${user.userId}:${msgId}`;
        if (hasRecentChatMessage(cacheKey)) return;
        rememberChatMessage(cacheKey);
        try {
          const res = await execute(`INSERT INTO chat_messages (appointment_id, sender_user_id, sender_role, message_text)
               VALUES (?, ?, ?, ?)`, [appt.id, user.userId, user.role, cleanText]);
          const saved = await queryOne(`SELECT cm.*, u.full_name AS sender_name FROM chat_messages cm JOIN users u ON u.id = cm.sender_user_id WHERE cm.id = ?`, [Number(res.insertId)]);
          io.to(`appointment:${appt.id}`).emit('chat:message', saved);
        } catch (error) {
          forgetChatMessage(cacheKey);
          throw error;
        }
      } catch {
        // Idempotent duplicate ignore
      }
    }
  );

  // WebRTC Signaling Relay
  socket.on('call:ring', async ({ appointmentId, callType }: { appointmentId: number; callType: 'voice' | 'video' }) => {
    const room = `appointment:${Number(appointmentId)}`;
    await execute(`INSERT INTO call_logs (appointment_id, caller_user_id, call_type, status) VALUES (?, ?, ?, 'ringing')`, [Number(appointmentId), user.userId, callType === 'video' ? 'video' : 'voice']);
    socket.to(room).emit('call:incoming', {
      appointmentId: Number(appointmentId),
      callType,
      fromName: user.name,
      fromRole: user.role,
    });
  });

  socket.on('call:offer', ({ appointmentId, sdp, callType }) => {
    socket.to(`appointment:${Number(appointmentId)}`).emit('call:offer', {
      appointmentId: Number(appointmentId),
      sdp,
      callType,
      fromName: user.name,
    });
  });

  socket.on('call:answer', ({ appointmentId, sdp }) => {
    socket.to(`appointment:${Number(appointmentId)}`).emit('call:answer', {
      appointmentId: Number(appointmentId),
      sdp,
    });
  });

  socket.on('call:ice-candidate', ({ appointmentId, candidate }) => {
    socket.to(`appointment:${Number(appointmentId)}`).emit('call:ice-candidate', {
      appointmentId: Number(appointmentId),
      candidate,
    });
  });

  socket.on('call:end', ({ appointmentId }) => {
    socket.to(`appointment:${Number(appointmentId)}`).emit('call:end', {
      appointmentId: Number(appointmentId),
    });
  });
});

// ==========================================
// SCHEDULED APPOINTMENT REMINDER JOB
// ==========================================
async function runAppointmentReminderSweep() {
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = await queryRows(`
      SELECT a.id, a.appointment_date, a.slot_time, u.full_name AS patient_name, du.full_name AS doctor_name
      FROM appointments a
      JOIN patients p ON p.id = a.patient_id
      JOIN users u ON u.id = p.user_id
      JOIN doctors d ON d.id = a.doctor_id
      JOIN users du ON du.id = d.user_id
      WHERE a.status = 'Confirmed' AND a.appointment_date >= ?
    `, [today]) as Array<{
    id: number;
    appointment_date: string;
    slot_time: string;
    patient_name: string;
    doctor_name: string;
  }>;

  for (const appt of upcoming) {
    const alreadySent = await queryOne(`SELECT id FROM reminder_logs WHERE appointment_id = ? LIMIT 1`, [appt.id]);
    if (!alreadySent) {
      await execute(`INSERT INTO reminder_logs (appointment_id, channel, message) VALUES (?, 'In-App / SMS', ?)`, [appt.id, `Reminder: Upcoming checkup with ${appt.doctor_name} on ${appt.appointment_date} at ${appt.slot_time}.`]);
    }
  }
}

let reminderTimer: ReturnType<typeof setInterval> | undefined;

// ==========================================
// VITE / STATIC SERVING ON PORT 3000
// ==========================================

async function startServer() {
  await testDatabaseConnection();
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', async (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Get Well Soon server listening on http://0.0.0.0:${PORT}`);
    void runAppointmentReminderSweep();
    reminderTimer = setInterval(() => void runAppointmentReminderSweep(), 60 * 1000);
  });
}

startServer().catch((error) => {
  console.error('Server startup failed:', error instanceof Error ? error.message : 'unknown error');
  process.exitCode = 1;
  if (reminderTimer) clearInterval(reminderTimer);
  void pool.end();
});
