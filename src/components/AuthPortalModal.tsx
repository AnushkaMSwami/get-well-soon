import React, { useState } from 'react';
import { X, Upload, KeyRound, CheckCircle2 } from 'lucide-react';
import type { AuthenticatedUser, Speciality } from '../types.ts';

export type AuthModalMode =
  | 'patient-login'
  | 'patient-signup'
  | 'doctor-login'
  | 'doctor-register'
  | 'forgot-password';

interface AuthPortalModalProps {
  initialMode: AuthModalMode;
  cities: string[];
  specialities: Speciality[];
  onClose: () => void;
  onSuccess: (token: string, user: AuthenticatedUser) => void;
}

export const AuthPortalModal: React.FC<AuthPortalModalProps> = ({
  initialMode,
  cities,
  specialities,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Shared Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Patient Signup state
  const [pName, setPName] = useState('');
  const [pAge, setPAge] = useState('');
  const [pMobile, setPMobile] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pAddress, setPAddress] = useState('');
  const [pCity, setPCity] = useState(cities[0] || 'Mumbai');
  const [pPincode, setPPincode] = useState('');
  const [pPassword, setPPassword] = useState('');

  // Doctor Register state
  const [dName, setDName] = useState('');
  const [dAge, setDAge] = useState('');
  const [dMobile, setDMobile] = useState('');
  const [dEmail, setDEmail] = useState('');
  const [dDegree, setDDegree] = useState('');
  const [dSpec, setDSpec] = useState(specialities[0]?.name || 'General Medicine');
  const [dExp, setDExp] = useState('');
  const [dHospital, setDHospital] = useState('');
  const [dCity, setDCity] = useState(cities[0] || 'Mumbai');
  const [dFee, setDFee] = useState('700');
  const [dPassword, setDPassword] = useState('');
  const [dPhotoFile, setDPhotoFile] = useState<File | null>(null);
  const [dProofFile, setDProofFile] = useState<File | null>(null);

  // Forgot Password OTP state
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  function switchMode(next: AuthModalMode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function handleLogin(e: React.FormEvent, expectedRole: 'patient' | 'doctor') {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, expectedRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed');
        return;
      }
      onSuccess(data.token, data.user);
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePatientSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/patient/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: pName,
          age: Number(pAge),
          mobile: pMobile,
          email: pEmail || null,
          address: pAddress,
          city: pCity,
          pincode: pPincode,
          password: pPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed');
        return;
      }
      onSuccess(data.token, data.user);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDoctorRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!dProofFile) {
      setError('Please upload your Degree Certificate, Medical Council ID, or College Proof.');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('fullName', dName);
      fd.append('age', dAge);
      fd.append('mobile', dMobile);
      fd.append('email', dEmail);
      fd.append('degree', dDegree);
      fd.append('speciality', dSpec);
      fd.append('experienceYears', dExp);
      fd.append('workingHospitalName', dHospital);
      fd.append('city', dCity);
      fd.append('consultationFee', dFee);
      fd.append('password', dPassword);
      if (dPhotoFile) fd.append('profilePhoto', dPhotoFile);
      fd.append('proofDocument', dProofFile);

      const res = await fetch('/api/auth/doctor/register', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Doctor registration failed');
        return;
      }
      onSuccess(data.token, data.user);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: otpIdentifier }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not send OTP');
        return;
      }
      setOtpSent(true);
      setDemoOtp(data.demoOtpPreview);
      setNotice(data.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: otpIdentifier, otpCode, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Password reset failed');
        return;
      }
      setNotice(data.message);
      setOtpSent(false);
      setDemoOtp(null);
      setOtpCode('');
      setNewPassword('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-xl">
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">Get Well Soon Account Portal</p>
            <h3 className="text-lg font-bold text-slate-900">
              {mode === 'patient-login' && 'Patient Sign In'}
              {mode === 'patient-signup' && 'Create Patient Profile'}
              {mode === 'doctor-login' && 'Doctor Sign In'}
              {mode === 'doctor-register' && 'Doctor Registration & Verification'}
              {mode === 'forgot-password' && 'Reset Password via OTP'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close portal modal"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg text-xs font-medium">
            <button
              type="button"
              onClick={() => switchMode('patient-login')}
              className={`py-2 px-2 rounded-md transition-colors whitespace-nowrap truncate ${
                mode === 'patient-login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Patient Login
            </button>
            <button
              type="button"
              onClick={() => switchMode('patient-signup')}
              className={`py-2 px-2 rounded-md transition-colors whitespace-nowrap truncate ${
                mode === 'patient-signup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Patient Sign Up
            </button>
            <button
              type="button"
              onClick={() => switchMode('doctor-login')}
              className={`py-2 px-2 rounded-md transition-colors whitespace-nowrap truncate ${
                mode === 'doctor-login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Doctor Login
            </button>
            <button
              type="button"
              onClick={() => switchMode('doctor-register')}
              className={`py-2 px-2 rounded-md transition-colors whitespace-nowrap truncate ${
                mode === 'doctor-register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Doctor Register
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="px-4 py-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}
          {notice && (
            <div className="px-4 py-3 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {(mode === 'patient-login' || mode === 'doctor-login') && (
            <form
              onSubmit={(e) => handleLogin(e, mode === 'patient-login' ? 'patient' : 'doctor')}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Address or Mobile Number
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={
                    mode === 'patient-login'
                      ? 'e.g. aarav.mehta@example.in or 9811000001'
                      : 'e.g. priya.sharma@getwellsoon.in or 9820111002'
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => switchMode('forgot-password')}
                  className="text-xs font-medium text-[#0F766E] hover:underline"
                >
                  Forgot Password? Reset via OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (mode === 'patient-login') {
                      setIdentifier('aarav.mehta@example.in');
                      setPassword('Health@2026');
                    } else {
                      setIdentifier('priya.sharma@getwellsoon.in');
                      setPassword('Health@2026');
                    }
                  }}
                  className="text-xs text-slate-500 hover:text-slate-900 underline"
                >
                  Fill Sample {mode === 'patient-login' ? 'Patient' : 'Doctor'}
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors disabled:opacity-60"
              >
                {submitting
                  ? 'Signing in...'
                  : mode === 'patient-login'
                    ? 'Sign In to Patient Portal'
                    : 'Sign In to Doctor Portal'}
              </button>
            </form>
          )}

          {mode === 'patient-signup' && (
            <form onSubmit={handlePatientSignup} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Age *</label>
                  <input
                    type="number"
                    min={1}
                    max={115}
                    required
                    value={pAge}
                    onChange={(e) => setPAge(e.target.value)}
                    placeholder="Years"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={pMobile}
                    onChange={(e) => setPMobile(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email (Optional)</label>
                  <input
                    type="email"
                    value={pEmail}
                    onChange={(e) => setPEmail(e.target.value)}
                    placeholder="name@example.in"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Address *</label>
                <input
                  type="text"
                  required
                  value={pAddress}
                  onChange={(e) => setPAddress(e.target.value)}
                  placeholder="House/Flat, Street, Locality"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Hometown / City *</label>
                  <select
                    value={pCity}
                    onChange={(e) => setPCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#0F766E]"
                  >
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="Ahmedabad">Ahmedabad</option>
                    <option value="Kolkata">Kolkata</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Pincode *</label>
                  <input
                    type="text"
                    required
                    value={pPincode}
                    onChange={(e) => setPPincode(e.target.value)}
                    placeholder="e.g. 400018"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pPassword}
                  onChange={(e) => setPPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors"
              >
                {submitting ? 'Creating Account...' : 'Create Patient Account'}
              </button>
            </form>
          )}

          {mode === 'doctor-register' && (
            <form onSubmit={handleDoctorRegister} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={dName}
                    onChange={(e) => setDName(e.target.value)}
                    placeholder="Dr. Full Name"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Age *</label>
                  <input
                    type="number"
                    min={23}
                    max={90}
                    required
                    value={dAge}
                    onChange={(e) => setDAge(e.target.value)}
                    placeholder="Years"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Official Mobile *</label>
                  <input
                    type="tel"
                    required
                    value={dMobile}
                    onChange={(e) => setDMobile(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={dEmail}
                    onChange={(e) => setDEmail(e.target.value)}
                    placeholder="doctor@hospital.in"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Degree *</label>
                  <input
                    type="text"
                    required
                    value={dDegree}
                    onChange={(e) => setDDegree(e.target.value)}
                    placeholder="e.g. MBBS, BAMS, MD Neurology"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Speciality *</label>
                  <select
                    value={dSpec}
                    onChange={(e) => setDSpec(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#0F766E]"
                  >
                    {specialities.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Experience (Yrs) *</label>
                  <input
                    type="number"
                    min={0}
                    max={65}
                    required
                    value={dExp}
                    onChange={(e) => setDExp(e.target.value)}
                    placeholder="e.g. 8"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">City *</label>
                  <select
                    value={dCity}
                    onChange={(e) => setDCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#0F766E]"
                  >
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Fee (INR)</label>
                  <input
                    type="number"
                    min={100}
                    value={dFee}
                    onChange={(e) => setDFee(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Current Working Hospital & Location *
                </label>
                <input
                  type="text"
                  required
                  value={dHospital}
                  onChange={(e) => setDHospital(e.target.value)}
                  placeholder="e.g. Sahyadri Multispecialty Health Center, Worli"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5 p-3 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-[#0F766E]">
                  <span className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-[#0F766E]" />
                    Profile Photo (Image)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setDPhotoFile(e.target.files?.[0] || null)}
                    className="text-xs text-slate-500"
                  />
                </label>
                <label className="flex flex-col gap-1.5 p-3 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-[#0F766E]">
                  <span className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-[#0F766E]" />
                    Degree / Medical Council Proof *
                  </span>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    required
                    onChange={(e) => setDProofFile(e.target.files?.[0] || null)}
                    className="text-xs text-slate-500"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={dPassword}
                  onChange={(e) => setDPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>

              <p className="text-xs text-slate-500">
                New doctor registrations remain Pending until an administrator verifies your uploaded credential proof.
              </p>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors"
              >
                {submitting ? 'Submitting Application...' : 'Submit Doctor Registration'}
              </button>
            </form>
          )}

          {mode === 'forgot-password' && (
            <div className="space-y-4">
              {!otpSent ? (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  <p className="text-xs text-slate-600">
                    Enter your registered email address or mobile number to receive a 6-digit password reset OTP.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Registered Email or Mobile
                    </label>
                    <input
                      type="text"
                      required
                      value={otpIdentifier}
                      onChange={(e) => setOtpIdentifier(e.target.value)}
                      placeholder="e.g. aarav.mehta@example.in or 9811000001"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg"
                  >
                    <KeyRound className="w-4 h-4" />
                    Send OTP
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  {demoOtp && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                      Demo OTP Delivery Preview: <span className="font-mono-tabular font-bold">{demoOtp}</span>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">6-Digit OTP</label>
                    <input
                      type="text"
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="Enter 6-digit code"
                      className="w-full px-3.5 py-2.5 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">New Password</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg"
                  >
                    Verify OTP & Reset Password
                  </button>
                </form>
              )}
              <button
                type="button"
                onClick={() => switchMode('patient-login')}
                className="text-xs text-slate-500 hover:text-slate-900 underline"
              >
                Back to Sign In
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
