# Get Well Soon — ER Diagram & 3NF Normalization Summary

## Entities & Cardinalities
1. **users (1) — (0..1) patients / doctors**: `users` holds shared credentials (`id`, `role`, `full_name`, `email` UNIQUE, `mobile` UNIQUE, `password_hash`). Role-specific attributes reside in `patients` (`age`, `address`, `city`, `pincode`) and `doctors` (`age`, `degree`, `speciality_id`, `experience_years`, `working_hospital_name`, `city`, `approval_status`).
2. **specialities (1) — (N) doctors**: Separates speciality catalog (`Cardiology`, `Neurology`, `Skin and Hair Specialist`, `Ayurveda (BAMS)`, etc.) to eliminate transitive dependencies (3NF).
3. **hospitals (1) — (N) hospital_images / hospital_inquiries**: Stores campus coordinates (`latitude`, `longitude`) for Haversine ranking, reception phone, and multi-photo galleries.
4. **doctors (M) — (N) hospitals** via `doctor_hospital` and `hospital_departments`.
5. **doctors (1) — (N) availability_slots (1) — (0..1) appointments**: `appointments` links `patient_id`, `doctor_id`, `hospital_id`, and `slot_id`. Double-booking is prevented by trigger `trg_prevent_double_booking` and unique slot locking.
6. **appointments (1) — (N) reports / prescriptions / chat_messages / call_logs / reminder_logs** and **appointments (1) — (0..1) reviews**.
7. **otp_tokens** and **admin_users**: Password recovery OTP verification and admin doctor-approval auditing.

## Database Objects
- **Views**: `v_top_doctors`, `v_upcoming_appointments`
- **Triggers**: `trg_prevent_double_booking`, `trg_update_doctor_rating`
- **Stored Procedures**: `sp_book_appointment`, `sp_suggest_hospitals`
