import React, { useEffect, useState } from 'react';
import {
  Calendar,
  MapPin,
  FileUp,
  Stethoscope,
  MessageSquare,
  LogOut,
  FileText,
  Clock,
  Star,
  Bell,
} from 'lucide-react';
import type {
  Appointment,
  AuthenticatedUser,
  AvailabilitySlot,
  DiagnosisReport,
  DiseasePrediction,
  DoctorCard,
  HospitalCard,
  Prescription,
  RankedHospital,
} from '../types.ts';
import { ConsultationRoom } from './ConsultationRoom.tsx';

interface PatientDashboardProps {
  user: AuthenticatedUser;
  token: string;
  cities: string[];
  knownSymptoms: string[];
  hospitals: HospitalCard[];
  doctors: DoctorCard[];
  preselectedDoctorId?: number | null;
  preselectedHospitalId?: number | null;
  onLogout: () => void;
  onBackHome: () => void;
}

type PatientTab = 'book' | 'appointments' | 'reports' | 'symptoms';

export const PatientDashboard: React.FC<PatientDashboardProps> = ({
  user,
  token,
  cities,
  knownSymptoms,
  hospitals,
  doctors,
  preselectedDoctorId,
  preselectedHospitalId,
  onLogout,
  onBackHome,
}) => {
  const [tab, setTab] = useState<PatientTab>('book');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [reports, setReports] = useState<DiagnosisReport[]>([]);
  const [reminders, setReminders] = useState<Array<{ id: number; message: string; sent_at: string }>>([]);

  // Booking Flow State
  const [visitType, setVisitType] = useState<Appointment['visit_type']>('Regular Checkup');
  const [selectedCity, setSelectedCity] = useState<string>(user.city || cities[0] || 'Mumbai');
  const [desiredSpeciality, setDesiredSpeciality] = useState<string>('');
  const [mlHospitals, setMlHospitals] = useState<RankedHospital[]>([]);
  const [isRelocated, setIsRelocated] = useState(false);

  const [selectedHospitalId, setSelectedHospitalId] = useState<number | ''>(preselectedHospitalId || '');
  const [selectedDoctorId, setSelectedDoctorId] = useState<number | ''>(preselectedDoctorId || '');
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [selectedSlotTime, setSelectedSlotTime] = useState<string>('');
  const [bookingNotes, setBookingNotes] = useState<string>('');
  const [bookingMsg, setBookingMsg] = useState<string | null>(null);
  const [bookingErr, setBookingErr] = useState<string | null>(null);

  // Reschedule State
  const [rescheduleAppt, setRescheduleAppt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState<AvailabilitySlot[]>([]);

  // Review State
  const [reviewApptId, setReviewApptId] = useState<number | null>(null);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>('');

  // Consultation Room State
  const [activeRoomAppt, setActiveRoomAppt] = useState<Appointment | null>(null);

  // Upload Report State
  const [reportTitle, setReportTitle] = useState('');
  const [reportType, setReportType] = useState('Blood / Pathology Report');
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [reportNotice, setReportNotice] = useState<string | null>(null);

  // Symptom Checker State
  const [chosenSymptoms, setChosenSymptoms] = useState<string[]>([]);
  const [symptomFreeText, setSymptomFreeText] = useState('');
  const [predictions, setPredictions] = useState<DiseasePrediction[]>([]);
  const [recommendedSpec, setRecommendedSpec] = useState<string>('');
  const [disclaimer, setDisclaimer] = useState<string>('');

  async function refreshPatientData() {
    const [aRes, rRes] = await Promise.all([
      fetch('/api/patient/appointments', { headers: { Authorization: `Bearer ${token}` } }),
      fetch('/api/reports', { headers: { Authorization: `Bearer ${token}` } }),
    ]);
    const aData = await aRes.json();
    const rData = await rRes.json();
    if (aRes.ok) {
      setAppointments(aData.appointments || []);
      setPrescriptions(aData.prescriptions || []);
      setReminders(aData.reminders || []);
    }
    if (rRes.ok) {
      setReports(rData.reports || []);
    }
  }

  useEffect(() => {
    refreshPatientData();
  }, [token]);

  useEffect(() => {
    if (preselectedDoctorId) {
      setSelectedDoctorId(preselectedDoctorId);
      const doc = doctors.find((d) => d.id === preselectedDoctorId);
      if (doc) {
        setSelectedCity(doc.city);
        if (doc.primary_hospital_id) setSelectedHospitalId(doc.primary_hospital_id);
      }
    }
    if (preselectedHospitalId) {
      setSelectedHospitalId(preselectedHospitalId);
    }
  }, [preselectedDoctorId, preselectedHospitalId, doctors]);

  useEffect(() => {
    if (!selectedCity) return;
    fetch('/api/ml/recommend-hospitals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetCity: selectedCity,
        speciality: desiredSpeciality,
        patientCity: user.city || '',
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        setMlHospitals(data.recommendations || []);
        setIsRelocated(Boolean(data.isRelocated));
      });
  }, [selectedCity, desiredSpeciality, user.city]);

  useEffect(() => {
    if (!selectedDoctorId) {
      setSlots([]);
      return;
    }
    fetch(`/api/doctors/${selectedDoctorId}/slots`)
      .then((r) => r.json())
      .then((data) => {
        setSlots(data.slots || []);
      });
  }, [selectedDoctorId]);

  const cityHospitals = hospitals.filter(
    (h) => h.city.toLowerCase() === selectedCity.toLowerCase()
  );

  const availableDoctors = doctors.filter((d) => {
    const matchCity = d.city.toLowerCase() === selectedCity.toLowerCase();
    const matchHosp = !selectedHospitalId || d.primary_hospital_id === Number(selectedHospitalId);
    const matchSpec =
      !desiredSpeciality || d.speciality.toLowerCase().includes(desiredSpeciality.toLowerCase());
    return (selectedHospitalId ? matchHosp : matchCity) && matchSpec;
  });

  const availableDates = Array.from(new Set(slots.map((s) => s.slot_date))).sort();
  const slotsForDate = slots.filter((s) => s.slot_date === selectedDate);

  async function handleBookAppointment(e: React.FormEvent) {
    e.preventDefault();
    setBookingMsg(null);
    setBookingErr(null);

    if (!selectedHospitalId || !selectedDoctorId || !selectedDate || !selectedSlotTime) {
      setBookingErr('Please choose a hospital, doctor, date, and available time slot.');
      return;
    }

    const res = await fetch('/api/patient/appointments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        hospitalId: Number(selectedHospitalId),
        doctorId: Number(selectedDoctorId),
        appointmentDate: selectedDate,
        slotTime: selectedSlotTime,
        visitType,
        selectedCity,
        notes: bookingNotes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBookingErr(data.error || 'Booking failed');
      return;
    }
    setBookingMsg(data.message);
    setSelectedSlotTime('');
    setBookingNotes('');
    await refreshPatientData();
    // Refresh slots
    const sRes = await fetch(`/api/doctors/${selectedDoctorId}/slots`);
    const sData = await sRes.json();
    setSlots(sData.slots || []);
  }

  async function handleCancel(apptId: number) {
    const res = await fetch(`/api/patient/appointments/${apptId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'cancel' }),
    });
    if (res.ok) {
      await refreshPatientData();
    }
  }

  async function openReschedule(appt: Appointment) {
    setRescheduleAppt(appt);
    setRescheduleDate(appt.appointment_date);
    setRescheduleTime('');
    const sRes = await fetch(`/api/doctors/${appt.doctor_id}/slots`);
    const sData = await sRes.json();
    setRescheduleSlots(sData.slots || []);
  }

  async function submitReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleAppt || !rescheduleDate || !rescheduleTime) return;
    const res = await fetch(`/api/patient/appointments/${rescheduleAppt.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        action: 'reschedule',
        appointmentDate: rescheduleDate,
        slotTime: rescheduleTime,
      }),
    });
    if (res.ok) {
      setRescheduleAppt(null);
      await refreshPatientData();
    }
  }

  async function handleUploadReport(e: React.FormEvent) {
    e.preventDefault();
    setReportNotice(null);
    if (!reportFile || !reportTitle) return;
    const fd = new FormData();
    fd.append('title', reportTitle);
    fd.append('reportType', reportType);
    fd.append('reportFile', reportFile);
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });
    const data = await res.json();
    if (res.ok) {
      setReportNotice(data.message);
      setReportTitle('');
      setReportFile(null);
      await refreshPatientData();
    }
  }

  async function handlePredictDisease(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/ml/predict-disease', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        symptoms: chosenSymptoms,
        freeText: symptomFreeText,
        age: user.age,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setPredictions(data.predictions || []);
      setRecommendedSpec(data.recommendedSpeciality || '');
      setDisclaimer(data.disclaimer || '');
    }
  }

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewApptId) return;
    const res = await fetch('/api/patient/reviews', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        appointmentId: reviewApptId,
        rating: reviewRating,
        comment: reviewComment,
      }),
    });
    if (res.ok) {
      setReviewApptId(null);
      setReviewComment('');
      await refreshPatientData();
    }
  }

  return (
    <div className="min-h-[calc(100vh-65px)] flex flex-col md:flex-row bg-[#F8FAFC]">
      {/* Sidebar (256px) */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-slate-200 p-5 flex flex-col justify-between shrink-0">
        <div className="space-y-6">
          <div>
            <p className="text-xs text-slate-500">Patient Workspace</p>
            <h2 className="text-base font-bold text-slate-900 mt-0.5 truncate">{user.fullName}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Hometown: {user.city} · Age {user.age}
            </p>
          </div>

          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => setTab('book')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                tab === 'book' ? 'bg-teal-50 text-[#0F766E]' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Calendar className="w-4 h-4 shrink-0" />
              Book Checkup
            </button>
            <button
              type="button"
              onClick={() => setTab('appointments')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                tab === 'appointments' ? 'bg-teal-50 text-[#0F766E]' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              Appointments ({appointments.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('reports')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                tab === 'reports' ? 'bg-teal-50 text-[#0F766E]' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" />
              Reports & Rx
            </button>
            <button
              type="button"
              onClick={() => setTab('symptoms')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                tab === 'symptoms' ? 'bg-teal-50 text-[#0F766E]' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Stethoscope className="w-4 h-4 shrink-0" />
              Symptom Checker
            </button>
          </nav>

          {reminders.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-[#0F766E]" />
                Upcoming Reminders
              </p>
              {reminders.slice(0, 2).map((r) => (
                <p key={r.id} className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  {r.message}
                </p>
              ))}
            </div>
          )}
        </div>

        <div className="pt-6 border-t border-slate-200 flex flex-col gap-2">
          <button
            type="button"
            onClick={onBackHome}
            className="w-full px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 text-left"
          >
            Browse Public Directory
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 lg:p-8 max-w-6xl space-y-6">
        {tab === 'book' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Book Health Checkup</h1>
              <p className="text-sm text-slate-600 mt-1">
                Select visit purpose and city. Choosing a city outside your hometown ({user.city}) automatically ranks top hospitals nearby.
              </p>
            </div>

            {/* Visit Type + Location Selection */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Visit Type</label>
                  <select
                    value={visitType}
                    onChange={(e) => setVisitType(e.target.value as Appointment['visit_type'])}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  >
                    <option value="Regular Checkup">Regular Checkup</option>
                    <option value="New">New Consultation</option>
                    <option value="Disease">Disease / Illness</option>
                    <option value="Diagnosis Report">Diagnosis Report Review</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Target City (Profile Hometown: {user.city})
                  </label>
                  <select
                    value={selectedCity}
                    onChange={(e) => {
                      setSelectedCity(e.target.value);
                      setSelectedHospitalId('');
                      setSelectedDoctorId('');
                    }}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  >
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Speciality Filter (Optional)
                  </label>
                  <input
                    type="text"
                    value={desiredSpeciality}
                    onChange={(e) => setDesiredSpeciality(e.target.value)}
                    placeholder="e.g. Cardiology, Neurology"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              {/* Relocated / ML Hospital Suggestions */}
              {isRelocated && mlHospitals.length > 0 && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#0F766E] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      Suggested Hospitals near {selectedCity} (Ranked by distance, rating, speciality & slot availability)
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {mlHospitals.slice(0, 3).map((mh) => (
                      <button
                        key={mh.id}
                        type="button"
                        onClick={() => {
                          setSelectedCity(mh.city);
                          setSelectedHospitalId(mh.id);
                        }}
                        className={`text-left p-4 rounded-lg border transition-colors ${
                          Number(selectedHospitalId) === mh.id
                            ? 'border-[#0F766E] bg-teal-50/40'
                            : 'border-slate-200 bg-slate-50 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs text-slate-500 font-mono-tabular mb-1">
                          <span>Score {Math.round(mh.matchScore * 100)}%</span>
                          <span>{mh.distanceKm} km</span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900 line-clamp-1">{mh.name}</p>
                        <p className="text-xs text-slate-600 mt-1">
                          {mh.city} · ★ {Number(mh.rating ?? 0).toFixed(1)} · {mh.availableSlotsCount} open slots
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Step-by-step Hospital -> Doctor -> Date -> Slot */}
              <form onSubmit={handleBookAppointment} className="pt-4 border-t border-slate-200 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      1. Select Hospital in {selectedCity}
                    </label>
                    <select
                      required
                      value={selectedHospitalId}
                      onChange={(e) => {
                        setSelectedHospitalId(e.target.value ? Number(e.target.value) : '');
                        setSelectedDoctorId('');
                        setSelectedSlotTime('');
                      }}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                    >
                      <option value="">Choose a hospital...</option>
                      {cityHospitals.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} (★ {Number(h.rating ?? 0).toFixed(1)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      2. Select Verified Doctor
                    </label>
                    <select
                      required
                      value={selectedDoctorId}
                      onChange={(e) => {
                        setSelectedDoctorId(e.target.value ? Number(e.target.value) : '');
                        setSelectedSlotTime('');
                      }}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                    >
                      <option value="">Choose a doctor...</option>
                      {availableDoctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.full_name} — {d.speciality} (₹{d.consultation_fee})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedDoctorId && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        3. Select Date
                      </label>
                      <select
                        value={selectedDate}
                        onChange={(e) => {
                          setSelectedDate(e.target.value);
                          setSelectedSlotTime('');
                        }}
                        className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                      >
                        {availableDates.length === 0 ? (
                          <option value={selectedDate}>{selectedDate}</option>
                        ) : (
                          availableDates.map((dt) => (
                            <option key={dt} value={dt}>
                              {dt}
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        4. Select Available Time Slot
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {slotsForDate.length === 0 ? (
                          <p className="text-xs text-slate-500 py-2">No published slots on this date.</p>
                        ) : (
                          slotsForDate.map((s) => {
                            const taken = s.is_available === 0;
                            return (
                              <button
                                key={s.id}
                                type="button"
                                disabled={taken}
                                onClick={() => setSelectedSlotTime(s.slot_time)}
                                className={`px-3 py-2 text-xs font-mono-tabular rounded-lg border transition-colors ${
                                  taken
                                    ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                                    : selectedSlotTime === s.slot_time
                                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#0F766E]'
                                }`}
                              >
                                {s.slot_time}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Symptoms / Checkup Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={bookingNotes}
                    onChange={(e) => setBookingNotes(e.target.value)}
                    placeholder="Briefly describe checkup reason or current symptoms..."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>

                {bookingErr && <p className="text-xs text-red-600 font-medium">{bookingErr}</p>}
                {bookingMsg && <p className="text-xs text-emerald-700 font-medium">{bookingMsg}</p>}

                <button
                  type="submit"
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors"
                >
                  Confirm Appointment Slot
                </button>
              </form>
            </div>
          </div>
        )}

        {tab === 'appointments' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">My Appointments & Tele-Consultations</h1>
              <p className="text-sm text-slate-600 mt-1">
                Reschedule, cancel, or launch real-time chat and WebRTC voice/video calls for confirmed appointments.
              </p>
            </div>

            {appointments.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                <p className="text-sm font-medium text-slate-700">No appointments booked yet.</p>
                <button
                  type="button"
                  onClick={() => setTab('book')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg"
                >
                  Book Your First Checkup
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {appointments.map((a) => (
                  <div
                    key={a.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono-tabular font-semibold text-slate-800">
                          {a.appointment_date} · {a.slot_time}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{a.visit_type}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            a.status === 'Confirmed'
                              ? 'text-emerald-700'
                              : a.status === 'Pending'
                                ? 'text-amber-700'
                                : a.status === 'Completed'
                                  ? 'text-slate-700'
                                  : 'text-red-700'
                          }`}
                        >
                          {a.status}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">
                        {a.doctor_name} — {a.speciality}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {a.hospital_name} ({a.selected_city})
                      </p>
                      {a.notes && <p className="text-xs text-slate-500 pt-1">Note: {a.notes}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {a.status === 'Confirmed' && (
                        <button
                          type="button"
                          onClick={() => setActiveRoomAppt(a)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg whitespace-nowrap"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Chat & Video Call
                        </button>
                      )}
                      {(a.status === 'Pending' || a.status === 'Confirmed') && (
                        <>
                          <button
                            type="button"
                            onClick={() => openReschedule(a)}
                            className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancel(a.id)}
                            className="px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {a.status === 'Completed' && !a.review_id && (
                        <button
                          type="button"
                          onClick={() => setReviewApptId(a.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg"
                        >
                          <Star className="w-3.5 h-3.5" />
                          Rate Doctor
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Reschedule Box */}
            {rescheduleAppt && (
              <form
                onSubmit={submitReschedule}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900">
                    Reschedule Appointment with {rescheduleAppt.doctor_name}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setRescheduleAppt(null)}
                    className="text-xs text-slate-500 hover:text-slate-900"
                  >
                    Close
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <input
                    type="date"
                    required
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular"
                  />
                  <select
                    required
                    value={rescheduleTime}
                    onChange={(e) => setRescheduleTime(e.target.value)}
                    className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular bg-white"
                  >
                    <option value="">Select available slot...</option>
                    {rescheduleSlots
                      .filter((s) => s.slot_date === rescheduleDate && s.is_available === 1)
                      .map((s) => (
                        <option key={s.id} value={s.slot_time}>
                          {s.slot_time}
                        </option>
                      ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg"
                >
                  Save New Slot
                </button>
              </form>
            )}

            {/* Review Modal */}
            {reviewApptId && (
              <form
                onSubmit={submitReview}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <h4 className="text-sm font-bold text-slate-900">Submit Consultation Feedback</h4>
                <div className="flex items-center gap-3">
                  <label className="text-xs text-slate-600">Rating:</label>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} Stars
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Optional comment about your checkup experience..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg"
                  >
                    Submit Review
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewApptId(null)}
                    className="px-4 py-2 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {tab === 'reports' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Diagnosis Reports & Prescriptions</h1>
              <p className="text-sm text-slate-600 mt-1">
                Upload PDF or image lab reports for your doctors to review and read issued prescription notes.
              </p>
            </div>

            <form onSubmit={handleUploadReport} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <FileUp className="w-4 h-4 text-[#0F766E]" />
                Upload New Diagnosis Report
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  placeholder="Report title (e.g. Lipid Profile Nov 2026)"
                  className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                  className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option>Blood / Pathology Report</option>
                  <option>ECG / Cardiac Echo</option>
                  <option>MRI / CT / X-Ray</option>
                  <option>Prescription / Discharge Summary</option>
                </select>
                <input
                  type="file"
                  required
                  accept=".pdf,image/*"
                  onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                  className="text-xs text-slate-600 py-1.5"
                />
              </div>
              {reportNotice && <p className="text-xs text-emerald-700 font-medium">{reportNotice}</p>}
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg"
              >
                Upload Report
              </button>
            </form>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Uploaded Diagnosis Reports ({reports.length})</h3>
                {reports.length === 0 ? (
                  <p className="text-xs text-slate-500">No diagnosis reports uploaded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {reports.map((r) => (
                      <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-slate-900">{r.title}</p>
                          <p className="text-xs text-slate-500">
                            {r.report_type} · {r.uploaded_at.slice(0, 10)}
                          </p>
                        </div>
                        <a
                          href={r.file_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-medium text-[#0F766E] hover:underline shrink-0"
                        >
                          View File
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Doctor Prescriptions ({prescriptions.length})</h3>
                {prescriptions.length === 0 ? (
                  <p className="text-xs text-slate-500">No prescriptions recorded yet.</p>
                ) : (
                  <div className="space-y-3">
                    {prescriptions.map((p) => (
                      <div key={p.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-semibold text-slate-800">{p.doctor_name}</span>
                          <span className="font-mono-tabular">{p.created_at.slice(0, 10)}</span>
                        </div>
                        <p className="text-xs font-medium text-slate-900">Diagnosis: {p.diagnosis}</p>
                        <p className="text-xs text-slate-700">Rx: {p.medications}</p>
                        {p.advice && <p className="text-xs text-slate-500">Advice: {p.advice}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'symptoms' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">ML Symptom Checker & Speciality Triage</h1>
              <p className="text-sm text-slate-600 mt-1">
                Select symptoms or describe how you feel to find the most likely conditions and recommended specialist.
              </p>
            </div>

            <form onSubmit={handlePredictDisease} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-700 mb-2">Common Symptoms (Select all that apply)</p>
                <div className="flex flex-wrap gap-2">
                  {knownSymptoms.map((sym) => {
                    const active = chosenSymptoms.includes(sym);
                    return (
                      <button
                        key={sym}
                        type="button"
                        onClick={() =>
                          setChosenSymptoms((prev) =>
                            active ? prev.filter((s) => s !== sym) : [...prev, sym]
                          )
                        }
                        className={`px-3 py-1.5 text-xs rounded-md border transition-colors ${
                          active
                            ? 'bg-[#0F766E] text-white border-[#0F766E]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {sym}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Additional Symptom Description
                </label>
                <textarea
                  rows={2}
                  value={symptomFreeText}
                  onChange={(e) => setSymptomFreeText(e.target.value)}
                  placeholder="Describe duration, severity, or additional symptoms (e.g. persistent headache and blurred vision for 3 days)..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>

              <button
                type="submit"
                disabled={chosenSymptoms.length === 0 && !symptomFreeText.trim()}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-lg"
              >
                Analyze Symptoms
              </button>
            </form>

            {predictions.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                  <div>
                    <p className="text-xs text-slate-500">Recommended Specialist Department</p>
                    <h3 className="text-lg font-bold text-[#0F766E]">{recommendedSpec}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDesiredSpeciality(recommendedSpec);
                      setTab('book');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg whitespace-nowrap"
                  >
                    Book {recommendedSpec} Checkup
                  </button>
                </div>

                <div className="space-y-3">
                  {predictions.map((pred, i) => (
                    <div key={i} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                      <div className="flex items-center justify-between gap-4">
                        <p className="text-sm font-bold text-slate-900">{pred.disease}</p>
                        <span className="text-xs font-mono-tabular font-semibold text-slate-700">
                          {Math.round(pred.probability * 100)}% match · {pred.urgency}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{pred.guidance}</p>
                      <p className="text-xs text-slate-500">
                        Matched symptoms: {pred.matchedSymptoms.join(', ')}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed">
                  {disclaimer}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {activeRoomAppt && (
        <ConsultationRoom
          appointmentId={activeRoomAppt.id}
          counterpartName={activeRoomAppt.doctor_name || 'Doctor'}
          counterpartMeta={`${activeRoomAppt.speciality} · ${activeRoomAppt.hospital_name}`}
          token={token}
          currentRole="patient"
          onClose={() => setActiveRoomAppt(null)}
        />
      )}
    </div>
  );
};
