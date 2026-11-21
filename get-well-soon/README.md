# Get Well Soon — Online Health Checkup Booking & Management System

A full-stack DBMS mini project featuring **General**, **Patient**, **Doctor**, and **Admin Verification** portals with real-time Socket.IO chat, WebRTC voice/video consultations, MySQL 3NF schema (views, triggers, stored procedures), Python ML disease prediction & hospital ranking, PHP public directory pages, and a Java Spring Boot appointment reminder job.

## Folder Structure
- `frontend/` — HTML5, CSS3, and vanilla JS portal pages (`general/`, `patient/`, `doctor/`, `assets/`)
- `backend-node/` — Express REST API, JWT auth, Multer uploads, Socket.IO chat, WebRTC signaling
- `ml-service/` — Python Flask + scikit-learn RandomForest symptom classifier (`POST /predict-disease`) & Haversine hospital recommender (`POST /recommend-hospitals`)
- `php-portal/` — PHP PDO pages (`index.php`, `hospitals.php`, `hospital-detail.php`, `doctors.php`, `inquiry.php`)
- `reminder-java/` — Minimal Spring Boot scheduled job checking upcoming MySQL appointments
- `database/` — `schema.sql` (3NF), `views_triggers_procedures.sql`, `seed.sql`
- `docs/` — `ER_DIAGRAM.md`, `API_LIST.md`

## Setup & Run Steps

1. Copy `.env.example` to `.env` and populate `MYSQL_PASSWORD` and `MYSQL_ROOT_PASSWORD`.
2. **Database (MySQL 8.0)**:
   ```bash
   mysql -u root -p < database/schema.sql
   mysql -u root -p < database/views_triggers_procedures.sql
   mysql -u root -p < database/seed.sql
   ```
3. **Python ML Service**:
   ```bash
   cd ml-service
   pip install -r requirements.txt
   python train.py
   python evaluate.py   # Prints accuracy & confusion matrix
   python app.py        # Listens on :5001
   ```
4. **Node.js Backend**:
   ```bash
   cd backend-node
   npm install
   npm start            # Listens on :4000
   ```
5. **PHP Public Portal**:
   ```bash
   php -S localhost:8080 -t .
   # Open http://localhost:8080/php-portal/index.php
   ```
6. **Java Spring Boot Reminder Job**:
   ```bash
   cd reminder-java
   mvn spring-boot:run
   ```
7. Or run the entire stack via Docker Compose:
   ```bash
   docker compose --env-file .env up --build
   ```
