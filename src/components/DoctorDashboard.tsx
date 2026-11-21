import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  Check,
  XCircle,
  MessageSquare,
  FileText,
  Plus,
  LogOut,
  AlertCircle,
  ClipboardPlus,
} from 'lucide-react';
import type {
  Appointment,
  AuthenticatedUser,
  AvailabilitySlot,
  DiagnosisReport,
  Prescription,
} from '../types.ts';
import { ConsultationRoom } from './ConsultationRoom.tsx';

interface DoctorDashboardProps {
  user: AuthenticatedUser;
  token: string;
  onLogout: () => void;
  onBackHome: () => void;
}

type DoctorTab = 'appointments' | 'slots' | 'prescriptions';

export const DoctorDashboard: React.FC<DoctorDashboardProps> = ({
  user,
  token,
  onLogout,
  onBackHome,
}) => {
  const [tab, setTab] = useState<DoctorTab>('appointments');
  const [approvalStatus, setApprovalStatus] = useState<'Pending' | 'Approved' | 'Rejected'>(
    user.approvalStatus || 'Pending'
  );
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patientReports, setPatientReports] = useState<DiagnosisReport[]>([]);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);

  // Slot Creation
  const [newSlotDate, setNewSlotDate] = useState(new Date().toISOString().slice(0, 10));
  const [newSlotTime, setNewSlotTime] = useState('10:00 AM');
  const [slotNotice, setSlotNotice] = useState<string | null>(null);

  // Prescription Form
  const [rxApptId, setRxApptId] = useState<number | null>(null);
  const [rxDiagnosis, setRxDiagnosis] = useState('');
  const [rxMedications, setRxMedications] = useState('');
  const [rxAdvice, setRxAdvice] = useState('');
  const [rxNotice, setRxNotice] = useState<string | null>(null);

  // Active Chat / WebRTC Call
  const [activeRoomAppt, setActiveRoomAppt] = useState<Appointment | null>(null);

  async function loadDashboard() {
    const res = await fetch('/api/doctor/dashboard', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) {
      setApprovalStatus(data.doctor?.approval_status || 'Pending');
      setAppointments(data.appointments || []);
      setPatientReports(data.patientReports || []);
      setSlots(data.slots || []);
      setPrescriptions(data.prescriptions || []);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, [token]);

  async function updateAppointmentStatus(apptId: number, status: 'Confirmed' | 'Rejected' | 'Completed') {
    const res = await fetch(`/api/doctor/appointments/${apptId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadDashboard();
    }
  }

  async function handlePublishSlot(e: React.FormEvent) {
    e.preventDefault();
    setSlotNotice(null);
    const res = await fetch('/api/doctor/slots', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ slotDate: newSlotDate, slotTime: newSlotTime }),
    });
    const data = await res.json();
    if (res.ok) {
      setSlotNotice(data.message);
      await loadDashboard();
    } else {
      setSlotNotice(data.error);
    }
  }

  async function handleSavePrescription(e: React.FormEvent) {
    e.preventDefault();
    if (!rxApptId) return;
    setRxNotice(null);
    const res = await fetch('/api/doctor/prescriptions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        appointmentId: rxApptId,
        diagnosis: rxDiagnosis,
        medications: rxMedications,
        advice: rxAdvice,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setRxNotice(data.message);
      setRxApptId(null);
      setRxDiagnosis('');
      setRxMedications('');
      setRxAdvice('');
      await loadDashboard();
    }
  }

  return (
    <div className="min-h-[calc(100vh-65px)] flex flex-col md:flex-row bg-[#F8FAFC]">
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-slate-200 p-5 flex flex-col justify-between shrink-0">
        <div className="space-y-6">
          <div>
            <p className="text-xs text-slate-500">Doctor Workspace</p>
            <h2 className="text-base font-bold text-slate-900 mt-0.5 truncate">{user.fullName}</h2>
            <p className="text-xs text-slate-600 mt-0.5">{user.speciality}</p>
            <p className="text-xs text-slate-500 mt-1">
              Status:{' '}
              <span
                className={`font-semibold ${
                  approvalStatus === 'Approved'
                    ? 'text-emerald-700'
                    : approvalStatus === 'Pending'
                      ? 'text-amber-700'
                      : 'text-red-700'
                }`}
              >
                {approvalStatus}
              </span>
            </p>
          </div>

          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => setTab('appointments')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                tab === 'appointments' ? 'bg-teal-50 text-[#0F766E]' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <CalendarClock className="w-4 h-4 shrink-0" />
              Appointments ({appointments.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('slots')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                tab === 'slots' ? 'bg-teal-50 text-[#0F766E]' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              Availability Slots
            </button>
            <button
              type="button"
              onClick={() => setTab('prescriptions')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                tab === 'prescriptions' ? 'bg-teal-50 text-[#0F766E]' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <ClipboardPlus className="w-4 h-4 shrink-0" />
              Prescriptions ({prescriptions.length})
            </button>
          </nav>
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

      <main className="flex-1 p-6 lg:p-8 max-w-6xl space-y-6">
        {approvalStatus !== 'Approved' && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <p className="font-semibold">
                Profile Verification {approvalStatus}
              </p>
              <p className="text-xs mt-1 leading-relaxed">
                Your degree certificate and medical council proof are awaiting administrator verification. Until approved, your profile will not appear in Top Doctors and you cannot accept patient bookings.
              </p>
            </div>
          </div>
        )}

        {rxNotice && (
          <div className="px-4 py-3 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
            {rxNotice}
          </div>
        )}

        {tab === 'appointments' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Patient Appointments & Consultations</h1>
              <p className="text-sm text-slate-600 mt-1">
                Accept or reject pending slots, inspect patient diagnosis reports, chat/call confirmed patients, and write prescription notes.
              </p>
            </div>

            {appointments.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                No appointments scheduled yet.
              </div>
            ) : (
              <div className="space-y-4">
                {appointments.map((a) => {
                  const reportsForPatient = patientReports.filter((r) => r.patient_id === a.patient_id);
                  return (
                    <div key={a.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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
                            {a.patient_name} (Age {a.patient_age} · {a.patient_city})
                          </h3>
                          <p className="text-xs text-slate-600 font-mono-tabular">
                            Mobile: {a.patient_mobile} · {a.hospital_name}
                          </p>
                          {a.notes && <p className="text-xs text-slate-600 pt-1">Reason: {a.notes}</p>}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {a.status === 'Pending' && approvalStatus === 'Approved' && (
                            <>
                              <button
                                type="button"
                                onClick={() => updateAppointmentStatus(a.id, 'Confirmed')}
                                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => updateAppointmentStatus(a.id, 'Rejected')}
                                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Reject
                              </button>
                            </>
                          )}
                          {a.status === 'Confirmed' && (
                            <>
                              <button
                                type="button"
                                onClick={() => setActiveRoomAppt(a)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                Chat & Call
                              </button>
                              <button
                                type="button"
                                onClick={() => setRxApptId(a.id)}
                                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                              >
                                Write Prescription
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {reportsForPatient.length > 0 && (
                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
                          <span className="text-xs font-medium text-slate-500">Patient Reports:</span>
                          {reportsForPatient.map((r) => (
                            <a
                              key={r.id}
                              href={r.file_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              {r.title}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {rxApptId && (
              <form
                onSubmit={handleSavePrescription}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900">
                    Write Prescription Note (Appointment #{rxApptId})
                  </h4>
                  <button
                    type="button"
                    onClick={() => setRxApptId(null)}
                    className="text-xs text-slate-500 hover:text-slate-900"
                  >
                    Close
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={rxDiagnosis}
                  onChange={(e) => setRxDiagnosis(e.target.value)}
                  placeholder="Clinical Diagnosis / Assessment"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <textarea
                  rows={2}
                  required
                  value={rxMedications}
                  onChange={(e) => setRxMedications(e.target.value)}
                  placeholder="Medications & Dosage Schedule"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={rxAdvice}
                  onChange={(e) => setRxAdvice(e.target.value)}
                  placeholder="Follow-up & lifestyle advice"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg"
                >
                  Save Prescription & Complete Visit
                </button>
              </form>
            )}
          </div>
        )}

        {tab === 'slots' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Manage Availability Slots</h1>
              <p className="text-sm text-slate-600 mt-1">
                Publish consultation dates and time slots for patients to book online.
              </p>
            </div>

            <form
              onSubmit={handlePublishSlot}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row items-end gap-4"
            >
              <div className="w-full sm:w-auto">
                <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={newSlotDate}
                  onChange={(e) => setNewSlotDate(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg"
                />
              </div>
              <div className="w-full sm:w-auto">
                <label className="block text-xs font-medium text-slate-700 mb-1">Time Slot</label>
                <select
                  value={newSlotTime}
                  onChange={(e) => setNewSlotTime(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg bg-white"
                >
                  {['09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '04:00 PM', '05:00 PM', '06:30 PM'].map(
                    (t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    )
                  )}
                </select>
              </div>
              <button
                type="submit"
                disabled={approvalStatus !== 'Approved'}
                className="px-5 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-lg whitespace-nowrap"
              >
                Publish Slot
              </button>
            </form>
            {slotNotice && <p className="text-xs font-medium text-[#0F766E]">{slotNotice}</p>}

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Time</th>
                    <th className="py-3 px-4">Hospital</th>
                    <th className="py-3 px-4">Availability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {slots.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 px-4 font-mono-tabular">{s.slot_date}</td>
                      <td className="py-3 px-4 font-mono-tabular">{s.slot_time}</td>
                      <td className="py-3 px-4 text-slate-700">{s.hospital_name}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-semibold ${
                            s.is_available ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {s.is_available ? 'Open' : 'Booked'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'prescriptions' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold text-slate-900">Issued Prescriptions</h1>
            {prescriptions.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500">
                No prescriptions issued yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {prescriptions.map((p) => (
                  <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">{p.patient_name}</span>
                      <span className="font-mono-tabular">{p.created_at.slice(0, 10)}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{p.diagnosis}</p>
                    <p className="text-xs text-slate-700">{p.medications}</p>
                    {p.advice && <p className="text-xs text-slate-500">{p.advice}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {activeRoomAppt && (
        <ConsultationRoom
          appointmentId={activeRoomAppt.id}
          counterpartName={activeRoomAppt.patient_name || 'Patient'}
          counterpartMeta={`${activeRoomAppt.visit_type} · ${activeRoomAppt.appointment_date} ${activeRoomAppt.slot_time}`}
          token={token}
          currentRole="doctor"
          onClose={() => setActiveRoomAppt(null)}
        />
      )}
    </div>
  );
};
