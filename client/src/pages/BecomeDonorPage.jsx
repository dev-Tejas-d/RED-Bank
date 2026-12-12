import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Crosshair,
  ExternalLink,
  HeartHandshake,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { api, BLOOD_GROUPS } from '../api';

export function BecomeDonorPage() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    bloodGroup: 'O+',
    city: '',
    area: '',
    lat: '',
    lng: '',
    lastDonated: '',
    availabilityStatus: 'available',
  });
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Step state: 'form' | 'otp' | 'verified'
  const [step, setStep] = useState('form');
  const [otpMeta, setOtpMeta] = useState(null);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [verifiedDonor, setVerifiedDonor] = useState(null);
  const otpInputRefs = useRef([]);

  // 1-minute (60s) countdown timer
  useEffect(() => {
    if (step !== 'otp' || !otpMeta?.expiresAt) return;

    const updateTimer = () => {
      const remaining = Math.max(0, Math.ceil((new Date(otpMeta.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(remaining);
    };

    updateTimer();
    const timer = setInterval(updateTimer, 250);
    return () => clearInterval(timer);
  }, [step, otpMeta]);

  function handleDetectLocation() {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported in your browser.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);

        setForm((prev) => ({ ...prev, lat, lng }));

        try {
          const geo = await api.reverseGeocode(lat, lng);
          setForm((prev) => ({
            ...prev,
            lat,
            lng,
            city: geo?.city || prev.city,
            area: geo?.area || prev.area,
          }));
        } catch {
          // Keep GPS coordinates even if reverse-geocode lookup fails
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setError('Could not fetch GPS coordinates. Enter your city & area manually.');
      }
    );
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        ...form,
        lat: form.lat !== '' ? Number(form.lat) : undefined,
        lng: form.lng !== '' ? Number(form.lng) : undefined,
        lastDonated: form.lastDonated || null,
      };
      const data = await api.registerDonor(payload);
      setOtpMeta(data);
      setOtpDigits(['', '', '', '', '', '']);
      setSecondsLeft(data.expiresInSeconds || 60);
      setStep('otp');
      window.dispatchEvent(new Event('redbank:refresh-outbox'));
      setTimeout(() => otpInputRefs.current[0]?.focus(), 50);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleOtpChange(index, rawValue) {
    const cleaned = rawValue.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    // Handle multi-digit paste
    if (cleaned.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6 && index + i < 6; i += 1) {
        next[index + i] = cleaned[i];
      }
      setOtpDigits(next);
      const focusIdx = Math.min(5, index + cleaned.length);
      otpInputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = cleaned;
    setOtpDigits(next);
    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(index, e) {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    const otp = otpDigits.join('');
    if (otp.length !== 6) {
      setError('Please enter the complete 6-digit OTP code.');
      return;
    }
    if (secondsLeft === 0) {
      setError('OTP expired after 1 minute. Please click Resend OTP.');
      return;
    }

    setVerifying(true);
    setError('');
    try {
      const data = await api.verifyDonorOtp({
        email: otpMeta.email,
        otp,
      });
      setVerifiedDonor(data.donor);
      setStep('verified');
    } catch (err) {
      setError(err.message);
    } finally {
      setVerifying(false);
    }
  }

  async function handleResendOtp() {
    setResending(true);
    setError('');
    try {
      const data = await api.resendDonorOtp({ email: otpMeta.email });
      setOtpMeta(data);
      setOtpDigits(['', '', '', '', '', '']);
      setSecondsLeft(data.expiresInSeconds || 60);
      window.dispatchEvent(new Event('redbank:refresh-outbox'));
      setTimeout(() => otpInputRefs.current[0]?.focus(), 50);
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  }

  function formatTimer(secs) {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function resetAll() {
    setStep('form');
    setOtpMeta(null);
    setVerifiedDonor(null);
    setOtpDigits(['', '', '', '', '', '']);
    setError('');
    setForm({
      name: '',
      email: '',
      phone: '',
      bloodGroup: 'O+',
      city: '',
      area: '',
      lat: '',
      lng: '',
      lastDonated: '',
      availabilityStatus: 'available',
    });
  }

  // Step 3: Verified confirmation
  if (step === 'verified') {
    return (
      <div className="container" style={{ paddingTop: 52, paddingBottom: 60, maxWidth: 620 }}>
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <CheckCircle2 size={52} color="#16a34a" style={{ margin: '0 auto 14px' }} />
          <h1 style={{ fontSize: '1.8rem', marginBottom: 10 }}>Donor Profile Verified!</h1>
          <p style={{ color: 'var(--text-muted)', marginBottom: 22 }}>
            Your email has been verified. You are now listed as a verified donor — your contact details stay hidden
            until you accept a blood request.
          </p>

          {verifiedDonor && (
            <div
              style={{
                background: 'var(--surface-muted)',
                borderRadius: 14,
                padding: 16,
                marginBottom: 24,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 14,
                textAlign: 'left',
              }}
            >
              <div className="blood-pill">{verifiedDonor.bloodGroup}</div>
              <div>
                <div style={{ fontWeight: 700 }}>{verifiedDonor.name}</div>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  {verifiedDonor.area ? `${verifiedDonor.area}, ${verifiedDonor.city}` : verifiedDonor.city}
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/need-blood" className="btn btn-primary">
              View Donor Directory
            </Link>
            <button type="button" className="btn btn-ghost" onClick={resetAll}>
              Register Another Donor
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Step 2: 6-digit OTP verification with 1-minute timer
  if (step === 'otp') {
    const otpValue = otpDigits.join('');
    const isExpired = secondsLeft === 0;

    return (
      <div className="container" style={{ paddingTop: 46, paddingBottom: 60, maxWidth: 580 }}>
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 16,
              background: 'var(--crimson-soft)',
              color: 'var(--crimson)',
              display: 'grid',
              placeItems: 'center',
              margin: '0 auto 14px',
            }}
          >
            <Mail size={26} />
          </div>

          <h1 style={{ fontSize: '1.65rem', marginBottom: 8 }}>Enter Email Verification OTP</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: 0, marginBottom: 14 }}>
            We sent a 6-digit verification code via Nodemailer to <strong>{otpMeta?.email}</strong>.
          </p>

          <div className={`timer-pill ${isExpired ? 'expired' : ''}`}>
            <Clock size={15} />
            <span>{isExpired ? 'OTP Expired (00:00)' : `Expires in ${formatTimer(secondsLeft)}`}</span>
          </div>

          {error && (
            <div className="alert alert-error" style={{ marginTop: 16, textAlign: 'left' }}>
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleVerifyOtp}>
            <div className="otp-input-row" aria-label="6-digit OTP input">
              {otpDigits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    otpInputRefs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  className="otp-box"
                  aria-label={`OTP digit ${index + 1}`}
                  value={digit}
                  onChange={(e) => handleOtpChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                />
              ))}
            </div>

            {isExpired && (
              <div className="alert alert-error" style={{ marginBottom: 16, textAlign: 'left' }}>
                <Clock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Your 1-minute OTP window expired. Click <strong>Resend OTP</strong> below for a new code.
                </span>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%' }}
              disabled={verifying || isExpired || otpValue.length !== 6}
            >
              <ShieldCheck size={18} />
              <span>{verifying ? 'Verifying OTP...' : 'Verify OTP & Activate Donor'}</span>
            </button>
          </form>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: 18,
              paddingTop: 16,
              borderTop: '1px solid var(--border)',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => {
                setStep('form');
                setError('');
              }}
            >
              <ArrowLeft size={14} />
              <span>Change Email</span>
            </button>

            <button
              type="button"
              className="btn btn-sm btn-secondary"
              disabled={!isExpired || resending}
              onClick={handleResendOtp}
            >
              <RefreshCw size={14} />
              <span>
                {resending
                  ? 'Sending...'
                  : isExpired
                    ? 'Resend OTP'
                    : `Resend OTP in ${secondsLeft}s`}
              </span>
            </button>
          </div>

          {(otpMeta?.mailMode === 'demo' || otpMeta?.mailMode === 'ethereal') && (
            <div className="alert alert-info" style={{ marginTop: 18, textAlign: 'left', fontSize: '0.84rem' }}>
              <Mail size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>
                  {otpMeta.mailMode === 'ethereal'
                    ? 'Ethereal Test Email Sent:'
                    : 'Local Demo Mode (No Gmail SMTP in server/.env):'}
                </strong>{' '}
                {otpMeta.etherealPreviewUrl ? (
                  <>
                    View the sent email on{' '}
                    <a
                      href={otpMeta.etherealPreviewUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: '#d91e36', fontWeight: 700, textDecoration: 'underline' }}
                    >
                      Ethereal Preview <ExternalLink size={12} style={{ display: 'inline' }} />
                    </a>{' '}
                    or open the <strong>Demo Email Outbox</strong> at the bottom right.
                  </>
                ) : (
                  <>Open the <strong>Demo Email Outbox</strong> at the bottom right to view your OTP email.</>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Step 1: Donor registration form
  return (
    <div className="container" style={{ paddingTop: 34, paddingBottom: 56, maxWidth: 880 }}>
      <div style={{ marginBottom: 24 }}>
        <span className="badge badge-crimson" style={{ marginBottom: 8 }}>
          <HeartHandshake size={13} /> Become a Donor • No Login Needed
        </span>
        <h1 style={{ fontSize: 'clamp(1.75rem, 3vw, 2.3rem)', marginBottom: 8 }}>
          Register as a Verified Blood Donor
        </h1>
        <p style={{ color: 'var(--text-muted)', margin: 0 }}>
          Sign up in 30 seconds and verify your email with a 6-digit OTP. You will receive email alerts when someone
          nearby needs your blood group.
        </p>
      </div>

      <div className="card" style={{ padding: 28 }}>
        <div className="alert alert-info" style={{ marginBottom: 20 }}>
          <Lock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Your contact details stay hidden:</strong> People searching for blood will only see your name,
            blood group, area, and distance. Your email is only shared if you click <strong>Yes</strong> to a request.
          </div>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 18 }}>
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="two-col" style={{ gap: 16 }}>
            <div className="field">
              <label htmlFor="donor-name">Full Name *</label>
              <input
                id="donor-name"
                className="input"
                required
                placeholder="e.g. Arjun Kumar"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="donor-email">Email Address * (Used for OTP verification & alerts)</label>
              <input
                id="donor-email"
                type="email"
                className="input"
                required
                placeholder="arjun@example.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label>Select Your Blood Group *</label>
            <div className="blood-grid">
              {BLOOD_GROUPS.map((bg) => (
                <button
                  key={bg}
                  type="button"
                  className={`blood-option ${form.bloodGroup === bg ? 'selected' : ''}`}
                  onClick={() => setForm({ ...form, bloodGroup: bg })}
                >
                  {bg}
                </button>
              ))}
            </div>
          </div>

          <div className="two-col" style={{ gap: 16 }}>
            <div className="field">
              <label htmlFor="donor-city">City *</label>
              <input
                id="donor-city"
                className="input"
                required
                placeholder="e.g. Bengaluru"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="donor-area">Neighborhood / Area</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="donor-area"
                  className="input"
                  placeholder="e.g. Indiranagar"
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                />
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={handleDetectLocation}
                  disabled={locating}
                  title="Detect GPS location and auto-fill city & area"
                  style={{ flexShrink: 0 }}
                >
                  <Crosshair size={16} />
                  <span>{locating ? 'Detecting...' : form.lat ? 'GPS Saved' : 'Use GPS'}</span>
                </button>
              </div>
              {form.lat && form.lng && (
                <div style={{ fontSize: '0.78rem', color: 'var(--green)', marginTop: 4 }}>
                  GPS coordinates saved ({form.lat}, {form.lng}). You can edit City or Area if needed.
                </div>
              )}
            </div>
          </div>

          <div className="two-col" style={{ gap: 16 }}>
            <div className="field">
              <label htmlFor="donor-phone">Phone Number (Optional — shared only if you accept)</label>
              <input
                id="donor-phone"
                className="input"
                placeholder="+91 98..."
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="donor-availability">Current Availability</label>
              <select
                id="donor-availability"
                className="select"
                value={form.availabilityStatus}
                onChange={(e) => setForm({ ...form, availabilityStatus: e.target.value })}
              >
                <option value="available">Available to Donate</option>
                <option value="busy">Busy (Emergency Only)</option>
              </select>
            </div>
          </div>

          <div className="field" style={{ maxWidth: 320 }}>
            <label htmlFor="donor-last-donated">Last Donated Date (Optional)</label>
            <input
              id="donor-last-donated"
              type="date"
              className="input"
              value={form.lastDonated}
              onChange={(e) => setForm({ ...form, lastDonated: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, paddingTop: 8 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              <ShieldCheck size={16} color="#15803d" /> We send a 6-digit OTP valid for 1 minute
            </span>
            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
              <Mail size={18} />
              <span>{submitting ? 'Sending OTP...' : 'Register & Send OTP'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
