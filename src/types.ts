export interface Speciality {
  id: number;
  name: string;
  description: string;
}

export interface DoctorCard {
  id: number;
  full_name: string;
  email: string;
  mobile: string;
  age: number;
  degree: string;
  speciality: string;
  experience_years: number;
  working_hospital_name: string;
  city: string;
  profile_photo_url: string;
  consultation_fee: number;
  rating: number;
  total_reviews: number;
  approval_status: 'Pending' | 'Approved' | 'Rejected';
  primary_hospital_id?: number;
}

export interface HospitalCard {
  id: number;
  name: string;
  city: string;
  state: string;
  address: string;
  pincode: string;
  reception_phone: string;
  email: string | null;
  latitude: number;
  longitude: number;
  rating: number;
  departments: string[];
  about: string;
  primary_image: string;
}

export interface HospitalDetail extends HospitalCard {
  images: Array<{
    id: number;
    image_url: string;
    caption: string;
    is_primary: number;
  }>;
  doctors: Array<{
    id: number;
    full_name: string;
    age: number;
    degree: string;
    speciality: string;
    experience_years: number;
    profile_photo_url: string;
    consultation_fee: number;
    rating: number;
  }>;
}

export interface AvailabilitySlot {
  id: number;
  doctor_id: number;
  hospital_id: number;
  hospital_name?: string;
  slot_date: string;
  slot_time: string;
  is_available: number;
}

export interface Appointment {
  id: number;
  patient_id: number;
  doctor_id: number;
  hospital_id: number;
  appointment_date: string;
  slot_time: string;
  visit_type: 'Regular Checkup' | 'New' | 'Disease' | 'Diagnosis Report';
  selected_city: string;
  notes: string | null;
  status: 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled' | 'Rejected';
  doctor_name?: string;
  doctor_degree?: string;
  speciality?: string;
  doctor_photo?: string;
  consultation_fee?: number;
  hospital_name?: string;
  hospital_address?: string;
  hospital_phone?: string;
  review_id?: number | null;
  patient_name?: string;
  patient_mobile?: string;
  patient_age?: number;
  patient_city?: string;
  patient_address?: string;
}

export interface DiagnosisReport {
  id: number;
  patient_id: number;
  appointment_id: number | null;
  title: string;
  report_type: string;
  file_url: string;
  file_name: string;
  uploaded_at: string;
}

export interface Prescription {
  id: number;
  appointment_id: number;
  doctor_id: number;
  patient_id: number;
  diagnosis: string;
  medications: string;
  advice: string;
  created_at: string;
  doctor_name?: string;
  speciality?: string;
  patient_name?: string;
}

export interface ChatMessage {
  id: number;
  appointment_id: number;
  sender_user_id: number;
  sender_role: string;
  sender_name: string;
  message_text: string;
  sent_at: string;
}

export interface RankedHospital {
  id: number;
  name: string;
  city: string;
  address: string;
  phone: string;
  rating: number;
  image_url: string;
  departments: string[];
  availableSlotsCount: number;
  matchingDoctorsCount: number;
  distanceKm: number;
  matchScore: number;
  scoreBreakdown: {
    specialityMatch: number;
    ratingScore: number;
    distanceScore: number;
    availabilityScore: number;
  };
}

export interface DiseasePrediction {
  disease: string;
  probability: number;
  recommendedSpeciality: string;
  urgency: 'Routine' | 'Prompt' | 'Urgent';
  matchedSymptoms: string[];
  guidance: string;
}

export interface AuthenticatedUser {
  userId: number;
  role: 'patient' | 'doctor' | 'admin';
  fullName: string;
  email: string | null;
  mobile: string;
  patientId?: number;
  doctorId?: number;
  age?: number;
  address?: string;
  city?: string;
  pincode?: string;
  degree?: string;
  speciality?: string;
  experienceYears?: number;
  workingHospitalName?: string;
  profilePhotoUrl?: string;
  consultationFee?: number;
  rating?: number;
  approvalStatus?: 'Pending' | 'Approved' | 'Rejected';
  rejectionReason?: string | null;
}
