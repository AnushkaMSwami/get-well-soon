import React, { useEffect, useState } from 'react';
import { ShieldCheck, Check, XCircle, FileText, ArrowLeft } from 'lucide-react';

interface AdminDoctorRow {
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
  approval_status: 'Pending' | 'Approved' | 'Rejected';
  document_type: string | null;
  proof_url: string | null;
  proof_name: string | null;
}

interface AdminPortalProps {
  onBack: () => void;
  onApprovedChange: () => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({ onBack, onApprovedChange }) => {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [statusMode, setStatusMode] = useState<'loading' | 'unclaimed' | 'claimed' | 'env'>('loading');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [doctors, setDoctors] = useState<AdminDoctorRow[]>([]);
  const [actionNote, setActionNote] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((data) => {
        setStatusMode(data.mode || 'unclaimed');
      });
  }, []);

  async function loadDoctors(token: string) {
    const res = await fetch('/api/admin/doctors', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) {
      setDoctors(data.doctors || []);
    }
  }

  async function handleClaimOrLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const endpoint = statusMode === 'unclaimed' ? '/api/admin/claim' : '/api/admin/login';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error || 'Authentication failed');
      return;
    }
    setAdminToken(data.token);
    setPasscode('');
    loadDoctors(data.token);
  }

  async function handleDecision(doctorId: number, decision: 'Approved' | 'Rejected') {
    if (!adminToken) return;
    setActionNote(null);
    const res = await fetch(`/api/admin/doctors/${doctorId}/decision`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        decision,
        reason: decision === 'Rejected' ? 'Credential proof could not be verified' : undefined,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setActionNote(data.message);
      await loadDoctors(adminToken);
      onApprovedChange();
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to General Portal
          </button>
          <h1 className="text-2xl font-bold text-slate-900">Medical Credential Verification Desk</h1>
          <p className="text-sm text-slate-600 mt-1">
            Review uploaded medical council IDs, college certificates, and approve doctors before they appear in Top Doctors.
          </p>
        </div>
        {adminToken && (
          <button
            type="button"
            onClick={() => setAdminToken(null)}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Lock Admin Session
          </button>
        )}
      </div>

      {!adminToken ? (
        <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#0F766E]" />
            <h2 className="text-base font-semibold text-slate-900">
              {statusMode === 'unclaimed'
                ? 'First-Run Admin Setup'
                : 'Administrator Sign In'}
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {statusMode === 'unclaimed'
              ? 'No administrator passcode is configured yet. Set a secure passcode now to claim the verification console.'
              : 'Enter the administrator passcode to review pending doctor registrations and uploaded certificates.'}
          </p>
          <form onSubmit={handleClaimOrLogin} className="space-y-4">
            <input
              type="password"
              required
              minLength={6}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={statusMode === 'unclaimed' ? 'Choose passcode (min 6 chars)' : 'Enter admin passcode'}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
            {authError && <p className="text-xs text-red-600">{authError}</p>}
            <button
              type="submit"
              disabled={statusMode === 'loading'}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors"
            >
              {statusMode === 'unclaimed' ? 'Claim Admin Access' : 'Unlock Verification Queue'}
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-5">
          {actionNote && (
            <div className="px-4 py-3 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
              {actionNote}
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Doctor</th>
                    <th className="py-3 px-4">Qualification & Experience</th>
                    <th className="py-3 px-4">Hospital & City</th>
                    <th className="py-3 px-4">Credential Proof</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {doctors.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={d.profile_photo_url}
                            alt={d.full_name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover bg-slate-100 shrink-0"
                          />
                          <div>
                            <div className="font-semibold text-slate-900">{d.full_name}</div>
                            <div className="text-xs text-slate-500 font-mono-tabular">
                              {d.mobile} · Age {d.age}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-900 font-medium">{d.speciality}</div>
                        <div className="text-xs text-slate-500">
                          {d.degree} · {d.experience_years} yrs
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-900">{d.working_hospital_name}</div>
                        <div className="text-xs text-slate-500">{d.city}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        {d.proof_url ? (
                          <a
                            href={d.proof_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] hover:underline"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            {d.proof_name || 'View Proof'}
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">No file</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`text-xs font-semibold ${
                            d.approval_status === 'Approved'
                              ? 'text-emerald-700'
                              : d.approval_status === 'Pending'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }`}
                        >
                          {d.approval_status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {d.approval_status !== 'Approved' && (
                            <button
                              type="button"
                              onClick={() => handleDecision(d.id, 'Approved')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-md"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Approve
                            </button>
                          )}
                          {d.approval_status !== 'Rejected' && (
                            <button
                              type="button"
                              onClick={() => handleDecision(d.id, 'Rejected')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
