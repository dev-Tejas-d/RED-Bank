import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Lock, Mail, MapPin, Phone, RefreshCw, Search, XCircle } from 'lucide-react';
import { api } from '../api';

export function TrackRequestPage() {
  const { trackingToken } = useParams();
  const navigate = useNavigate();
  const [tokenInput, setTokenInput] = useState(trackingToken || '');
  const [reqData, setReqData] = useState(null);
  const [loading, setLoading] = useState(Boolean(trackingToken));
  const [error, setError] = useState('');

  async function loadStatus(tokenToFetch) {
    if (!tokenToFetch) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.trackRequest(tokenToFetch);
      setReqData(data.request);
    } catch (err) {
      setReqData(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (trackingToken) {
      setTokenInput(trackingToken);
      loadStatus(trackingToken);
    } else {
      setReqData(null);
      setLoading(false);
    }
  }, [trackingToken]);

  function handleLookup(e) {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    navigate(`/track/${tokenInput.trim()}`);
  }

  return (
    <div className="page-shell">
      <div className="container" style={{ maxWidth: 720 }}>
        <div style={{ marginBottom: 22 }}>
          <div className="section-kicker">LIVE REQUEST TRACKER</div>
          <h1 className="page-title">
            Track your <em>blood request</em>
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            Donor contact details remain locked while pending and appear automatically once the donor says{' '}
            <strong>Yes</strong>.
          </p>
        </div>

        <form onSubmit={handleLookup} className="card" style={{ padding: 18, marginBottom: 22, display: 'flex', gap: 10 }}>
          <div className="field" style={{ flex: 1, marginBottom: 0 }}>
            <input
              style={{ marginBottom: 0 }}
              placeholder="Paste your request tracking ID..."
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ flexShrink: 0, height: 48 }}>
            <Search size={16} />
            <span>Track</span>
          </button>
        </form>

        {loading && (
          <div className="card" style={{ padding: 30, textAlign: 'center' }}>
            Checking request status...
          </div>
        )}

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 18 }}>
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        {reqData && !loading && (
          <div className="card" style={{ padding: 28 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {reqData.status === 'accepted' ? (
                  <span className="badge badge-green">
                    <CheckCircle2 size={14} /> Donor Accepted
                  </span>
                ) : reqData.status === 'declined' ? (
                  <span className="badge badge-neutral">
                    <XCircle size={14} /> Donor Declined
                  </span>
                ) : (
                  <span className="badge badge-amber">
                    <Clock size={14} /> Waiting for Donor Response
                  </span>
                )}
                <span className="badge badge-crimson">{reqData.bloodGroupNeeded}</span>
              </div>

              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => loadStatus(reqData.trackingToken)}
              >
                <RefreshCw size={14} />
                <span>Refresh</span>
              </button>
            </div>

            <h2 style={{ font: '800 22px var(--display)', margin: '0 0 6px' }}>
              Request for {reqData.requesterName} • {reqData.hospitalOrLocation}
            </h2>
            <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 0, marginBottom: 20 }}>
              Tracking ID: <code>{reqData.trackingToken}</code>
            </p>

            {reqData.status === 'accepted' && reqData.donorContact ? (
              <div
                style={{
                  background: 'var(--green-soft)',
                  border: '1px solid #bbf7d0',
                  borderRadius: 14,
                  padding: 20,
                  marginBottom: 18,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--green)', fontWeight: 700, marginBottom: 10 }}>
                  <CheckCircle2 size={18} />
                  <span>Donor Approved — Contact Details Unlocked</span>
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  <div>
                    <strong>Donor Name:</strong> {reqData.donorContact.name} ({reqData.donorContact.bloodGroup})
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={15} />
                    <span>
                      {reqData.donorContact.area
                        ? `${reqData.donorContact.area}, ${reqData.donorContact.city}`
                        : reqData.donorContact.city}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Mail size={15} />
                    <a href={`mailto:${reqData.donorContact.email}`} style={{ color: 'var(--red)', fontWeight: 700 }}>
                      {reqData.donorContact.email}
                    </a>
                  </div>
                  {reqData.donorContact.phone && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Phone size={15} />
                      <span>{reqData.donorContact.phone}</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="privacy-box" style={{ marginBottom: 18, padding: 14 }}>
                <Lock size={16} style={{ flexShrink: 0 }} />
                <span>
                  {reqData.status === 'declined'
                    ? 'This donor was unable to donate, so their contact details remain private.'
                    : `${reqData.donor?.name || 'The donor'}'s email and phone number are hidden until they click Yes in their email notification.`}
                </span>
              </div>
            )}

            {reqData.status === 'declined' && (
              <Link to="/need-blood" className="btn btn-primary">
                Search Other Nearby Donors
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
