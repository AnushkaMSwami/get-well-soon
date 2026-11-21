import { useEffect, useState } from 'react';
import type { AuthenticatedUser, DoctorCard, HospitalCard, Speciality } from './types.ts';
import { GeneralPortal } from './components/GeneralPortal.tsx';
import { AuthPortalModal, type AuthModalMode } from './components/AuthPortalModal.tsx';
import { HospitalDetailModal } from './components/HospitalDetailModal.tsx';
import { PatientDashboard } from './components/PatientDashboard.tsx';
import { DoctorDashboard } from './components/DoctorDashboard.tsx';
import { AdminPortal } from './components/AdminPortal.tsx';

type ActivePortal = 'general' | 'patient' | 'doctor' | 'admin';

export default function App() {
  const [activePortal, setActivePortal] = useState<ActivePortal>('general');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);

  const [cities, setCities] = useState<string[]>([]);
  const [specialities, setSpecialities] = useState<Speciality[]>([]);
  const [knownSymptoms, setKnownSymptoms] = useState<string[]>([]);
  const [doctors, setDoctors] = useState<DoctorCard[]>([]);
  const [hospitals, setHospitals] = useState<HospitalCard[]>([]);

  const [selectedCity, setSelectedCity] = useState<string>('All');
  const [selectedSpeciality, setSelectedSpeciality] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [authModalMode, setAuthModalMode] = useState<AuthModalMode | null>(null);
  const [hospitalModalId, setHospitalModalId] = useState<number | null>(null);
  const [preselectedDoctorId, setPreselectedDoctorId] = useState<number | null>(null);
  const [preselectedHospitalId, setPreselectedHospitalId] = useState<number | null>(null);

  async function loadMeta() {
    const res = await fetch('/api/meta');
    const data = await res.json();
    if (res.ok) {
      setCities(data.cities || []);
      setSpecialities(data.specialities || []);
      setKnownSymptoms(data.knownSymptoms || []);
    }
  }

  async function loadDirectory() {
    const params = new URLSearchParams();
    if (selectedCity !== 'All') params.set('city', selectedCity);
    if (selectedSpeciality !== 'All') params.set('speciality', selectedSpeciality);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());

    const hParams = new URLSearchParams();
    if (selectedCity !== 'All') hParams.set('city', selectedCity);
    if (searchQuery.trim()) hParams.set('q', searchQuery.trim());

    const [dRes, hRes] = await Promise.all([
      fetch(`/api/doctors?${params.toString()}`),
      fetch(`/api/hospitals?${hParams.toString()}`),
    ]);
    const dData = await dRes.json();
    const hData = await hRes.json();
    if (dRes.ok) setDoctors(dData.doctors || []);
    if (hRes.ok) setHospitals(hData.hospitals || []);
  }

  useEffect(() => {
    loadMeta();
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [selectedCity, selectedSpeciality, searchQuery]);

  function handleAuthSuccess(token: string, user: AuthenticatedUser) {
    setAuthToken(token);
    setCurrentUser(user);
    setAuthModalMode(null);
    if (user.role === 'patient') setActivePortal('patient');
    if (user.role === 'doctor') setActivePortal('doctor');
  }

  function handleBookDoctor(doctorId: number, hospitalId?: number) {
    setPreselectedDoctorId(doctorId);
    setPreselectedHospitalId(hospitalId || null);
    setHospitalModalId(null);
    if (authToken && currentUser?.role === 'patient') {
      setActivePortal('patient');
    } else {
      setAuthModalMode('patient-login');
    }
  }

  function handleLogout() {
    setAuthToken(null);
    setCurrentUser(null);
    setActivePortal('general');
  }

  function scrollToSection(id: string) {
    if (activePortal !== 'general') {
      setActivePortal('general');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      {/* Top Bar Contract: [Brand Wordmark] — [4 concise links] — [1 primary CTA] */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActivePortal('general')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
          >
            Get Well Soon
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => scrollToSection('doctors')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Doctors
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('hospitals')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Hospitals
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('symptom-check')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Symptom Check
            </button>
            <button
              type="button"
              onClick={() => setActivePortal('admin')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Admin
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {currentUser && authToken ? (
              <button
                type="button"
                onClick={() =>
                  setActivePortal(currentUser.role === 'doctor' ? 'doctor' : 'patient')
                }
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                My Portal
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalMode('patient-login')}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Sign In / Book
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1">
        {activePortal === 'general' && (
          <GeneralPortal
            cities={cities}
            specialities={specialities}
            knownSymptoms={knownSymptoms}
            doctors={doctors}
            hospitals={hospitals}
            selectedCity={selectedCity}
            selectedSpeciality={selectedSpeciality}
            searchQuery={searchQuery}
            onCityChange={setSelectedCity}
            onSpecialityChange={setSelectedSpeciality}
            onSearchChange={setSearchQuery}
            onOpenAuth={(mode) => setAuthModalMode(mode)}
            onOpenHospital={(id) => setHospitalModalId(id)}
            onBookDoctor={handleBookDoctor}
            onOpenAdmin={() => setActivePortal('admin')}
          />
        )}

        {activePortal === 'patient' && currentUser && authToken && (
          <PatientDashboard
            user={currentUser}
            token={authToken}
            cities={cities}
            knownSymptoms={knownSymptoms}
            hospitals={hospitals}
            doctors={doctors}
            preselectedDoctorId={preselectedDoctorId}
            preselectedHospitalId={preselectedHospitalId}
            onLogout={handleLogout}
            onBackHome={() => setActivePortal('general')}
          />
        )}

        {activePortal === 'doctor' && currentUser && authToken && (
          <DoctorDashboard
            user={currentUser}
            token={authToken}
            onLogout={handleLogout}
            onBackHome={() => setActivePortal('general')}
          />
        )}

        {activePortal === 'admin' && (
          <AdminPortal
            onBack={() => setActivePortal('general')}
            onApprovedChange={loadDirectory}
          />
        )}
      </div>

      {authModalMode && (
        <AuthPortalModal
          initialMode={authModalMode}
          cities={cities}
          specialities={specialities}
          onClose={() => setAuthModalMode(null)}
          onSuccess={handleAuthSuccess}
        />
      )}

      {hospitalModalId !== null && (
        <HospitalDetailModal
          hospitalId={hospitalModalId}
          onClose={() => setHospitalModalId(null)}
          onBookWithDoctor={handleBookDoctor}
        />
      )}
    </div>
  );
}
