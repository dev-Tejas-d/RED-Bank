import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, Clock, ExternalLink, Mail, RefreshCw, ShieldCheck } from 'lucide-react';

export function EmailOtpGate({
  kicker,
  title,
  subtitle,
  emailPlaceholder = 'you@example.com',
  initialEmail = '',
  sendOtp,
  verifyOtp,
  onVerified,
}) {
  const [email, setEmail] = useState(initialEmail);
  const [otpMeta, setOtpMeta] = useState(null);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const otpRefs = useRef([]);

  useEffect(() => {
    if (initialEmail && !otpMeta) {
      setEmail(initialEmail);
    }
  }, [initialEmail, otpMeta]);

  useEffect(() => {
    if (!otpMeta?.expiresAt) return;
    const updateTimer = () => {
      const remaining = Math.max(0, Math.ceil((new Date(otpMeta.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(remaining);
    };
    updateTimer();
    const interval = setInterval(updateTimer, 250);
    return () => clearInterval(interval);
  }, [otpMeta]);

  async function handleSendOtp(e) {
    if (e) e.preventDefault();
    setSending(true);
    setError('');
    try {
      const res = await sendOtp(email.trim());
      setOtpMeta(res);
      setOtpDigits(['', '', '', '', '', '']);
      setSecondsLeft(res.expiresInSeconds || 60);
      window.dispatchEvent(new Event('redbank:refresh-outbox'));
      setTimeout(() => otpRefs.current[0]?.focus(), 50);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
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
      otpRefs.current[Math.min(5, index + cleaned.length)]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = cleaned;
    setOtpDigits(next);
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(index, e) {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    const otp = otpDigits.join('');
    if (otp.length !== 6) {
      setError('Please enter the 6-digit OTP code.');
      return;
    }
    if (secondsLeft === 0) {
      setError('OTP expired after 1 minute. Please click Resend OTP.');
      return;
    }
    setVerifying(true);
    setError('');
    try {
      const res = await verifyOtp(otpMeta.email, otp);
      onVerified({ email: res.email, sessionToken: res.sessionToken });
    } catch (err) {
      setError(err.message);
    } finally {
      setVerifying(false);
    }
  }

  function formatTimer(secs) {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  if (!otpMeta) {
    return (
      <div className="form-card" style={{ maxWidth: 560, margin: '0 auto' }}>
        <div className="section-kicker" style={{ marginBottom: 8 }}>
          {kicker}
        </div>
        <h2 style={{ font: '800 26px var(--display)', margin: '0 0 8px' }}>{title}</h2>
        <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.65, margin: '0 0 22px' }}>{subtitle}</p>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 16 }}>
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSendOtp}>
          <div className="field">
            <label htmlFor="otp-gate-email">
              Your Email Address <b>*</b>
            </label>
            <input
              id="otp-gate-email"
              type="email"
              required
              placeholder={emailPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={sending}>
            <Mail size={17} />
            <span>{sending ? 'Sending 6-digit OTP...' : 'Send Verification OTP'}</span>
          </button>
        </form>
      </div>
    );
  }

  const isExpired = secondsLeft === 0;

  return (
    <div className="form-card" style={{ maxWidth: 560, margin: '0 auto', textAlign: 'center' }}>
      <div className="section-kicker" style={{ marginBottom: 8 }}>
        EMAIL OTP VERIFICATION
      </div>
      <h2 style={{ font: '800 25px var(--display)', margin: '0 0 8px' }}>Enter 6-digit OTP</h2>
      <p style={{ color: 'var(--muted)', fontSize: 14, margin: '0 0 14px' }}>
        Sent to <strong>{otpMeta.email}</strong>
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

      <form onSubmit={handleVerify}>
        <div className="otp-input-row" aria-label="6-digit OTP input">
          {otpDigits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                otpRefs.current[index] = el;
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

        <button
          type="submit"
          className="btn btn-primary btn-full"
          disabled={verifying || isExpired || otpDigits.join('').length !== 6}
        >
          <ShieldCheck size={17} />
          <span>{verifying ? 'Verifying...' : 'Verify OTP & Continue'}</span>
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
            setOtpMeta(null);
            setError('');
          }}
        >
          <ArrowLeft size={14} />
          <span>Change Email</span>
        </button>

        <button
          type="button"
          className="btn btn-sm btn-outline"
          disabled={!isExpired || sending}
          onClick={() => handleSendOtp()}
        >
          <RefreshCw size={14} />
          <span>{sending ? 'Sending...' : isExpired ? 'Resend OTP' : `Resend OTP in ${secondsLeft}s`}</span>
        </button>
      </div>

      {(otpMeta?.mailMode === 'demo' || otpMeta?.mailMode === 'ethereal') && (
        <div className="alert alert-info" style={{ marginTop: 18, textAlign: 'left' }}>
          <Mail size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>{otpMeta.mailMode === 'ethereal' ? 'Ethereal Preview:' : 'Demo Mode:'}</strong>{' '}
            {otpMeta.etherealPreviewUrl ? (
              <a
                href={otpMeta.etherealPreviewUrl}
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--red)', fontWeight: 700, textDecoration: 'underline' }}
              >
                Open Email <ExternalLink size={12} style={{ display: 'inline' }} />
              </a>
            ) : (
              <>Check the Demo Email Outbox at bottom right for your 6-digit OTP.</>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
