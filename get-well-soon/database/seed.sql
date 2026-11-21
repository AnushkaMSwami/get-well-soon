USE get_well_soon;

INSERT INTO specialities (name, description) VALUES
('Cardiology', 'Heart, blood pressure, ECG, and vascular preventive checkups'),
('Neurology', 'Brain, migraine, nerve conduction, and headache care'),
('Skin and Hair Specialist', 'Dermatology, scalp disorders, acne, and clinical hair care'),
('General Medicine', 'Comprehensive physical checkups, fever, metabolic, and preventive health'),
('Ayurveda (BAMS)', 'Holistic lifestyle, digestive health, and constitutional therapies'),
('Orthopedics', 'Joint pain, spine care, sports injuries, and bone health'),
('Pulmonology', 'Respiratory care, asthma, bronchitis, and lung function checkups'),
('Endocrinology', 'Diabetes, thyroid, and hormonal metabolic balance'),
('Pediatrics', 'Infant, child, and adolescent preventive checkups and immunization'),
('Gynecology', 'Women wellness, prenatal screening, and preventive health');

INSERT INTO hospitals (name, city, state, address, pincode, reception_phone, email, latitude, longitude, rating, about) VALUES
('Sahyadri Multispecialty Health Center', 'Mumbai', 'Maharashtra', '142 Annie Besant Road, Worli, Mumbai 400018', '400018', '+91 22 4890 1120', 'desk@sahyadrihealth.in', 19.017600, 72.816200, 4.90, 'NABH-accredited preventive diagnostics and tertiary consultation hub in South Mumbai.'),
('Deccan Care Institute & Diagnostics', 'Pune', 'Maharashtra', '88 Prabhat Road, Deccan Gymkhana, Pune 411004', '411004', '+91 20 6721 4400', 'appointments@deccancare.in', 18.515800, 73.839700, 4.80, 'Integrated clinical diagnostics and restorative outpatient care serving central Pune.'),
('Indiranagar CityMed Hospital', 'Bengaluru', 'Karnataka', '45 100 Feet Road, Indiranagar, Bengaluru 560038', '560038', '+91 80 4123 9900', 'care@citymedblr.in', 12.978400, 77.640800, 4.90, 'Comprehensive executive health checkup campus offering rapid lab turnarounds.'),
('Capital Heart & Neuro Clinic', 'Delhi', 'Delhi NCR', '19 Safdarjung Enclave, New Delhi 110029', '110029', '+91 11 4602 7780', 'reception@capitalheart.in', 28.564700, 77.194900, 4.70, 'Focused outpatient specialist institute near AIIMS metro corridor.'),
('Jubilee Wellness & Multispecialty', 'Hyderabad', 'Telangana', 'Road No. 36, Jubilee Hills, Hyderabad 500033', '500033', '+91 40 2355 8811', 'hello@jubileewellness.in', 17.432600, 78.407100, 4.80, 'Family-centered preventive medicine campus in Jubilee Hills.'),
('Adyar Coastal Medical Center', 'Chennai', 'Tamil Nadu', '27 Sardar Patel Road, Adyar, Chennai 600020', '600020', '+91 44 2441 6600', 'info@adyarmedical.in', 13.006800, 80.257400, 4.60, 'Trusted South Chennai clinical care center blending internal medicine with ortho care.'),
('Bandra Preventive Care Pavilion', 'Mumbai', 'Maharashtra', '12 Pali Hill Road, Bandra West, Mumbai 400050', '400050', '+91 22 2640 5522', 'desk@bandracare.in', 19.060700, 72.829500, 4.70, 'Boutique outpatient clinic and diagnostic pavilion in Bandra West.'),
('Kothrud Holistic & Ortho Hospital', 'Pune', 'Maharashtra', 'Paud Road, Near Karve Statue, Kothrud, Pune 411038', '411038', '+91 20 2543 9100', 'frontdesk@kothrudortho.in', 18.507400, 73.807700, 4.50, 'Community multispecialty clinic in West Pune providing fracture care and Ayurveda.');

INSERT INTO hospital_images (hospital_id, image_url, caption, is_primary) VALUES
(1, '/assets/images/hospital_campus_exterior.jpg', 'Sahyadri Main Campus', TRUE),
(2, '/assets/images/hospital_diagnostic_wing.jpg', 'Deccan Care Diagnostic Wing', TRUE),
(3, '/assets/images/hospital_campus_exterior.jpg', 'Indiranagar CityMed Building', TRUE),
(4, '/assets/images/hero_medical_clinic.jpg', 'Capital Heart Lobby', TRUE),
(5, '/assets/images/hospital_campus_exterior.jpg', 'Jubilee Wellness Atrium', TRUE),
(6, '/assets/images/hospital_diagnostic_wing.jpg', 'Adyar Coastal Wing', TRUE),
(7, '/assets/images/hero_medical_clinic.jpg', 'Bandra Preventive Care', TRUE),
(8, '/assets/images/hospital_campus_exterior.jpg', 'Kothrud Ortho Campus', TRUE);

-- Password hashes below are placeholder bcrypt hashes; replace via registration or password reset in production
INSERT INTO users (role, full_name, email, mobile, password_hash) VALUES
('doctor', 'Dr. Rajesh Kumar', 'rajesh.kumar@getwellsoon.in', '9820111001', '$2b$10$demoPlaceholderHash000000000000000000000000000000001'),
('doctor', 'Dr. Priya Sharma', 'priya.sharma@getwellsoon.in', '9820111002', '$2b$10$demoPlaceholderHash000000000000000000000000000000002'),
('doctor', 'Dr. Rohan Sharma', 'rohan.sharma@getwellsoon.in', '9820111003', '$2b$10$demoPlaceholderHash000000000000000000000000000000003'),
('doctor', 'Dr. Ananya Deshmukh', 'ananya.deshmukh@getwellsoon.in', '9820111004', '$2b$10$demoPlaceholderHash000000000000000000000000000000004'),
('doctor', 'Dr. Vikramaditya Kulkarni', 'vikram.kulkarni@getwellsoon.in', '9820111005', '$2b$10$demoPlaceholderHash000000000000000000000000000000005'),
('doctor', 'Dr. Kavita Nair', 'kavita.nair@getwellsoon.in', '9820111006', '$2b$10$demoPlaceholderHash000000000000000000000000000000006'),
('doctor', 'Dr. Siddharth Menon', 'siddharth.menon@getwellsoon.in', '9820111007', '$2b$10$demoPlaceholderHash000000000000000000000000000000007'),
('doctor', 'Dr. Arvind Malhotra', 'arvind.malhotra@getwellsoon.in', '9820111008', '$2b$10$demoPlaceholderHash000000000000000000000000000000008'),
('doctor', 'Dr. Meera Reddy', 'meera.reddy@getwellsoon.in', '9820111009', '$2b$10$demoPlaceholderHash000000000000000000000000000000009'),
('doctor', 'Dr. Arjun Verma', 'arjun.verma@getwellsoon.in', '9820111010', '$2b$10$demoPlaceholderHash000000000000000000000000000000010'),
('doctor', 'Dr. Sneha Joshi', 'sneha.joshi@getwellsoon.in', '9820111011', '$2b$10$demoPlaceholderHash000000000000000000000000000000011'),
('doctor', 'Dr. Karthik Subramanian', 'karthik.sub@getwellsoon.in', '9820111012', '$2b$10$demoPlaceholderHash000000000000000000000000000000012'),
('patient', 'Aarav Mehta', 'aarav.mehta@example.in', '9811000001', '$2b$10$demoPlaceholderHash000000000000000000000000000000013'),
('patient', 'Neha Kulkarni', 'neha.k@example.in', '9811000002', '$2b$10$demoPlaceholderHash000000000000000000000000000000014'),
('patient', 'Rohan Iyer', 'rohan.iyer@example.in', '9811000003', '$2b$10$demoPlaceholderHash000000000000000000000000000000015'),
('patient', 'Pooja Kapoor', 'pooja.kapoor@example.in', '9811000004', '$2b$10$demoPlaceholderHash000000000000000000000000000000016'),
('patient', 'Aditya Rao', 'aditya.rao@example.in', '9811000005', '$2b$10$demoPlaceholderHash000000000000000000000000000000017'),
('patient', 'Divya Krishnan', 'divya.k@example.in', '9811000006', '$2b$10$demoPlaceholderHash000000000000000000000000000000018'),
('patient', 'Karan Bansal', 'karan.b@example.in', '9811000007', '$2b$10$demoPlaceholderHash000000000000000000000000000000019'),
('patient', 'Shreya Patil', 'shreya.p@example.in', '9811000008', '$2b$10$demoPlaceholderHash000000000000000000000000000000020'),
('patient', 'Manish Tiwari', 'manish.t@example.in', '9811000009', '$2b$10$demoPlaceholderHash000000000000000000000000000000021'),
('patient', 'Ritika Sen', 'ritika.s@example.in', '9811000010', '$2b$10$demoPlaceholderHash000000000000000000000000000000022'),
('patient', 'Suresh Babu', 'suresh.b@example.in', '9811000011', '$2b$10$demoPlaceholderHash000000000000000000000000000000023'),
('patient', 'Lakshmi Narayanan', 'lakshmi.n@example.in', '9811000012', '$2b$10$demoPlaceholderHash000000000000000000000000000000024'),
('patient', 'Tanvi Shah', 'tanvi.s@example.in', '9811000013', '$2b$10$demoPlaceholderHash000000000000000000000000000000025'),
('patient', 'Nikhil Gokhale', 'nikhil.g@example.in', '9811000014', '$2b$10$demoPlaceholderHash000000000000000000000000000000026'),
('patient', 'Varun Hegde', 'varun.h@example.in', '9811000015', '$2b$10$demoPlaceholderHash000000000000000000000000000000027'),
('patient', 'Anjali Chopra', 'anjali.c@example.in', '9811000016', '$2b$10$demoPlaceholderHash000000000000000000000000000000028'),
('patient', 'Prashant Reddy', 'prashant.r@example.in', '9811000017', '$2b$10$demoPlaceholderHash000000000000000000000000000000029'),
('patient', 'Swathi Venkat', 'swathi.v@example.in', '9811000018', '$2b$10$demoPlaceholderHash000000000000000000000000000000030'),
('patient', 'Omkar Pawar', 'omkar.p@example.in', '9811000019', '$2b$10$demoPlaceholderHash000000000000000000000000000000031'),
('patient', 'Ishita Bose', 'ishita.b@example.in', '9811000020', '$2b$10$demoPlaceholderHash000000000000000000000000000000032');

INSERT INTO doctors (user_id, age, degree, speciality_id, experience_years, working_hospital_name, city, profile_photo_url, consultation_fee, rating, approval_status) VALUES
(1, 48, 'MBBS, MD (General Medicine)', 4, 19, 'Sahyadri Multispecialty Health Center', 'Mumbai', '/assets/images/doctor_senior_male.jpg', 700, 4.90, 'Approved'),
(2, 41, 'MBBS, DM (Cardiology)', 1, 14, 'Sahyadri Multispecialty Health Center', 'Mumbai', '/assets/images/doctor_specialist_female.jpg', 1100, 4.90, 'Approved'),
(3, 37, 'MBBS, DM (Neurology)', 2, 10, 'Deccan Care Institute & Diagnostics', 'Pune', '/assets/images/doctor_neuro_male.jpg', 950, 4.80, 'Approved'),
(4, 35, 'MBBS, MD (Dermatology)', 3, 9, 'Bandra Preventive Care Pavilion', 'Mumbai', '/assets/images/doctor_specialist_female.jpg', 800, 4.80, 'Approved'),
(5, 45, 'BAMS, MD (Kayachikitsa)', 5, 17, 'Deccan Care Institute & Diagnostics', 'Pune', '/assets/images/doctor_senior_male.jpg', 600, 4.70, 'Approved'),
(6, 43, 'MBBS, DM (Endocrinology)', 8, 15, 'Indiranagar CityMed Hospital', 'Bengaluru', '/assets/images/doctor_specialist_female.jpg', 900, 4.90, 'Approved'),
(7, 39, 'MBBS, MS (Orthopedics)', 6, 12, 'Adyar Coastal Medical Center', 'Chennai', '/assets/images/doctor_neuro_male.jpg', 850, 4.70, 'Approved'),
(8, 52, 'MBBS, MD (Pulmonology)', 7, 22, 'Capital Heart & Neuro Clinic', 'Delhi', '/assets/images/doctor_senior_male.jpg', 1000, 4.80, 'Approved'),
(9, 38, 'MBBS, MD (Pediatrics)', 9, 11, 'Jubilee Wellness & Multispecialty', 'Hyderabad', '/assets/images/doctor_specialist_female.jpg', 700, 4.80, 'Approved'),
(10, 44, 'MBBS, DM (Cardiology)', 1, 16, 'Indiranagar CityMed Hospital', 'Bengaluru', '/assets/images/doctor_senior_male.jpg', 1150, 4.90, 'Approved'),
(11, 36, 'MBBS, MS (Obstetrics & Gynecology)', 10, 10, 'Jubilee Wellness & Multispecialty', 'Hyderabad', '/assets/images/doctor_specialist_female.jpg', 800, 4.70, 'Approved'),
(12, 34, 'MBBS, MD (General Medicine)', 4, 7, 'Kothrud Holistic & Ortho Hospital', 'Pune', '/assets/images/doctor_neuro_male.jpg', 650, 4.60, 'Pending');

INSERT INTO doctor_hospital (doctor_id, hospital_id, is_primary) VALUES
(1, 1, TRUE), (2, 1, TRUE), (3, 2, TRUE), (4, 7, TRUE),
(5, 2, TRUE), (6, 3, TRUE), (7, 6, TRUE), (8, 4, TRUE),
(9, 5, TRUE), (10, 3, TRUE), (11, 5, TRUE), (12, 8, TRUE);

INSERT INTO patients (user_id, age, address, city, pincode) VALUES
(13, 31, '402 Sea Breeze, Worli', 'Mumbai', '400018'),
(14, 28, '14 FC Road, Shivajinagar', 'Pune', '411004'),
(15, 39, '22 Indiranagar Stage 2', 'Bengaluru', '560038'),
(16, 34, 'B-18 Hauz Khas', 'Delhi', '110016'),
(17, 45, 'Plot 9 Madhapur', 'Hyderabad', '500081'),
(18, 29, '8 Besant Nagar', 'Chennai', '600090'),
(19, 52, 'Sector 15 Vashi', 'Mumbai', '400703'),
(20, 26, 'Kothrud Stand', 'Pune', '411038'),
(21, 41, 'Koramangala 4th Block', 'Bengaluru', '560034'),
(22, 33, 'Greater Kailash I', 'Delhi', '110048'),
(23, 56, 'Banjara Hills Rd 12', 'Hyderabad', '500034'),
(24, 49, 'T Nagar', 'Chennai', '600017'),
(25, 24, 'Bandra West', 'Mumbai', '400050'),
(26, 37, 'Aundh ITI Road', 'Pune', '411007'),
(27, 30, 'Whitefield Main Rd', 'Bengaluru', '560066'),
(28, 44, 'Vasant Kunj', 'Delhi', '110070'),
(29, 36, 'Gachibowli', 'Hyderabad', '500032'),
(30, 27, 'Adyar Gandhi Nagar', 'Chennai', '600020'),
(31, 32, 'Dadar West', 'Mumbai', '400028'),
(32, 35, 'Viman Nagar', 'Pune', '411014');

INSERT INTO availability_slots (doctor_id, hospital_id, slot_date, slot_time, is_available) VALUES
(1, 1, CURDATE(), '09:30 AM', TRUE),
(1, 1, CURDATE(), '11:00 AM', TRUE),
(2, 1, CURDATE(), '10:30 AM', FALSE),
(2, 1, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '04:00 PM', TRUE),
(3, 2, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '11:30 AM', FALSE),
(6, 3, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:00 AM', TRUE),
(8, 4, DATE_ADD(CURDATE(), INTERVAL 2 DAY), '05:00 PM', TRUE);

INSERT INTO appointments (patient_id, doctor_id, hospital_id, slot_id, appointment_date, slot_time, visit_type, selected_city, notes, status) VALUES
(1, 2, 1, 3, CURDATE(), '10:30 AM', 'Regular Checkup', 'Mumbai', 'Annual cardiac screening', 'Confirmed'),
(1, 3, 2, 5, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '11:30 AM', 'Disease', 'Pune', 'Recurring migraine check', 'Pending');
