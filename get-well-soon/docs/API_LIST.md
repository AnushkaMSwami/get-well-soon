# Get Well Soon — REST, Socket.IO & ML API Reference

## Public / General Endpoints
- `GET /api/meta` — Available cities, specialities, and symptom vocabulary
- `GET /api/doctors?city=&speciality=&q=` — Approved Top Doctors list
- `GET /api/doctors/:id/slots?date=` — Available consultation slots
- `GET /api/hospitals?city=&q=` — Partner hospitals list
- `GET /api/hospitals/:id` — Hospital photos, address, departments, reception phone, doctors
- `POST /api/hospitals/:id/inquiries` — Log reception callback inquiry

## Authentication & OTP Recovery
- `POST /api/auth/patient/register` — Patient sign up
- `POST /api/auth/doctor/register` — Doctor registration + photo & credential proof upload (`Pending`)
- `POST /api/auth/login` — Login by email OR mobile + password (JWT)
- `POST /api/auth/forgot-password` — Generate 6-digit OTP
- `POST /api/auth/reset-password` — Verify OTP and reset password

## Patient Portal (JWT role: patient)
- `GET /api/patient/appointments` — Appointment history, prescriptions, reminders
- `POST /api/patient/appointments` — Book appointment (prevents double booking)
- `PATCH /api/patient/appointments/:id` — Reschedule or cancel appointment
- `POST /api/patient/reviews` — Submit rating (updates doctor average rating)
- `GET /api/reports` & `POST /api/reports` — Upload / list PDF or image diagnosis reports

## Doctor Portal (JWT role: doctor)
- `GET /api/doctor/dashboard` — Today's appointments, patient reports, slots, prescriptions
- `PATCH /api/doctor/appointments/:id/status` — Accept (`Confirmed`), `Rejected`, or `Completed`
- `POST /api/doctor/slots` — Publish availability slots
- `POST /api/doctor/prescriptions` — Issue clinical diagnosis and medication notes

## Admin Approval Portal (JWT role: admin)
- `GET /api/admin/status` & `POST /api/admin/claim` / `POST /api/admin/login`
- `GET /api/admin/doctors` — Pending/Approved/Rejected doctor queue with uploaded proofs
- `POST /api/admin/doctors/:id/decision` — Approve or Reject doctor registration

## ML Microservice (Python Flask / Node Engine)
- `POST /api/ml/predict-disease` (`POST /predict-disease`) — Predict likely conditions + recommended speciality + disclaimer
- `POST /api/ml/recommend-hospitals` (`POST /recommend-hospitals`) — Score hospitals via Haversine distance, rating, speciality match & slot availability

## Socket.IO & WebRTC Signaling
- `appointment:join`, `chat:send` -> `chat:message`
- `call:ring`, `call:offer`, `call:answer`, `call:ice-candidate`, `call:end`
