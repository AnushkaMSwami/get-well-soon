import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'get_well_soon.db');

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL CHECK (role IN ('patient', 'doctor', 'admin')),
      full_name TEXT NOT NULL,
      email TEXT UNIQUE,
      mobile TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS specialities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hospitals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      address TEXT NOT NULL,
      pincode TEXT NOT NULL,
      reception_phone TEXT NOT NULL,
      email TEXT,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      rating REAL NOT NULL DEFAULT 4.5,
      departments_json TEXT NOT NULL DEFAULT '[]',
      about TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS hospital_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,
      caption TEXT NOT NULL,
      is_primary INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS patients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      age INTEGER NOT NULL CHECK (age >= 0 AND age <= 120),
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      pincode TEXT NOT NULL,
      blood_group TEXT DEFAULT 'O+'
    );

    CREATE TABLE IF NOT EXISTS doctors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      age INTEGER NOT NULL CHECK (age >= 22 AND age <= 95),
      degree TEXT NOT NULL,
      speciality_id INTEGER NOT NULL REFERENCES specialities(id),
      experience_years INTEGER NOT NULL CHECK (experience_years >= 0),
      working_hospital_name TEXT NOT NULL,
      city TEXT NOT NULL,
      profile_photo_url TEXT NOT NULL,
      consultation_fee INTEGER NOT NULL DEFAULT 600,
      rating REAL NOT NULL DEFAULT 4.7,
      total_reviews INTEGER NOT NULL DEFAULT 0,
      approval_status TEXT NOT NULL DEFAULT 'Pending' CHECK (approval_status IN ('Pending', 'Approved', 'Rejected')),
      rejection_reason TEXT
    );

    CREATE TABLE IF NOT EXISTS doctor_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      document_type TEXT NOT NULL,
      file_url TEXT NOT NULL,
      file_name TEXT NOT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS doctor_hospital (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
      is_primary INTEGER NOT NULL DEFAULT 1,
      UNIQUE(doctor_id, hospital_id)
    );

    CREATE TABLE IF NOT EXISTS availability_slots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
      slot_date TEXT NOT NULL,
      slot_time TEXT NOT NULL,
      is_available INTEGER NOT NULL DEFAULT 1,
      UNIQUE(doctor_id, hospital_id, slot_date, slot_time)
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
      slot_id INTEGER REFERENCES availability_slots(id),
      appointment_date TEXT NOT NULL,
      slot_time TEXT NOT NULL,
      visit_type TEXT NOT NULL CHECK (visit_type IN ('Regular Checkup', 'New', 'Disease', 'Diagnosis Report')),
      selected_city TEXT NOT NULL,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Confirmed', 'Completed', 'Cancelled', 'Rejected')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_no_double_booking
      ON appointments (doctor_id, appointment_date, slot_time)
      WHERE status IN ('Pending', 'Confirmed', 'Completed');

    CREATE INDEX IF NOT EXISTS idx_hospitals_city ON hospitals(city);
    CREATE INDEX IF NOT EXISTS idx_doctors_city ON doctors(city);
    CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      appointment_id INTEGER REFERENCES appointments(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      report_type TEXT NOT NULL,
      file_url TEXT NOT NULL,
      file_name TEXT NOT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS prescriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      diagnosis TEXT NOT NULL,
      medications TEXT NOT NULL,
      advice TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
      sender_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sender_role TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      message_text TEXT NOT NULL,
      client_msg_id TEXT UNIQUE,
      sent_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS call_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
      caller_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      call_type TEXT NOT NULL CHECK (call_type IN ('voice', 'video')),
      status TEXT NOT NULL DEFAULT 'initiated',
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      ended_at TEXT
    );

    CREATE TABLE IF NOT EXISTS otp_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      identifier TEXT NOT NULL,
      otp_code TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      appointment_id INTEGER NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
      comment TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS hospital_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
      caller_name TEXT NOT NULL,
      caller_phone TEXT NOT NULL,
      inquiry_message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reminder_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
      channel TEXT NOT NULL,
      message TEXT NOT NULL,
      sent_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const count = (db.prepare('SELECT COUNT(*) as c FROM specialities').get() as { c: number }).c;
  if (count === 0) {
    seedDatabase();
  }
}

function getRelativeDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function seedDatabase() {
  const demoPasswordHash = hashPassword('Health@2026');

  const specialities = [
    ['Cardiology', 'Heart, blood pressure, ECG, and vascular preventive checkups'],
    ['Neurology', 'Brain, migraine, nerve conduction, and headache care'],
    ['Skin and Hair Specialist', 'Dermatology, scalp disorders, acne, and clinical hair care'],
    ['General Medicine', 'Comprehensive physical checkups, fever, metabolic, and preventive health'],
    ['Ayurveda (BAMS)', 'Holistic lifestyle, digestive health, and constitutional therapies'],
    ['Orthopedics', 'Joint pain, spine care, sports injuries, and bone health'],
    ['Pulmonology', 'Respiratory care, asthma, bronchitis, and lung function checkups'],
    ['Endocrinology', 'Diabetes, thyroid, and hormonal metabolic balance'],
    ['Pediatrics', 'Infant, child, and adolescent preventive checkups and immunization'],
    ['Gynecology', 'Women wellness, prenatal screening, and preventive health'],
  ];

  const insertSpec = db.prepare('INSERT INTO specialities (name, description) VALUES (?, ?)');
  const specIds: Record<string, number> = {};
  for (const [name, desc] of specialities) {
    const res = insertSpec.run(name, desc);
    specIds[name] = Number(res.lastInsertRowid);
  }

  const hospitalsSeed = [
    {
      name: 'Sahyadri Multispecialty Health Center',
      city: 'Mumbai',
      state: 'Maharashtra',
      address: '142 Annie Besant Road, Worli, Mumbai 400018',
      pincode: '400018',
      phone: '+91 22 4890 1120',
      email: 'desk@sahyadrihealth.in',
      lat: 19.0176,
      lng: 72.8162,
      rating: 4.9,
      depts: ['Cardiology', 'General Medicine', 'Neurology', 'Pulmonology'],
      about: 'NABH-accredited preventive diagnostics and tertiary consultation hub in South Mumbai with 24/7 cardiac triage and automated pathology.',
      img1: '/src/assets/images/hospital_campus_exterior_1795280566618.jpg',
      img2: '/src/assets/images/hospital_diagnostic_wing_1795280567625.jpg',
    },
    {
      name: 'Deccan Care Institute & Diagnostics',
      city: 'Pune',
      state: 'Maharashtra',
      address: '88 Prabhat Road, Deccan Gymkhana, Pune 411004',
      pincode: '411004',
      phone: '+91 20 6721 4400',
      email: 'appointments@deccancare.in',
      lat: 18.5158,
      lng: 73.8397,
      rating: 4.8,
      depts: ['Neurology', 'Orthopedics', 'Skin and Hair Specialist', 'Ayurveda (BAMS)'],
      about: 'Integrated modern clinical diagnostics and restorative outpatient care serving central Pune with same-day imaging.',
      img1: '/src/assets/images/hospital_diagnostic_wing_1795280567625.jpg',
      img2: '/src/assets/images/hero_medical_clinic_1795280566098.jpg',
    },
    {
      name: 'Indiranagar CityMed Hospital',
      city: 'Bengaluru',
      state: 'Karnataka',
      address: '45 100 Feet Road, Indiranagar, Bengaluru 560038',
      pincode: '560038',
      phone: '+91 80 4123 9900',
      email: 'care@citymedblr.in',
      lat: 12.9784,
      lng: 77.6408,
      rating: 4.9,
      depts: ['Cardiology', 'Endocrinology', 'Skin and Hair Specialist', 'General Medicine'],
      about: 'Comprehensive executive health checkup campus offering rapid lab turnarounds, cardiology screening, and tele-follow-ups.',
      img1: '/src/assets/images/hospital_campus_exterior_1795280566618.jpg',
      img2: '/src/assets/images/hero_medical_clinic_1795280566098.jpg',
    },
    {
      name: 'Capital Heart & Neuro Clinic',
      city: 'Delhi',
      state: 'Delhi NCR',
      address: '19 Safdarjung Enclave, New Delhi 110029',
      pincode: '110029',
      phone: '+91 11 4602 7780',
      email: 'reception@capitalheart.in',
      lat: 28.5647,
      lng: 77.1949,
      rating: 4.7,
      depts: ['Cardiology', 'Neurology', 'Pulmonology', 'General Medicine'],
      about: 'Focused outpatient specialist institute near AIIMS metro corridor with high-precision echo, EEG, and pulmonary labs.',
      img1: '/src/assets/images/hero_medical_clinic_1795280566098.jpg',
      img2: '/src/assets/images/hospital_diagnostic_wing_1795280567625.jpg',
    },
    {
      name: 'Jubilee Wellness & Multispecialty',
      city: 'Hyderabad',
      state: 'Telangana',
      address: 'Road No. 36, Jubilee Hills, Hyderabad 500033',
      pincode: '500033',
      phone: '+91 40 2355 8811',
      email: 'hello@jubileewellness.in',
      lat: 17.4326,
      lng: 78.4071,
      rating: 4.8,
      depts: ['Endocrinology', 'Gynecology', 'Pediatrics', 'General Medicine'],
      about: 'Family-centered preventive medicine campus in Jubilee Hills specializing in metabolic screening, women health, and pediatrics.',
      img1: '/src/assets/images/hospital_campus_exterior_1795280566618.jpg',
      img2: '/src/assets/images/hospital_diagnostic_wing_1795280567625.jpg',
    },
    {
      name: 'Adyar Coastal Medical Center',
      city: 'Chennai',
      state: 'Tamil Nadu',
      address: '27 Sardar Patel Road, Adyar, Chennai 600020',
      pincode: '600020',
      phone: '+91 44 2441 6600',
      email: 'info@adyarmedical.in',
      lat: 13.0068,
      lng: 80.2574,
      rating: 4.6,
      depts: ['Cardiology', 'Orthopedics', 'Pulmonology', 'Ayurveda (BAMS)'],
      about: 'Trusted South Chennai clinical care center blending evidence-based internal medicine with orthopedic rehabilitation.',
      img1: '/src/assets/images/hospital_diagnostic_wing_1795280567625.jpg',
      img2: '/src/assets/images/hospital_campus_exterior_1795280566618.jpg',
    },
    {
      name: 'Bandra Preventive Care Pavilion',
      city: 'Mumbai',
      state: 'Maharashtra',
      address: '12 Pali Hill Road, Bandra West, Mumbai 400050',
      pincode: '400050',
      phone: '+91 22 2640 5522',
      email: 'desk@bandracare.in',
      lat: 19.0607,
      lng: 72.8295,
      rating: 4.7,
      depts: ['Skin and Hair Specialist', 'Gynecology', 'Endocrinology', 'Pediatrics'],
      about: 'Boutique outpatient clinic and diagnostic pavilion in Bandra West focused on dermatology, women wellness, and annual checkups.',
      img1: '/src/assets/images/hero_medical_clinic_1795280566098.jpg',
      img2: '/src/assets/images/hospital_campus_exterior_1795280566618.jpg',
    },
    {
      name: 'Kothrud Holistic & Ortho Hospital',
      city: 'Pune',
      state: 'Maharashtra',
      address: 'Paud Road, Near Karve Statue, Kothrud, Pune 411038',
      pincode: '411038',
      phone: '+91 20 2543 9100',
      email: 'frontdesk@kothrudortho.in',
      lat: 18.5074,
      lng: 73.8077,
      rating: 4.5,
      depts: ['Orthopedics', 'Ayurveda (BAMS)', 'General Medicine', 'Pediatrics'],
      about: 'Community multispecialty clinic in West Pune providing fracture care, physiotherapy, and integrative BAMS consultations.',
      img1: '/src/assets/images/hospital_campus_exterior_1795280566618.jpg',
      img2: '/src/assets/images/hero_medical_clinic_1795280566098.jpg',
    },
  ];

  const insertHospital = db.prepare(`
    INSERT INTO hospitals (name, city, state, address, pincode, reception_phone, email, latitude, longitude, rating, departments_json, about)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertHospImg = db.prepare(`
    INSERT INTO hospital_images (hospital_id, image_url, caption, is_primary) VALUES (?, ?, ?, ?)
  `);

  const hospitalIds: number[] = [];
  for (const h of hospitalsSeed) {
    const res = insertHospital.run(
      h.name,
      h.city,
      h.state,
      h.address,
      h.pincode,
      h.phone,
      h.email,
      h.lat,
      h.lng,
      h.rating,
      JSON.stringify(h.depts),
      h.about
    );
    const hid = Number(res.lastInsertRowid);
    hospitalIds.push(hid);
    insertHospImg.run(hid, h.img1, `${h.name} — Main Campus`, 1);
    insertHospImg.run(hid, h.img2, `${h.name} — Diagnostic Wing`, 0);
  }

  const doctorsSeed = [
    {
      name: 'Dr. Rajesh Kumar',
      email: 'rajesh.kumar@getwellsoon.in',
      mobile: '9820111001',
      age: 48,
      degree: 'MBBS, MD (General Medicine)',
      spec: 'General Medicine',
      exp: 19,
      hospIdx: 0,
      city: 'Mumbai',
      photo: '/src/assets/images/doctor_senior_male_1795280568114.jpg',
      fee: 700,
      rating: 4.9,
      status: 'Approved',
    },
    {
      name: 'Dr. Priya Sharma',
      email: 'priya.sharma@getwellsoon.in',
      mobile: '9820111002',
      age: 41,
      degree: 'MBBS, DM (Cardiology)',
      spec: 'Cardiology',
      exp: 14,
      hospIdx: 0,
      city: 'Mumbai',
      photo: '/src/assets/images/doctor_specialist_female_1795280568534.jpg',
      fee: 1100,
      rating: 4.9,
      status: 'Approved',
    },
    {
      name: 'Dr. Rohan Sharma',
      email: 'rohan.sharma@getwellsoon.in',
      mobile: '9820111003',
      age: 37,
      degree: 'MBBS, DM (Neurology)',
      spec: 'Neurology',
      exp: 10,
      hospIdx: 1,
      city: 'Pune',
      photo: '/src/assets/images/doctor_neuro_male_1795280568664.jpg',
      fee: 950,
      rating: 4.8,
      status: 'Approved',
    },
    {
      name: 'Dr. Ananya Deshmukh',
      email: 'ananya.deshmukh@getwellsoon.in',
      mobile: '9820111004',
      age: 35,
      degree: 'MBBS, MD (Dermatology)',
      spec: 'Skin and Hair Specialist',
      exp: 9,
      hospIdx: 6,
      city: 'Mumbai',
      photo: '/src/assets/images/doctor_specialist_female_1795280568534.jpg',
      fee: 800,
      rating: 4.8,
      status: 'Approved',
    },
    {
      name: 'Dr. Vikramaditya Kulkarni',
      email: 'vikram.kulkarni@getwellsoon.in',
      mobile: '9820111005',
      age: 45,
      degree: 'BAMS, MD (Kayachikitsa)',
      spec: 'Ayurveda (BAMS)',
      exp: 17,
      hospIdx: 1,
      city: 'Pune',
      photo: '/src/assets/images/doctor_senior_male_1795280568114.jpg',
      fee: 600,
      rating: 4.7,
      status: 'Approved',
    },
    {
      name: 'Dr. Kavita Nair',
      email: 'kavita.nair@getwellsoon.in',
      mobile: '9820111006',
      age: 43,
      degree: 'MBBS, DM (Endocrinology)',
      spec: 'Endocrinology',
      exp: 15,
      hospIdx: 2,
      city: 'Bengaluru',
      photo: '/src/assets/images/doctor_specialist_female_1795280568534.jpg',
      fee: 900,
      rating: 4.9,
      status: 'Approved',
    },
    {
      name: 'Dr. Siddharth Menon',
      email: 'siddharth.menon@getwellsoon.in',
      mobile: '9820111007',
      age: 39,
      degree: 'MBBS, MS (Orthopedics)',
      spec: 'Orthopedics',
      exp: 12,
      hospIdx: 5,
      city: 'Chennai',
      photo: '/src/assets/images/doctor_neuro_male_1795280568664.jpg',
      fee: 850,
      rating: 4.7,
      status: 'Approved',
    },
    {
      name: 'Dr. Arvind Malhotra',
      email: 'arvind.malhotra@getwellsoon.in',
      mobile: '9820111008',
      age: 52,
      degree: 'MBBS, MD (Pulmonology)',
      spec: 'Pulmonology',
      exp: 22,
      hospIdx: 3,
      city: 'Delhi',
      photo: '/src/assets/images/doctor_senior_male_1795280568114.jpg',
      fee: 1000,
      rating: 4.8,
      status: 'Approved',
    },
    {
      name: 'Dr. Meera Reddy',
      email: 'meera.reddy@getwellsoon.in',
      mobile: '9820111009',
      age: 38,
      degree: 'MBBS, MD (Pediatrics)',
      spec: 'Pediatrics',
      exp: 11,
      hospIdx: 4,
      city: 'Hyderabad',
      photo: '/src/assets/images/doctor_specialist_female_1795280568534.jpg',
      fee: 700,
      rating: 4.8,
      status: 'Approved',
    },
    {
      name: 'Dr. Arjun Verma',
      email: 'arjun.verma@getwellsoon.in',
      mobile: '9820111010',
      age: 44,
      degree: 'MBBS, DM (Cardiology)',
      spec: 'Cardiology',
      exp: 16,
      hospIdx: 2,
      city: 'Bengaluru',
      photo: '/src/assets/images/doctor_senior_male_1795280568114.jpg',
      fee: 1150,
      rating: 4.9,
      status: 'Approved',
    },
    {
      name: 'Dr. Sneha Joshi',
      email: 'sneha.joshi@getwellsoon.in',
      mobile: '9820111011',
      age: 36,
      degree: 'MBBS, MS (Obstetrics & Gynecology)',
      spec: 'Gynecology',
      exp: 10,
      hospIdx: 4,
      city: 'Hyderabad',
      photo: '/src/assets/images/doctor_specialist_female_1795280568534.jpg',
      fee: 800,
      rating: 4.7,
      status: 'Approved',
    },
    {
      name: 'Dr. Karthik Subramanian',
      email: 'karthik.sub@getwellsoon.in',
      mobile: '9820111012',
      age: 34,
      degree: 'MBBS, MD (General Medicine)',
      spec: 'General Medicine',
      exp: 7,
      hospIdx: 7,
      city: 'Pune',
      photo: '/src/assets/images/doctor_neuro_male_1795280568664.jpg',
      fee: 650,
      rating: 4.6,
      status: 'Pending',
    },
  ];

  const insertUser = db.prepare(`
    INSERT INTO users (role, full_name, email, mobile, password_hash) VALUES (?, ?, ?, ?, ?)
  `);
  const insertDoctor = db.prepare(`
    INSERT INTO doctors (user_id, age, degree, speciality_id, experience_years, working_hospital_name, city, profile_photo_url, consultation_fee, rating, total_reviews, approval_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertDocHosp = db.prepare(`INSERT INTO doctor_hospital (doctor_id, hospital_id, is_primary) VALUES (?, ?, 1)`);
  const insertDocDoc = db.prepare(`INSERT INTO doctor_documents (doctor_id, document_type, file_url, file_name) VALUES (?, ?, ?, ?)`);
  const insertSlot = db.prepare(`INSERT OR IGNORE INTO availability_slots (doctor_id, hospital_id, slot_date, slot_time, is_available) VALUES (?, ?, ?, ?, 1)`);

  const doctorIds: number[] = [];
  const slotTimes = ['09:30 AM', '10:30 AM', '11:30 AM', '04:00 PM', '05:30 PM'];

  for (const d of doctorsSeed) {
    const uRes = insertUser.run('doctor', d.name, d.email, d.mobile, demoPasswordHash);
    const uid = Number(uRes.lastInsertRowid);
    const hospId = hospitalIds[d.hospIdx];
    const hospName = hospitalsSeed[d.hospIdx].name;
    const dRes = insertDoctor.run(
      uid,
      d.age,
      d.degree,
      specIds[d.spec],
      d.exp,
      hospName,
      d.city,
      d.photo,
      d.fee,
      d.rating,
      14,
      d.status
    );
    const docId = Number(dRes.lastInsertRowid);
    doctorIds.push(docId);
    insertDocHosp.run(docId, hospId);
    insertDocDoc.run(
      docId,
      'Medical Council Registration & Degree Certificate',
      '/src/assets/images/hospital_diagnostic_wing_1795280567625.jpg',
      `MCI_Certificate_${d.mobile}.pdf`
    );

    if (d.status === 'Approved') {
      for (let dayOffset = 0; dayOffset <= 4; dayOffset++) {
        const dateStr = getRelativeDate(dayOffset);
        for (const t of slotTimes) {
          insertSlot.run(docId, hospId, dateStr, t);
        }
      }
    }
  }

  const patientsSeed = [
    ['Aarav Mehta', 'aarav.mehta@example.in', '9811000001', 31, '402 Sea Breeze, Worli', 'Mumbai', '400018'],
    ['Neha Kulkarni', 'neha.k@example.in', '9811000002', 28, '14 FC Road, Shivajinagar', 'Pune', '411004'],
    ['Rohan Iyer', 'rohan.iyer@example.in', '9811000003', 39, '22 Indiranagar Stage 2', 'Bengaluru', '560038'],
    ['Pooja Kapoor', 'pooja.kapoor@example.in', '9811000004', 34, 'B-18 Hauz Khas', 'Delhi', '110016'],
    ['Aditya Rao', 'aditya.rao@example.in', '9811000005', 45, 'Plot 9 Madhapur', 'Hyderabad', '500081'],
    ['Divya Krishnan', 'divya.k@example.in', '9811000006', 29, '8 Besant Nagar', 'Chennai', '600090'],
    ['Karan Bansal', 'karan.b@example.in', '9811000007', 52, 'Sector 15 Vashi', 'Mumbai', '400703'],
    ['Shreya Patil', 'shreya.p@example.in', '9811000008', 26, 'Kothrud Stand', 'Pune', '411038'],
    ['Manish Tiwari', 'manish.t@example.in', '9811000009', 41, 'Koramangala 4th Block', 'Bengaluru', '560034'],
    ['Ritika Sen', 'ritika.s@example.in', '9811000010', 33, 'Greater Kailash I', 'Delhi', '110048'],
    ['Suresh Babu', 'suresh.b@example.in', '9811000011', 56, 'Banjara Hills Rd 12', 'Hyderabad', '500034'],
    ['Lakshmi Narayanan', 'lakshmi.n@example.in', '9811000012', 49, 'T Nagar', 'Chennai', '600017'],
    ['Tanvi Shah', 'tanvi.s@example.in', '9811000013', 24, 'Bandra West', 'Mumbai', '400050'],
    ['Nikhil Gokhale', 'nikhil.g@example.in', '9811000014', 37, 'Aundh ITI Road', 'Pune', '411007'],
    ['Varun Hegde', 'varun.h@example.in', '9811000015', 30, 'Whitefield Main Rd', 'Bengaluru', '560066'],
    ['Anjali Chopra', 'anjali.c@example.in', '9811000016', 44, 'Vasant Kunj', 'Delhi', '110070'],
    ['Prashant Reddy', 'prashant.r@example.in', '9811000017', 36, 'Gachibowli', 'Hyderabad', '500032'],
    ['Swathi Venkat', 'swathi.v@example.in', '9811000018', 27, 'Adyar Gandhi Nagar', 'Chennai', '600020'],
    ['Omkar Pawar', 'omkar.p@example.in', '9811000019', 32, 'Dadar West', 'Mumbai', '400028'],
    ['Ishita Bose', 'ishita.b@example.in', '9811000020', 35, 'Viman Nagar', 'Pune', '411014'],
  ];

  const insertPatient = db.prepare(`
    INSERT INTO patients (user_id, age, address, city, pincode) VALUES (?, ?, ?, ?, ?)
  `);
  const patientIds: number[] = [];
  for (const [name, email, mobile, age, addr, city, pin] of patientsSeed) {
    const uRes = insertUser.run('patient', name as string, email as string, mobile as string, demoPasswordHash);
    const pRes = insertPatient.run(Number(uRes.lastInsertRowid), age, addr, city, pin);
    patientIds.push(Number(pRes.lastInsertRowid));
  }

  // Seed sample confirmed & completed appointments for Patient #1 (Aarav Mehta) and Doctor #1/#2
  const today = getRelativeDate(0);
  const tomorrow = getRelativeDate(1);
  const yesterday = getRelativeDate(-1);

  const insertAppt = db.prepare(`
    INSERT INTO appointments (patient_id, doctor_id, hospital_id, appointment_date, slot_time, visit_type, selected_city, notes, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const a1 = insertAppt.run(
    patientIds[0],
    doctorIds[1], // Dr. Priya Sharma (Cardiology, Mumbai)
    hospitalIds[0],
    today,
    '10:30 AM',
    'Regular Checkup',
    'Mumbai',
    'Annual cardiac wellness screening and blood pressure review.',
    'Confirmed'
  );
  const a2 = insertAppt.run(
    patientIds[0],
    doctorIds[2], // Dr. Rohan Sharma (Neurology, Pune)
    hospitalIds[1],
    tomorrow,
    '11:30 AM',
    'Disease',
    'Pune',
    'Recurring morning migraine episodes while travelling in Pune.',
    'Pending'
  );
  const a3 = insertAppt.run(
    patientIds[0],
    doctorIds[0], // Dr. Rajesh Kumar (General Medicine, Mumbai)
    hospitalIds[0],
    yesterday,
    '09:30 AM',
    'Diagnosis Report',
    'Mumbai',
    'Reviewed CBC and fasting lipid panel.',
    'Completed'
  );
  insertAppt.run(
    patientIds[1],
    doctorIds[1],
    hospitalIds[0],
    today,
    '04:00 PM',
    'New',
    'Mumbai',
    'Mild palpitations after exercise.',
    'Confirmed'
  );

  // Mark booked slots unavailable
  db.prepare(`UPDATE availability_slots SET is_available = 0 WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?`).run(
    doctorIds[1],
    today,
    '10:30 AM'
  );
  db.prepare(`UPDATE availability_slots SET is_available = 0 WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?`).run(
    doctorIds[2],
    tomorrow,
    '11:30 AM'
  );
  db.prepare(`UPDATE availability_slots SET is_available = 0 WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?`).run(
    doctorIds[1],
    today,
    '04:00 PM'
  );

  // Sample prescription & chat message
  db.prepare(`
    INSERT INTO prescriptions (appointment_id, doctor_id, patient_id, diagnosis, medications, advice)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    Number(a3.lastInsertRowid),
    doctorIds[0],
    patientIds[0],
    'Mild Vitamin D deficiency; lipid profile within normal range',
    'Cholecalciferol 60,000 IU once weekly for 8 weeks; Omega-3 1000mg daily',
    'Continue brisk walking 30 mins daily and repeat Vitamin D test after 2 months.'
  );

  db.prepare(`
    INSERT INTO chat_messages (appointment_id, sender_user_id, sender_role, sender_name, message_text, client_msg_id)
    VALUES (?, ?, 'doctor', 'Dr. Priya Sharma', 'Hello Aarav, your 10:30 AM slot is confirmed. Please keep your recent blood pressure readings handy before our call.', 'seed-msg-1')
  `).run(Number(a1.lastInsertRowid), 2);
}
