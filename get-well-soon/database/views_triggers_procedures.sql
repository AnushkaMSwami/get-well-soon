USE get_well_soon;

-- ==========================================
-- VIEWS
-- ==========================================

CREATE OR REPLACE VIEW v_top_doctors AS
SELECT
  d.id AS doctor_id,
  u.full_name,
  d.age,
  d.degree,
  s.name AS speciality,
  d.experience_years,
  d.working_hospital_name,
  d.city,
  d.profile_photo_url,
  d.consultation_fee,
  d.rating,
  d.total_reviews
FROM doctors d
JOIN users u ON u.id = d.user_id
JOIN specialities s ON s.id = d.speciality_id
WHERE d.approval_status = 'Approved'
ORDER BY d.rating DESC, d.experience_years DESC;

CREATE OR REPLACE VIEW v_upcoming_appointments AS
SELECT
  a.id AS appointment_id,
  a.appointment_date,
  a.slot_time,
  a.visit_type,
  a.status,
  a.selected_city,
  pu.full_name AS patient_name,
  pu.mobile AS patient_mobile,
  du.full_name AS doctor_name,
  s.name AS speciality,
  h.name AS hospital_name,
  h.reception_phone
FROM appointments a
JOIN patients p ON p.id = a.patient_id
JOIN users pu ON pu.id = p.user_id
JOIN doctors d ON d.id = a.doctor_id
JOIN users du ON du.id = d.user_id
JOIN specialities s ON s.id = d.speciality_id
JOIN hospitals h ON h.id = a.hospital_id
WHERE a.appointment_date >= CURDATE()
  AND a.status IN ('Pending', 'Confirmed')
ORDER BY a.appointment_date ASC, a.slot_time ASC;

-- ==========================================
-- TRIGGERS
-- ==========================================

DELIMITER $$

CREATE TRIGGER trg_prevent_double_booking
BEFORE INSERT ON appointments
FOR EACH ROW
BEGIN
  DECLARE v_conflict INT DEFAULT 0;
  DECLARE v_approved VARCHAR(20);

  SELECT approval_status INTO v_approved
  FROM doctors
  WHERE id = NEW.doctor_id;

  IF v_approved <> 'Approved' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Unapproved doctors cannot accept appointments.';
  END IF;

  SELECT COUNT(*) INTO v_conflict
  FROM appointments
  WHERE doctor_id = NEW.doctor_id
    AND appointment_date = NEW.appointment_date
    AND slot_time = NEW.slot_time
    AND status IN ('Pending', 'Confirmed', 'Completed');

  IF v_conflict > 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Double booking prevented: doctor slot already reserved.';
  END IF;
END$$

CREATE TRIGGER trg_update_doctor_rating
AFTER INSERT ON reviews
FOR EACH ROW
BEGIN
  UPDATE doctors
  SET
    rating = (SELECT ROUND(AVG(rating), 2) FROM reviews WHERE doctor_id = NEW.doctor_id),
    total_reviews = (SELECT COUNT(*) FROM reviews WHERE doctor_id = NEW.doctor_id)
  WHERE id = NEW.doctor_id;
END$$

-- ==========================================
-- STORED PROCEDURES
-- ==========================================

CREATE PROCEDURE sp_book_appointment(
  IN p_patient_id BIGINT UNSIGNED,
  IN p_doctor_id BIGINT UNSIGNED,
  IN p_hospital_id BIGINT UNSIGNED,
  IN p_appointment_date DATE,
  IN p_slot_time VARCHAR(20),
  IN p_visit_type VARCHAR(30),
  IN p_selected_city VARCHAR(80),
  IN p_notes TEXT,
  OUT p_appointment_id BIGINT UNSIGNED
)
BEGIN
  DECLARE v_slot_id BIGINT UNSIGNED DEFAULT NULL;

  START TRANSACTION;

  SELECT id INTO v_slot_id
  FROM availability_slots
  WHERE doctor_id = p_doctor_id
    AND hospital_id = p_hospital_id
    AND slot_date = p_appointment_date
    AND slot_time = p_slot_time
    AND is_available = TRUE
  LIMIT 1
  FOR UPDATE;

  INSERT INTO appointments (
    patient_id, doctor_id, hospital_id, slot_id,
    appointment_date, slot_time, visit_type, selected_city, notes, status
  )
  VALUES (
    p_patient_id, p_doctor_id, p_hospital_id, v_slot_id,
    p_appointment_date, p_slot_time, p_visit_type, p_selected_city, p_notes, 'Pending'
  );

  SET p_appointment_id = LAST_INSERT_ID();

  IF v_slot_id IS NOT NULL THEN
    UPDATE availability_slots SET is_available = FALSE WHERE id = v_slot_id;
  END IF;

  COMMIT;
END$$

CREATE PROCEDURE sp_suggest_hospitals(
  IN p_city VARCHAR(80),
  IN p_lat DECIMAL(9, 6),
  IN p_lng DECIMAL(9, 6)
)
BEGIN
  SELECT
    h.id,
    h.name,
    h.city,
    h.address,
    h.reception_phone,
    h.rating,
    ROUND(
      6371 * ACOS(
        COS(RADIANS(p_lat)) * COS(RADIANS(h.latitude)) *
        COS(RADIANS(h.longitude) - RADIANS(p_lng)) +
        SIN(RADIANS(p_lat)) * SIN(RADIANS(h.latitude))
      ), 2
    ) AS distance_km,
    (
      SELECT COUNT(*) FROM availability_slots av
      WHERE av.hospital_id = h.id AND av.is_available = TRUE AND av.slot_date >= CURDATE()
    ) AS open_slots
  FROM hospitals h
  ORDER BY (LOWER(h.city) = LOWER(p_city)) DESC, distance_km ASC, h.rating DESC
  LIMIT 5;
END$$

DELIMITER ;
