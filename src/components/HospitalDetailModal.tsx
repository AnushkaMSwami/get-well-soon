import React, { useEffect, useState } from 'react';
import { Phone, MapPin, Building2, X, Star, CalendarCheck } from 'lucide-react';
import type { HospitalDetail } from '../types.ts';

interface HospitalDetailModalProps {
  hospitalId: number;
  onClose: () => void;
  onBookWithDoctor: (doctorId: number, hospitalId: number) => void;
}

export const HospitalDetailModal: React.FC<HospitalDetailModalProps> = ({
  hospitalId,
  onClose,
  onBookWithDoctor,
}) => {
  const [hospital, setHospital] = useState<HospitalDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [callerName, setCallerName] = useState('');
  const [callerPhone, setCallerPhone] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [submitNote, setSubmitNote] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/hospitals/${hospitalId}`)
      .then((r) => r.json())
      .then((data) => {
        setHospital(data.hospital || null);
      })
      .finally(() => setLoading(false));
  }, [hospitalId]);

  async function handleInquiry(e: React.FormEvent) {
    e.preventDefault();
    setSubmitNote(null);
    setSubmitError(null);
    const res = await fetch(`/api/hospitals/${hospitalId}/inquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callerName, callerPhone, message: inquiryMessage }),
    });
    const data = await res.json();
    if (!res.ok) {
      setSubmitError(data.error || 'Could not submit inquiry');
      return;
    }
    setSubmitNote(data.message);
    setCallerName('');
    setCallerPhone('');
    setInquiryMessage('');
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white/95 backdrop-blur-xs px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 z-10">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">Hospital Profile & Reception Desk</p>
            <h3 className="text-xl font-bold text-slate-900 truncate">
              {loading ? 'Loading hospital...' : hospital?.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hospital detail"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading || !hospital ? (
          <div className="p-8 text-sm text-slate-500">Loading facility details...</div>
        ) : (
          <div className="p-6 space-y-8">
            {/* Photos */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {hospital.images.map((img) => (
                <div key={img.id} className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                  <img
                    src={img.image_url}
                    alt={img.caption}
                    referrerPolicy="no-referrer"
                    className="w-full h-56 object-cover"
                  />
                  <div className="px-3 py-2 text-xs text-slate-600 bg-white border-t border-slate-100">
                    {img.caption}
                  </div>
                </div>
              ))}
            </div>

            {/* Key Info & Click-to-call Reception */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-6 border-b border-slate-200">
              <div className="lg:col-span-2 space-y-3">
                <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
                  <span className="inline-flex items-center gap-1.5 text-slate-900 font-medium">
                    <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                    <span className="font-mono-tabular">{Number(hospital.rating ?? 0).toFixed(1)}</span> Rating
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {hospital.city}, {hospital.state}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">PIN {hospital.pincode}</span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{hospital.about}</p>
                <div className="flex items-start gap-2 text-sm text-slate-600 pt-1">
                  <MapPin className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                  <span>{hospital.address}</span>
                </div>
                <div className="pt-2">
                  <p className="text-xs font-medium text-slate-500 mb-1.5">Clinical Departments</p>
                  <p className="text-sm text-slate-800">{hospital.departments.join(' · ')}</p>
                </div>
              </div>

              <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">Hospital Reception Telephone</p>
                  <p className="text-lg font-bold text-slate-900 font-mono-tabular mt-1">
                    {hospital.reception_phone}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Direct desk line for bed availability, diagnostics, and checkup packages.
                  </p>
                </div>
                <a
                  href={`tel:${hospital.reception_phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Phone className="w-4 h-4" />
                  Call Reception Desk
                </a>
              </div>
            </div>

            {/* Doctors at this Hospital */}
            <div className="space-y-4">
              <h4 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#0F766E]" />
                Available Verified Doctors ({hospital.doctors.length})
              </h4>
              {hospital.doctors.length === 0 ? (
                <p className="text-sm text-slate-500">No doctors currently assigned to this campus.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {hospital.doctors.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-4 p-4 border border-slate-200 rounded-lg bg-white"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={doc.profile_photo_url}
                          alt={doc.full_name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-lg object-cover shrink-0 bg-slate-100"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{doc.full_name}</p>
                          <p className="text-xs text-slate-600 truncate">
                            {doc.speciality} · {doc.experience_years} yrs exp
                          </p>
                          <p className="text-xs text-slate-500 font-mono-tabular">
                            Fee ₹{doc.consultation_fee} · ★ {Number(doc.rating ?? 0).toFixed(1)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onBookWithDoctor(doc.id, hospital.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F766E] bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <CalendarCheck className="w-3.5 h-3.5" />
                        Book
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Reception Inquiry Form */}
            <form onSubmit={handleInquiry} className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-5 space-y-4">
              <h4 className="text-sm font-semibold text-slate-900">Send a Callback Inquiry to Reception</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={callerName}
                  onChange={(e) => setCallerName(e.target.value)}
                  placeholder="Your full name"
                  className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
                <input
                  type="tel"
                  required
                  value={callerPhone}
                  onChange={(e) => setCallerPhone(e.target.value)}
                  placeholder="Mobile number (e.g. 9811000001)"
                  className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
              <textarea
                rows={2}
                required
                value={inquiryMessage}
                onChange={(e) => setInquiryMessage(e.target.value)}
                placeholder="Ask about checkup packages, diagnostic lab timings, or department availability..."
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
              />
              {submitError && <p className="text-xs text-red-600">{submitError}</p>}
              {submitNote && <p className="text-xs text-emerald-700 font-medium">{submitNote}</p>}
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors"
              >
                Submit Inquiry
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
