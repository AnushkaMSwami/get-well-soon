import React, { useState } from 'react';
import { Search, MapPin, Phone, Star, ArrowRight, Stethoscope, Building2, X } from 'lucide-react';
import type { DiseasePrediction, DoctorCard, HospitalCard, Speciality } from '../types.ts';
import type { AuthModalMode } from './AuthPortalModal.tsx';

interface GeneralPortalProps {
  cities: string[];
  specialities: Speciality[];
  knownSymptoms: string[];
  doctors: DoctorCard[];
  hospitals: HospitalCard[];
  selectedCity: string;
  selectedSpeciality: string;
  searchQuery: string;
  onCityChange: (city: string) => void;
  onSpecialityChange: (spec: string) => void;
  onSearchChange: (q: string) => void;
  onOpenAuth: (mode: AuthModalMode) => void;
  onOpenHospital: (hospitalId: number) => void;
  onBookDoctor: (doctorId: number, hospitalId?: number) => void;
  onOpenAdmin: () => void;
}

export const GeneralPortal: React.FC<GeneralPortalProps> = ({
  cities,
  specialities,
  knownSymptoms,
  doctors,
  hospitals,
  selectedCity,
  selectedSpeciality,
  searchQuery,
  onCityChange,
  onSpecialityChange,
  onSearchChange,
  onOpenAuth,
  onOpenHospital,
  onBookDoctor,
  onOpenAdmin,
}) => {
  const [quickSymptoms, setQuickSymptoms] = useState<string[]>([]);
  const [quickText, setQuickText] = useState('');
  const [quickResult, setQuickResult] = useState<{
    predictions: DiseasePrediction[];
    recommendedSpeciality: string;
    disclaimer: string;
  } | null>(null);
  const [footerModal, setFooterModal] = useState<'about' | 'contact' | 'privacy' | null>(null);

  async function runQuickTriage(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/ml/predict-disease', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symptoms: quickSymptoms, freeText: quickText }),
    });
    const data = await res.json();
    if (res.ok) {
      setQuickResult(data);
    }
  }

  return (
    <div className="bg-[#F8FAFC] text-[#0F172A]">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-7 sm:p-10">
            <div className="space-y-4">
              <p className="text-xs font-medium text-[#0F766E]">
                Verified Doctors · Multispecialty Hospitals · Preventive Checkups
              </p>
              <h1
                className="font-bold tracking-tight text-slate-900 leading-[1.12]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.35rem)', textWrap: 'balance' }}
              >
                Book trusted health checkups across India.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Compare verified specialists, explore accredited hospital campuses, check symptoms early, and consult confirmed doctors over real-time chat or video.
              </p>
            </div>

            {/* Search & City Selector */}
            <div className="mt-8 pt-6 border-t border-slate-200 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-5 relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    aria-label="Select City"
                    value={selectedCity}
                    onChange={(e) => onCityChange(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  >
                    <option value="All">All Cities</option>
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-7 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search doctor, speciality, or hospital..."
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenAuth('patient-login')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap"
                >
                  Book Appointment
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('patient-signup')}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Patient Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('doctor-register')}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  Doctor Register
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[320px]">
            <img
              src="/src/assets/images/hero_medical_clinic_1795280566098.jpg"
              alt="Get Well Soon sunlit multispecialty clinic lobby"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Top Doctors Directory */}
      <section id="doctors" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-slate-200">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#0F766E]">Verified Clinical Directory</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">Top Doctors</h2>
            <p className="text-sm text-slate-600 mt-1">
              Every listed physician holds administrator-verified medical credentials.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by City"
              value={selectedCity}
              onChange={(e) => onCityChange(e.target.value)}
              className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
            >
              <option value="All">All Cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Speciality"
              value={selectedSpeciality}
              onChange={(e) => onSpecialityChange(e.target.value)}
              className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
            >
              <option value="All">All Specialities</option>
              {specialities.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {doctors.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
            No approved doctors match your selected city or speciality filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {doctors.map((doc) => (
              <article
                key={doc.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="flex items-start gap-4">
                  <img
                    src={doc.profile_photo_url}
                    alt={doc.full_name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-lg object-cover bg-slate-100 shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-medium text-[#0F766E] truncate">{doc.speciality}</p>
                    <h3 className="text-base font-bold text-slate-900 truncate">{doc.full_name}</h3>
                    <p className="text-xs text-slate-600 truncate">{doc.degree}</p>
                    <p className="text-xs text-slate-500 font-mono-tabular">
                      Age {doc.age} · {doc.experience_years} yrs exp · ★ {Number(doc.rating ?? 0).toFixed(1)}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-800 truncate">{doc.working_hospital_name}</p>
                    <p className="text-xs text-slate-500 font-mono-tabular">
                      {doc.city} · ₹{doc.consultation_fee}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onBookDoctor(doc.id, doc.primary_hospital_id)}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Book Slot
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Hospitals Showcase */}
      <section id="hospitals" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-slate-200">
        <div className="mb-8">
          <p className="text-xs font-medium text-[#0F766E]">Partner Campuses & Diagnostics</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">Hospitals</h2>
          <p className="text-sm text-slate-600 mt-1">
            Select any hospital campus to view photos, departments, affiliated specialists, and reception phone numbers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {hospitals.map((h) => (
            <article
              key={h.id}
              onClick={() => onOpenHospital(h.id)}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden cursor-pointer hover:border-[#0F766E] transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="aspect-4/3 bg-slate-100 overflow-hidden">
                  <img
                    src={h.primary_image}
                    alt={h.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{h.city}</span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-slate-800 font-medium">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      {Number(h.rating ?? 0).toFixed(1)}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 line-clamp-2">{h.name}</h3>
                  <p className="text-xs text-slate-600 line-clamp-2">{h.departments.join(' · ')}</p>
                </div>
              </div>

              <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-slate-700 font-mono-tabular">
                  <Phone className="w-3.5 h-3.5 text-[#0F766E]" />
                  {h.reception_phone}
                </span>
                <span className="font-semibold text-[#0F766E]">Details →</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Public Symptom Checker Preview */}
      <section id="symptom-check" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-slate-200">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0F766E]">
              <Stethoscope className="w-4 h-4" />
              Pre-Visit Triage Assistant
            </div>
            <h2 className="text-2xl font-bold text-slate-900">Not sure which specialist to book?</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Select your symptoms to check likely conditions and see which clinical department fits best.
            </p>
            <p className="text-xs text-slate-500 leading-relaxed pt-2">
              Note: This tool provides informational guidance only and is not a substitute for a clinical diagnosis.
            </p>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <form onSubmit={runQuickTriage} className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {knownSymptoms.slice(0, 16).map((sym) => {
                  const active = quickSymptoms.includes(sym);
                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={() =>
                        setQuickSymptoms((prev) =>
                          active ? prev.filter((s) => s !== sym) : [...prev, sym]
                        )
                      }
                      className={`px-2.5 py-1.5 text-xs rounded-md border transition-colors ${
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
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={quickText}
                  onChange={(e) => setQuickText(e.target.value)}
                  placeholder="Or describe symptoms (e.g. fever and cough for 2 days)..."
                  className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
                <button
                  type="submit"
                  disabled={quickSymptoms.length === 0 && !quickText.trim()}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-lg whitespace-nowrap"
                >
                  Check Symptoms
                </button>
              </div>
            </form>

            {quickResult && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm">
                    Recommended Speciality:{' '}
                    <span className="font-bold text-[#0F766E]">{quickResult.recommendedSpeciality}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSpecialityChange(quickResult.recommendedSpeciality);
                      document.getElementById('doctors')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="text-xs font-semibold text-[#0F766E] hover:underline"
                  >
                    Filter Doctors →
                  </button>
                </div>
                <div className="space-y-1.5">
                  {quickResult.predictions.map((p, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs text-slate-700">
                      <span className="font-medium">{p.disease}</span>
                      <span className="font-mono-tabular text-slate-500">
                        {Math.round(p.probability * 100)}% · {p.urgency}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-amber-800">{quickResult.disclaimer}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Portal Access Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 border-t border-slate-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-base font-bold text-slate-900">Patient Portal</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Book checkups, receive out-of-town hospital recommendations, upload diagnosis reports, and join video calls.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenAuth('patient-login')}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg"
              >
                Patient Login
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('patient-signup')}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                Sign Up
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-base font-bold text-slate-900">Doctor Portal</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Register with your degree and medical council proof, manage availability slots, review reports, and prescribe care.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenAuth('doctor-login')}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
              >
                Doctor Login
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('doctor-register')}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                Register
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-base font-bold text-slate-900">Account Recovery & Verification</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Reset a forgotten patient or doctor password with OTP verification, or verify pending doctor credentials.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenAuth('forgot-password')}
                className="px-4 py-2 text-xs font-semibold text-[#0F766E] bg-teal-50 hover:bg-teal-100 rounded-lg"
              >
                Forgot Password
              </button>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Admin Approval
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Building2 className="w-4 h-4 text-[#0F766E]" />
            Get Well Soon · Online Health Checkup Booking & Management System
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => setFooterModal('about')} className="hover:text-slate-900">
              About
            </button>
            <button type="button" onClick={() => setFooterModal('contact')} className="hover:text-slate-900">
              Contact
            </button>
            <button type="button" onClick={() => setFooterModal('privacy')} className="hover:text-slate-900">
              Privacy Policy
            </button>
          </div>
        </div>
      </footer>

      {footerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-slate-900 capitalize">{footerModal}</h4>
              <button
                type="button"
                onClick={() => setFooterModal(null)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              {footerModal === 'about' &&
                'Get Well Soon connects patients with verified specialists and accredited multispecialty hospitals across India for preventive checkups, lab report reviews, and tele-consultations.'}
              {footerModal === 'contact' &&
                'Patient & Hospital Support Desk: care@getwellsoon.in · Helpline: +91 22 4890 1100 (Mon–Sat, 8:00 AM to 8:00 PM IST).'}
              {footerModal === 'privacy' &&
                'Uploaded medical reports, prescriptions, and consultation logs are restricted strictly to the patient and their confirmed treating physician.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
