import React, { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { AudienceThemeConfig, getThemeBackground } from '../types/theme';

export type ModalMode = 'trial' | 'contact' | 'school' | 'signin' | null;

interface ActionModalProps {
  mode: ModalMode;
  theme: AudienceThemeConfig;
  customTitle?: string;
  initialPlan?: 'basic' | 'premium';
  onClose: () => void;
}

export const ActionModal: React.FC<ActionModalProps> = ({
  mode,
  theme,
  customTitle,
  initialPlan = 'premium',
  onClose,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subjectNote, setSubjectNote] = useState('');
  const [plan, setPlan] = useState<'basic' | 'premium'>(initialPlan);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setPlan(initialPlan);
    setSubmitted(false);
    setError('');
  }, [mode, initialPlan]);

  if (!mode) return null;

  const heading =
    customTitle ||
    (mode === 'trial'
      ? 'Start Your Free 30-Day Trial'
      : mode === 'school'
        ? 'Optimus Orien for Schools'
        : mode === 'signin'
          ? 'Sign in to Optimus Orien'
          : 'Contact Optimus Orien');

  const subtitle =
    mode === 'trial'
      ? 'No credit card required. Set up your private classes and students in under 5 minutes.'
      : mode === 'school'
        ? 'Looking for multi-teacher, principal, and owner portals? Tell us about your school.'
        : mode === 'signin'
          ? 'Enter your email to receive a quick workspace sign-in link.'
          : 'Have a question about pricing, student portals, or live attendance? Write to us.';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (mode !== 'signin' && !name.trim()) {
      setError('Please enter your name.');
      return;
    }
    setError('');
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B4B]/25 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-white border-2 border-slate-200 shadow-[0_24px_60px_rgba(30,27,75,0.16)] p-6 sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#F8FAFC] border border-slate-200 hover:bg-slate-100 text-[#475569] hover:text-[#1E1B4B] flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {submitted ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] text-[#10B981] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 id="modal-title" className="font-display text-2xl font-bold text-[#1E1B4B]">
              {mode === 'trial'
                ? 'Your 30-Day Trial Is Ready!'
                : mode === 'signin'
                  ? 'Sign-In Link Sent'
                  : 'Message Received'}
            </h3>
            <p className="text-sm text-[#475569] leading-relaxed">
              {mode === 'trial'
                ? `We sent workspace onboarding details for the ${
                    plan === 'premium'
                      ? 'Premium (Unlimited Students · Rs 599/mo)'
                      : 'Basic (50 Students · Rs 399/mo)'
                  } plan to ${email}.`
                : mode === 'signin'
                  ? `Check ${email} for your workspace sign-in link.`
                  : `Thank you${name ? `, ${name}` : ''}. Our team will reply to ${email} shortly, or reach us directly at optimusorien@gmail.com.`}
            </p>
            <button
              type="button"
              onClick={onClose}
              style={{ background: getThemeBackground(theme) }}
              className="mt-2 inline-flex items-center justify-center rounded-full hover:opacity-95 text-white text-sm font-semibold px-6 py-2.5 transition-opacity cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="pr-8">
              <h3 id="modal-title" className="font-display text-2xl font-bold text-[#1E1B4B]">
                {heading}
              </h3>
              <p className="text-sm text-[#475569] mt-1.5 leading-relaxed">{subtitle}</p>
            </div>

            {mode === 'trial' && (
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPlan('basic')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    plan === 'basic'
                      ? 'bg-white text-[#1E1B4B] shadow-xs border border-slate-200'
                      : 'text-[#475569] hover:text-[#1E1B4B]'
                  }`}
                >
                  Basic (50 Students)
                </button>
                <button
                  type="button"
                  onClick={() => setPlan('premium')}
                  style={plan === 'premium' ? { color: theme.primary } : undefined}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    plan === 'premium'
                      ? 'bg-white shadow-xs border border-slate-200'
                      : 'text-[#475569] hover:text-[#1E1B4B]'
                  }`}
                >
                  Premium (Unlimited)
                </button>
              </div>
            )}

            {mode !== 'signin' && (
              <div>
                <label htmlFor="modal-name" className="block text-xs font-semibold text-[#1E1B4B] mb-1">
                  Your Name
                </label>
                <input
                  id="modal-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ayesha Siddiqui"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#1E1B4B] placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
                />
              </div>
            )}

            <div>
              <label htmlFor="modal-email" className="block text-xs font-semibold text-[#1E1B4B] mb-1">
                Email Address
              </label>
              <input
                id="modal-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teacher@example.com"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#1E1B4B] placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
              />
            </div>

            {mode === 'trial' && (
              <div>
                <label
                  htmlFor="modal-subjects"
                  className="block text-xs font-semibold text-[#1E1B4B] mb-1"
                >
                  Subjects You Teach (Optional)
                </label>
                <input
                  id="modal-subjects"
                  type="text"
                  value={subjectNote}
                  onChange={(e) => setSubjectNote(e.target.value)}
                  placeholder="e.g. Class 7 Physics, Maths, Biology"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#1E1B4B] placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
                />
              </div>
            )}

            {(mode === 'contact' || mode === 'school') && (
              <div>
                <label
                  htmlFor="modal-message"
                  className="block text-xs font-semibold text-[#1E1B4B] mb-1"
                >
                  {mode === 'school' ? 'School Name & Student Count' : 'How can we help?'}
                </label>
                <textarea
                  id="modal-message"
                  rows={3}
                  value={subjectNote}
                  onChange={(e) => setSubjectNote(e.target.value)}
                  placeholder={
                    mode === 'school'
                      ? 'Share your school name and approximate number of classrooms...'
                      : 'Tell us about your classes or questions...'
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#1E1B4B] placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
                />
              </div>
            )}

            {error && (
              <p className="text-xs font-medium text-[#E11D48] bg-[#FFF1F2] border border-[#FFE4E6] rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              style={{ background: getThemeBackground(theme) }}
              className="w-full rounded-full hover:opacity-95 text-white font-semibold text-sm py-3 px-6 shadow-md transition-opacity cursor-pointer"
            >
              {mode === 'trial'
                ? 'Create Free Trial Workspace'
                : mode === 'signin'
                  ? 'Send Sign-In Link'
                  : 'Send Message'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
