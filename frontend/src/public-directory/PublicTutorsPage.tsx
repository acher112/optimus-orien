import React, { useState, useEffect, useCallback } from 'react';
import {
  Search, GraduationCap, CheckCircle2, Phone, MessageSquare, Globe,
  BookOpen, Users, Award, Home, ArrowRight, X, Send, Sparkles
} from 'lucide-react';
import { csrfFetch } from '../api';

interface PublicTutorsPageProps {
  onNavigate: (path: string) => void;
  authenticated: boolean;
}

export default function PublicTutorsPage({ onNavigate, authenticated }: PublicTutorsPageProps) {
  const [tutors, setTutors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [mode, setMode] = useState('all');

  const [inquiryTutor, setInquiryTutor] = useState<any>(null);
  const [inqName, setInqName] = useState('');
  const [inqContact, setInqContact] = useState('');
  const [inqSubject, setInqSubject] = useState('');
  const [inqMode, setInqMode] = useState('online');
  const [inqMessage, setInqMessage] = useState('');
  const [submittingInq, setSubmittingInq] = useState(false);
  const [inqSuccess, setInqSuccess] = useState('');

  const fetchTutors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.append('q', query.trim());
      if (subject.trim()) params.append('subject', subject.trim());
      if (grade.trim()) params.append('grade', grade.trim());
      if (mode !== 'all') params.append('mode', mode);
      const res = await fetch(`/api/v1/independent/tutors/?${params.toString()}`);
      if (!res.ok) throw new Error('Unable to load tutor directory.');
      const data = await res.json();
      setTutors(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load tutor directory.');
    } finally {
      setLoading(false);
    }
  }, [query, subject, grade, mode]);

  useEffect(() => {
    const t = setTimeout(fetchTutors, 250);
    return () => clearTimeout(t);
  }, [fetchTutors]);

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryTutor || !inqName.trim() || !inqContact.trim()) return;
    setSubmittingInq(true);
    try {
      const res = await csrfFetch(`/api/v1/independent/tutors/${inquiryTutor.teacher_user_id}/inquire/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: inqName,
          contact: inqContact,
          subject: inqSubject,
          preferred_mode: inqMode,
          message: inqMessage,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.detail || 'Failed to send inquiry.');
      }
      const data = await res.json().catch(() => ({}));
      setInqSuccess(
        data?.in_inbox
          ? `Trial inquiry sent to ${inquiryTutor.name}! It has been added to your Inbox Inquiries.`
          : `Trial inquiry sent to ${inquiryTutor.name}! They will contact you shortly.`
      );
      setInqName('');
      setInqContact('');
      setInqSubject('');
      setInqMessage('');
    } catch (err: any) {
      setError(err?.message || 'Could not submit inquiry.');
    } finally {
      setSubmittingInq(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', color: '#0f172a', fontFamily: "'DM Sans', sans-serif" }}>
      {/* Top Header */}
      <header style={{ background: '#ffffff', borderBottom: '1px solid #e2e8f0', padding: '14px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 900, fontSize: 18, color: '#0f172a', padding: 0 }}
          >
            <GraduationCap size={22} color="#06b6d4" />
            <span>OPTIMUS <span style={{ color: '#06b6d4' }}>ORIEN</span></span>
          </button>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#0891b2', background: '#ecfeff', border: '1px solid #a5f3fc', padding: '3px 10px', borderRadius: 999 }}>
            Independent Tutor Directory
          </span>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            style={{ background: '#ffffff', border: '1px solid #cbd5e1', color: '#334155', borderRadius: 9, padding: '7px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Home size={14} /> Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/schools')}
            style={{ background: '#ffffff', border: '1px solid #cbd5e1', color: '#334155', borderRadius: 9, padding: '7px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
          >
            Schools Directory
          </button>
          {!authenticated && (
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              style={{ background: '#06b6d4', color: '#ffffff', border: 'none', borderRadius: 9, padding: '8px 16px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              Sign In / Register <ArrowRight size={14} />
            </button>
          )}
        </div>
      </header>

      {/* Hero + Filters */}
      <div style={{ maxWidth: 1140, margin: '0 auto', padding: '28px 20px 60px' }}>
        <div style={{ background: 'linear-gradient(135deg, #0e7490 0%, #06b6d4 55%, #3b82f6 100%)', borderRadius: 20, padding: '28px 26px', color: '#ffffff', marginBottom: 24 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,0.18)', padding: '4px 12px', borderRadius: 999, fontSize: 11.5, fontWeight: 800, textTransform: 'uppercase', marginBottom: 10 }}>
            <Sparkles size={13} /> Verified Private Educators &amp; Tutors
          </div>
          <h1 style={{ margin: '0 0 8px', fontSize: 28, fontWeight: 900 }}>Find Your Ideal Tutor &amp; Book a Trial Session</h1>
          <p style={{ margin: '0 0 18px', fontSize: 14, opacity: 0.92, maxWidth: 640 }}>
            Browse every registered independent educator, filter by subject, grade, or teaching mode, and send a direct trial booking inquiry.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, background: 'rgba(255,255,255,0.96)', padding: 12, borderRadius: 14, color: '#0f172a' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={15} color="#64748b" style={{ position: 'absolute', left: 10 }} />
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search tutor name or topic…"
                style={{ width: '100%', padding: '8px 10px 8px 32px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
            </div>
            <input
              type="text"
              value={subject}
              onChange={e => setSubject(e.target.value)}
              placeholder="Subject (e.g. Physics, Math)"
              style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
            />
            <input
              type="text"
              value={grade}
              onChange={e => setGrade(e.target.value)}
              placeholder="Grade (e.g. Grade 10, IGCSE)"
              style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
            />
            <select
              value={mode}
              onChange={e => setMode(e.target.value)}
              style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, background: '#ffffff' }}
            >
              <option value="all">All Teaching Modes</option>
              <option value="both">Online &amp; In-Person</option>
              <option value="online">Online Only</option>
              <option value="in_person">In-Person Only</option>
            </select>
          </div>
        </div>

        {error && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', borderRadius: 10, padding: '10px 14px', marginBottom: 16, fontSize: 13 }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ padding: 48, textAlign: 'center', color: '#64748b', fontSize: 14 }}>Loading Tutor Directory…</div>
        ) : tutors.length === 0 ? (
          <div style={{ background: '#ffffff', border: '1.5px dashed #cbd5e1', borderRadius: 16, padding: '48px 24px', textAlign: 'center' }}>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#ecfeff', color: '#0891b2', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}>
              <GraduationCap size={28} />
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 800 }}>No Public Tutors Listed Yet</h3>
            <p style={{ margin: '0 auto', maxWidth: 460, fontSize: 13.5, color: '#64748b', lineHeight: 1.6 }}>
              Registered independent teachers will appear here automatically.
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 18 }}>
            {tutors.map((t: any) => {
              const waClean = String(t.whatsapp_number || '').replace(/[^0-9]/g, '');
              return (
                <div key={t.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14, boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{t.name}</h3>
                          {t.is_verified && <span title="Verified Tutor" style={{ display: 'inline-flex' }}><CheckCircle2 size={16} color="#06b6d4" /></span>}
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#0891b2', marginTop: 2 }}>
                          {t.headline || 'Independent Educator'}
                        </div>
                        {t.qualification && (
                          <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>{t.qualification}</div>
                        )}
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 800, background: '#f1f5f9', color: '#334155', padding: '3px 9px', borderRadius: 999, whiteSpace: 'nowrap' }}>
                        {t.mode === 'online' ? 'Online' : t.mode === 'in_person' ? 'In-Person' : 'Online & In-Person'}
                      </span>
                    </div>

                    {t.bio && (
                      <p style={{ margin: '8px 0 12px', fontSize: 12.5, color: '#475569', lineHeight: 1.55 }}>
                        {t.bio}
                      </p>
                    )}

                    {(t.subjects?.length > 0 || t.grades?.length > 0) && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                        {(t.subjects || []).map((s: string, i: number) => (
                          <span key={`s-${i}`} style={{ fontSize: 11, fontWeight: 700, background: '#ecfeff', color: '#0e7490', padding: '2px 8px', borderRadius: 6 }}>
                            {s}
                          </span>
                        ))}
                        {(t.grades || []).map((g: string, i: number) => (
                          <span key={`g-${i}`} style={{ fontSize: 11, fontWeight: 700, background: '#eef2ff', color: '#4338ca', padding: '2px 8px', borderRadius: 6 }}>
                            {g}
                          </span>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: 14, fontSize: 12, color: '#64748b', paddingTop: 8, borderTop: '1px solid #f1f5f9', flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <BookOpen size={13} /> {t.classroom_count || 0} Classes
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Users size={13} /> {t.student_count || 0} Students
                      </span>
                      {t.monthly_rate && (
                        <span style={{ fontWeight: 800, color: '#0f172a', marginLeft: 'auto' }}>
                          {t.currency || 'USD'} {t.monthly_rate}/mo
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => { setInquiryTutor(t); setInqSuccess(''); setInqSubject((t.subjects || [])[0] || ''); }}
                      style={{ flex: 1, background: '#06b6d4', color: '#ffffff', border: 'none', borderRadius: 9, padding: '9px 14px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                    >
                      <MessageSquare size={14} /> Book Trial Inquiry
                    </button>
                    {waClean && (
                      <a
                        href={`https://wa.me/${waClean}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ background: '#25D366', color: '#ffffff', borderRadius: 9, padding: '9px 12px', fontSize: 12.5, fontWeight: 800, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                      >
                        <Phone size={14} /> WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Trial Booking Inquiry Modal */}
      {inquiryTutor && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#ffffff', borderRadius: 16, width: '100%', maxWidth: 460, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Trial Session Inquiry — {inquiryTutor.name}</h3>
              <button type="button" onClick={() => setInquiryTutor(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
            </div>

            {inqSuccess ? (
              <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 10, padding: 16, color: '#065f46', fontSize: 13 }}>
                <b>Success!</b> {inqSuccess}
                <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  {authenticated && (
                    <button
                      type="button"
                      onClick={() => { setInquiryTutor(null); onNavigate('/app/inbox'); }}
                      style={{ background: '#06b6d4', color: '#ffffff', border: 'none', borderRadius: 8, padding: '7px 14px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Open Inbox
                    </button>
                  )}
                  <button type="button" onClick={() => setInquiryTutor(null)} style={{ background: '#059669', color: '#ffffff', border: 'none', borderRadius: 8, padding: '7px 16px', fontWeight: 700, cursor: 'pointer' }}>Done</button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitInquiry} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Your Name (Parent / Student) *</label>
                  <input required type="text" value={inqName} onChange={e => setInqName(e.target.value)} placeholder="e.g. Sarah Ahmed" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Phone / WhatsApp / Email *</label>
                  <input required type="text" value={inqContact} onChange={e => setInqContact(e.target.value)} placeholder="e.g. +92 300 1234567" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Subject</label>
                    <input type="text" value={inqSubject} onChange={e => setInqSubject(e.target.value)} placeholder="e.g. Physics" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }} />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Preferred Mode</label>
                    <select value={inqMode} onChange={e => setInqMode(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }}>
                      <option value="online">Online Video</option>
                      <option value="in_person">In-Person</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Message / Preferred Timing</label>
                  <textarea rows={3} value={inqMessage} onChange={e => setInqMessage(e.target.value)} placeholder="Share student grade, learning goals, or preferred days…" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                  <button type="button" onClick={() => setInquiryTutor(null)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 14px', fontSize: 13, fontWeight: 600 }}>Cancel</button>
                  <button type="submit" disabled={submittingInq} style={{ background: '#06b6d4', color: '#ffffff', border: 'none', borderRadius: 8, padding: '8px 18px', fontSize: 13, fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Send size={14} /> {submittingInq ? 'Sending…' : 'Send Trial Inquiry'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
