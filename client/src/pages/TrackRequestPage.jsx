import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import { EmailOtpGate } from '../components/EmailOtpGate';

const STORAGE_KEY = 'redbank_track_session';

function readStoredSession() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function TrackRequestPage() {
  const [searchParams] = useSearchParams();
  const initialEmail = searchParams.get('email') || '';
  const [session, setSession] = useState(readStoredSession);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [approvingId, setApprovingId] = useState('');
  const [bannerMessage, setBannerMessage] = useState('');
  const [error, setError] = useState('');

  const loadRequests = useCallback(async (activeSession) => {
    if (!activeSession?.sessionToken) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.getMyRequests(activeSession.sessionToken);
      setRequests(data.requests || []);
    } catch (err) {
      if (err.status === 401) {
        sessionStorage.removeItem(STORAGE_KEY);
        setSession(null);
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session?.sessionToken) {
      loadRequests(session);
    }
  }, [session, loadRequests]);

  function handleVerified(nextSession) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextSession));
    setSession(nextSession);
    setBannerMessage('');
    setError('');
  }

  function handleLogout() {
    sessionStorage.removeItem(STORAGE_KEY);
    setSession(null);
    setRequests([]);
    setBannerMessage('');
    setError('');
  }

  async function handleApproveDonation(requestId) {
    if (!session?.sessionToken) return;
    setApprovingId(requestId);
    setError('');
    setBannerMessage('');
    try {
      const res = await api.approveDonation(requestId, session.sessionToken);
      setBannerMessage(res.message);
      setRequests((prev) => prev.map((r) => (r.id === requestId ? res.request : r)));
      window.dispatchEvent(new Event('redbank:refresh-outbox'));
    } catch (err) {
      setError(err.message);
    } finally {
      setApprovingId('');
    }
  }

  return (
    <div className="page-shell">
      <div className="container" style={{ maxWidth: 880 }}>
        <div style={{ marginBottom: 24 }}>
          <div className="section-kicker">OTP-PROTECTED REQUEST TRACKING</div>
          <h1 className="page-title">
            Track your <em>blood requests</em>
          </h1>
          <p className="muted" style={{ maxWidth: 640, margin: 0 }}>
            Verify your email via OTP to securely view every blood request you sent, unlock accepted donor contacts,
            and confirm donations to reward donors.
          </p>
        </div>

        {!session ? (
          <EmailOtpGate
            kicker="SECURE TRACKING"
            title="Verify your email to view requests"
            subtitle="Enter the email address you used when sending a blood request. We will send a 6-digit OTP to unlock your request history."
            emailPlaceholder="your.email@example.com"
            initialEmail={initialEmail}
            sendOtp={(email) => api.sendTrackOtp(email)}
            verifyOtp={(email, otp) => api.verifyTrackOtp(email, otp)}
            onVerified={handleVerified}
          />
        ) : (
          <>
            <div
              className="card"
              style={{
                padding: '18px 22px',
                marginBottom: 20,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>Signed in via Email OTP</div>
                <div style={{ fontWeight: 700, fontSize: 16 }}>{session.email}</div>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => loadRequests(session)}
                  disabled={loading}
                >
                  <RefreshCw size={14} />
                  <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
                </button>
                <button type="button" className="btn btn-sm btn-outline" onClick={handleLogout}>
                  <LogOut size={14} />
                  <span>Switch Email</span>
                </button>
              </div>
            </div>

            {bannerMessage && (
              <div className="alert alert-success" style={{ marginBottom: 18 }}>
                <Award size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{bannerMessage}</span>
              </div>
            )}

            {error && (
              <div className="alert alert-error" style={{ marginBottom: 18 }}>
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{error}</span>
              </div>
            )}

            {loading && requests.length === 0 ? (
              <div className="card" style={{ padding: 36, textAlign: 'center' }}>
                Loading your blood requests...
              </div>
            ) : requests.length === 0 ? (
              <div className="card" style={{ padding: 38, textAlign: 'center' }}>
                <h3 style={{ margin: '0 0 8px' }}>No blood requests sent from {session.email}</h3>
                <p className="muted" style={{ margin: '0 auto 18px' }}>
                  Find nearby verified donors and send an email request to start tracking here.
                </p>
                <Link to="/need-blood" className="btn btn-primary">
                  Find Nearest Donors <span>→</span>
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {requests.map((reqItem) => (
                  <article key={reqItem.id} className="card" style={{ padding: 24 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 10,
                        marginBottom: 14,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {reqItem.status === 'completed' ? (
                          <span className="badge badge-green">
                            <Award size={14} /> Blood Received • +{reqItem.rewardPointsAwarded} pts Rewarded
                          </span>
                        ) : reqItem.status === 'claim_pending' ? (
                          <span className="badge badge-amber">
                            <Clock size={14} /> Donor Marked Donated — Awaiting Your Approval
                          </span>
                        ) : reqItem.status === 'accepted' ? (
                          <span className="badge badge-green">
                            <CheckCircle2 size={14} /> Donor Accepted
                          </span>
                        ) : reqItem.status === 'declined' ? (
                          <span className="badge badge-neutral">
                            <XCircle size={14} /> Donor Declined
                          </span>
                        ) : (
                          <span className="badge badge-amber">
                            <Clock size={14} /> Waiting for Donor Response
                          </span>
                        )}
                        <span className="badge badge-crimson">{reqItem.bloodGroupNeeded}</span>
                        <span className="badge badge-neutral" style={{ textTransform: 'uppercase' }}>
                          {reqItem.urgency}
                        </span>
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {new Date(reqItem.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <h2 style={{ font: '800 20px var(--display)', margin: '0 0 6px' }}>
                      {reqItem.hospitalOrLocation} ({reqItem.unitsNeeded} unit{reqItem.unitsNeeded > 1 ? 's' : ''})
                    </h2>
                    <p style={{ color: 'var(--muted)', fontSize: 13, margin: '0 0 16px' }}>
                      Donor: <strong>{reqItem.donor?.name || 'Donor'}</strong> •{' '}
                      {reqItem.donor?.area
                        ? `${reqItem.donor.area}, ${reqItem.donor.city}`
                        : reqItem.donor?.city || ''}
                    </p>

                    {reqItem.donorContact ? (
                      <div
                        style={{
                          background: 'var(--green-soft)',
                          border: '1px solid #bbf7d0',
                          borderRadius: 12,
                          padding: 16,
                          marginBottom: 14,
                        }}
                      >
                        <div style={{ fontWeight: 700, color: 'var(--green)', fontSize: 13, marginBottom: 8 }}>
                          Donor Contact Unlocked
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: 14 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Mail size={15} />
                            <a href={`mailto:${reqItem.donorContact.email}`} style={{ color: 'var(--red)', fontWeight: 700 }}>
                              {reqItem.donorContact.email}
                            </a>
                          </span>
                          {reqItem.donorContact.phone && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <Phone size={15} />
                              <span>{reqItem.donorContact.phone}</span>
                            </span>
                          )}
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--muted)' }}>
                            <MapPin size={15} />
                            <span>
                              {reqItem.donorContact.area
                                ? `${reqItem.donorContact.area}, ${reqItem.donorContact.city}`
                                : reqItem.donorContact.city}
                            </span>
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="privacy-box" style={{ marginBottom: 14 }}>
                        <Lock size={15} style={{ flexShrink: 0 }} />
                        <span>
                          {reqItem.status === 'declined'
                            ? 'This donor declined, so their contact details remained private.'
                            : 'Donor contact details remain hidden until they accept your email request.'}
                        </span>
                      </div>
                    )}

                    {['accepted', 'claim_pending'].includes(reqItem.status) && (
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 12,
                          paddingTop: 12,
                          borderTop: '1px solid #f0f0f1',
                        }}
                      >
                        <span style={{ fontSize: 13, color: 'var(--muted)' }}>
                          {reqItem.status === 'claim_pending'
                            ? `${reqItem.donor?.name || 'The donor'} marked this donation complete. Confirm to award +${reqItem.potentialRewardPoints} pts:`
                            : `Received blood from ${reqItem.donor?.name || 'this donor'}? Confirm to award +${reqItem.potentialRewardPoints} reward points.`}
                        </span>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          disabled={approvingId === reqItem.id}
                          onClick={() => handleApproveDonation(reqItem.id)}
                        >
                          <Award size={15} />
                          <span>
                            {approvingId === reqItem.id
                              ? 'Crediting Points...'
                              : `Confirm Blood Received (+${reqItem.potentialRewardPoints} pts)`}
                          </span>
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
