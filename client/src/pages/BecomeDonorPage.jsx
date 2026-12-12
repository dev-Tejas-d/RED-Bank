import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Crosshair,
  ExternalLink,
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

  const asideCard = (
    <aside className="enroll-aside">
      <div className="section-kicker light">JOIN THE COMMUNITY</div>
      <h1>
        Be someone&apos;s
        <br />
        <em>lifesaver.</em>
      </h1>
      <p>
        Register with zero login barriers. You will only receive email alerts when someone nearby needs your blood
        group.
      </p>
      <img src="/assets/donor-heart.svg" alt="Illustration of a heart and a blood drop" />
      <div className="aside-promise">
        <span>♥</span>
        <div>
          <strong>Privacy stays locked</strong>
          <small>Your email and phone stay hidden unless you click Yes to a request.</small>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="donor-page">
      <div className="enroll-main">
        <div className="container enroll-layout">
          {asideCard}

          {step === 'verified' ? (
            <section className="form-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center' }}>
              <CheckCircle2 size={54} color="#16a34a" style={{ margin: '0 auto 14px' }} />
              <div className="section-kicker" style={{ marginBottom: 6 }}>
                VERIFICATION COMPLETE
              </div>
              <h2 style={{ font: '800 28px var(--display)', margin: '0 0 10px' }}>Donor Profile Active!</h2>
              <p style={{ color: 'var(--muted)', maxWidth: 460, margin: '0 auto 22px', fontSize: 14, lineHeight: 1.7 }}>
                Your email is verified. Requesters nearby can now find your blood group and send you an alert — while
                your contact details remain private until you accept.
              </p>

              {verifiedDonor && (
                <div
                  style={{
                    background: '#fff8f7',
                    border: '1px solid #f0e5e5',
                    borderRadius: 14,
                    padding: 16,
                    margin: '0 auto 24px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 14,
                    textAlign: 'left',
                  }}
                >
                  <div className="blood-pill">{verifiedDonor.bloodGroup}</div>
                  <div>
                    <div style={{ fontWeight: 700 }}>{verifiedDonor.name}</div>
                    <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                      {verifiedDonor.area ? `${verifiedDonor.area}, ${verifiedDonor.city}` : verifiedDonor.city}
                    </div>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                <Link to="/need-blood" className="btn btn-primary">
                  Browse Donor Directory <span>→</span>
                </Link>
                <button type="button" className="btn btn-outline" onClick={resetAll}>
                  Register Another Donor
                </button>
              </div>
            </section>
          ) : step === 'otp' ? (
            <section className="form-card">
              <div className="form-card-heading">
                <div>
                  <div className="section-kicker">EMAIL VERIFICATION</div>
                  <h2>Enter 6-digit OTP</h2>
                  <p>
                    Sent via Nodemailer to <strong>{otpMeta?.email}</strong>
                  </p>
                </div>
                <span className="form-step">
                  02 <small>/ 02</small>
                </span>
              </div>

              <div style={{ textAlign: 'center' }}>
                <div className={`timer-pill ${secondsLeft === 0 ? 'expired' : ''}`}>
                  <Clock size={15} />
                  <span>
                    {secondsLeft === 0 ? 'OTP Expired (00:00)' : `Expires in ${formatTimer(secondsLeft)}`}
                  </span>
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

                  {secondsLeft === 0 && (
                    <div className="alert alert-error" style={{ marginBottom: 16, textAlign: 'left' }}>
                      <Clock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>
                        Your 1-minute OTP window expired. Click <strong>Resend OTP</strong> below for a new code.
                      </span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn btn-primary btn-full"
                    disabled={verifying || secondsLeft === 0 || otpDigits.join('').length !== 6}
                  >
                    <ShieldCheck size={17} />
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
                    borderTop: '1px solid #f0f0f1',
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
                    className="btn btn-sm btn-outline"
                    disabled={secondsLeft > 0 || resending}
                    onClick={handleResendOtp}
                  >
                    <RefreshCw size={14} />
                    <span>
                      {resending
                        ? 'Sending...'
                        : secondsLeft === 0
                          ? 'Resend OTP'
                          : `Resend OTP in ${secondsLeft}s`}
                    </span>
                  </button>
                </div>

                {(otpMeta?.mailMode === 'demo' || otpMeta?.mailMode === 'ethereal') && (
                  <div className="alert alert-info" style={{ marginTop: 18, textAlign: 'left' }}>
                    <Mail size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong>
                        {otpMeta.mailMode === 'ethereal' ? 'Ethereal Test Email Sent:' : 'Local Demo Mode:'}
                      </strong>{' '}
                      {otpMeta.etherealPreviewUrl ? (
                        <>
                          View on{' '}
                          <a
                            href={otpMeta.etherealPreviewUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: 'var(--red)', fontWeight: 700, textDecoration: 'underline' }}
                          >
                            Ethereal Preview <ExternalLink size={12} style={{ display: 'inline' }} />
                          </a>{' '}
                          or open <strong>Demo Email Outbox</strong>.
                        </>
                      ) : (
                        <>Open the <strong>Demo Email Outbox</strong> at the bottom right to view your OTP email.</>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>
          ) : (
            <section className="form-card">
              <div className="form-card-heading">
                <div>
                  <div className="section-kicker">DONOR REGISTRATION</div>
                  <h2>Let&apos;s get to know you</h2>
                  <p>Fill in your details below — we&apos;ll send a 6-digit OTP to verify your email.</p>
                </div>
                <span className="form-step">
                  01 <small>/ 02</small>
                </span>
              </div>

              {error && (
                <div className="alert alert-error" style={{ marginBottom: 16 }}>
                  <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleRegisterSubmit}>
                <div className="form-section-title">
                  <span>01</span> Personal information
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="donor-name">
                      Full name <b>*</b>
                    </label>
                    <input
                      id="donor-name"
                      type="text"
                      required
                      placeholder="Enter your full name"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="donor-email">
                      Email address <b>*</b>
                    </label>
                    <input
                      id="donor-email"
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="donor-phone">Phone number (optional)</label>
                    <input
                      id="donor-phone"
                      type="tel"
                      placeholder="+91 98..."
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="donor-availability">Availability</label>
                    <select
                      id="donor-availability"
                      value={form.availabilityStatus}
                      onChange={(e) => setForm({ ...form, availabilityStatus: e.target.value })}
                    >
                      <option value="available">Available to Donate</option>
                      <option value="busy">Busy (Emergency Only)</option>
                    </select>
                  </div>
                </div>

                <div className="form-section-title">
                  <span>02</span> Blood &amp; donation details
                </div>
                <div className="field">
                  <label>
                    Blood group <b>*</b>
                  </label>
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
                <div className="field" style={{ maxWidth: 280 }}>
                  <label htmlFor="donor-last-donated">Last blood donation (optional)</label>
                  <input
                    id="donor-last-donated"
                    type="date"
                    value={form.lastDonated}
                    onChange={(e) => setForm({ ...form, lastDonated: e.target.value })}
                  />
                </div>

                <div className="form-section-title">
                  <span>03</span> Location
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="donor-city">
                      City <b>*</b>
                    </label>
                    <input
                      id="donor-city"
                      type="text"
                      required
                      placeholder="e.g. Navi Mumbai"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="donor-area">Area / Locality</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        id="donor-area"
                        type="text"
                        placeholder="e.g. Panvel"
                        value={form.area}
                        onChange={(e) => setForm({ ...form, area: e.target.value })}
                      />
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={handleDetectLocation}
                        disabled={locating}
                        title="Detect GPS location and auto-fill city & area"
                        style={{ height: 48, flexShrink: 0 }}
                      >
                        <Crosshair size={16} />
                        <span>{locating ? 'Detecting...' : form.lat ? 'GPS Saved' : 'Use GPS'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {form.lat && form.lng && (
                  <div style={{ fontSize: 12, color: 'var(--green)', marginBottom: 12 }}>
                    GPS coordinates saved ({form.lat}, {form.lng}). City &amp; Area auto-filled — you can edit them if needed.
                  </div>
                )}

                <button className="btn btn-primary btn-full" type="submit" disabled={submitting} style={{ marginTop: 6 }}>
                  <span>{submitting ? 'Sending 6-digit OTP...' : 'Register & Send Verification OTP'}</span>
                  <span>→</span>
                </button>
                <p className="privacy-note">
                  We send a 6-digit OTP valid for 1 minute. Your contact info stays hidden until you accept a blood request.
                </p>
              </form>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
