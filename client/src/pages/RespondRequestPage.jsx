import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Lock, Mail, MapPin, ShieldCheck, XCircle } from 'lucide-react';
import { api } from '../api';

export function RespondRequestPage() {
  const { responseToken } = useParams();
  const [reqData, setReqData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resultMessage, setResultMessage] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .getRequestForResponse(responseToken)
      .then((data) => {
        setReqData(data.request);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [responseToken]);

  async function handleDecision(decision) {
    setSubmitting(true);
    setError('');
    try {
      const res = await api.respondToRequest(responseToken, decision);
      setResultMessage(res.message);
      setReqData((prev) => (prev ? { ...prev, status: res.status } : prev));
      window.dispatchEvent(new Event('redbank:refresh-outbox'));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container" style={{ paddingTop: 42, paddingBottom: 60, maxWidth: 680 }}>
      {loading ? (
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          Loading blood request details...
        </div>
      ) : error && !reqData ? (
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <AlertCircle size={44} color="#dc2626" style={{ margin: '0 auto 12px' }} />
          <h2>Unable to load request</h2>
          <p style={{ color: 'var(--text-muted)' }}>{error}</p>
          <Link to="/" className="btn btn-primary">
            Return Home
          </Link>
        </div>
      ) : (
        <div className="card" style={{ padding: 30 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <span className="badge badge-crimson" style={{ textTransform: 'uppercase' }}>
              {reqData.urgency} Blood Request
            </span>
            <span
              className={`badge ${
                reqData.status === 'accepted'
                  ? 'badge-green'
                  : reqData.status === 'declined'
                    ? 'badge-neutral'
                    : 'badge-amber'
              }`}
            >
              Status: {reqData.status.toUpperCase()}
            </span>
          </div>

          <h1 style={{ fontSize: '1.65rem', marginBottom: 8 }}>
            {reqData.requesterName} needs {reqData.bloodGroupNeeded} blood
          </h1>
          <p style={{ color: 'var(--text-muted)', marginTop: 0, marginBottom: 20 }}>
            {reqData.donorSummary
              ? `Hello ${reqData.donorSummary.name}, someone near ${reqData.donorSummary.city} requested your help.`
              : 'Someone nearby requested your help.'}
          </p>

          <div
            style={{
              background: 'var(--surface-muted)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: 18,
              display: 'grid',
              gap: 10,
              marginBottom: 20,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="blood-pill">{reqData.bloodGroupNeeded}</div>
              <div>
                <div style={{ fontWeight: 700 }}>
                  {reqData.unitsNeeded} unit{reqData.unitsNeeded > 1 ? 's' : ''} needed
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                  <MapPin size={14} /> {reqData.hospitalOrLocation}
                </div>
              </div>
            </div>
            <div>
              <strong>Requester Email:</strong> {reqData.requesterEmail}
            </div>
            {reqData.requesterPhone && (
              <div>
                <strong>Requester Phone:</strong> {reqData.requesterPhone}
              </div>
            )}
            {reqData.message && (
              <div>
                <strong>Note:</strong> “{reqData.message}”
              </div>
            )}
          </div>

          {error && (
            <div className="alert alert-error" style={{ marginBottom: 16 }}>
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          {resultMessage && (
            <div
              className={`alert ${reqData.status === 'accepted' ? 'alert-success' : 'alert-info'}`}
              style={{ marginBottom: 16 }}
            >
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{resultMessage}</span>
            </div>
          )}

          {reqData.status === 'pending' ? (
            <>
              <div className="alert alert-info" style={{ marginBottom: 20 }}>
                <Lock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Your email and contact details are currently <strong>hidden</strong>. Only click{' '}
                  <strong>Yes, I Can Donate</strong> if you consent to emailing your contact info to{' '}
                  {reqData.requesterName}.
                </span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <button
                  type="button"
                  className="btn btn-success btn-lg"
                  disabled={submitting}
                  onClick={() => handleDecision('accepted')}
                  style={{ flex: 1 }}
                >
                  <ShieldCheck size={18} />
                  <span>{submitting ? 'Confirming...' : 'Yes, I Can Donate (Share My Contact)'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-lg"
                  disabled={submitting}
                  onClick={() => handleDecision('declined')}
                >
                  <XCircle size={18} />
                  <span>Unable to Donate</span>
                </button>
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)' }}>
                <Mail size={16} />
                {reqData.status === 'accepted'
                  ? 'Your contact details were emailed to the requester.'
                  : 'Request declined — your contact details stayed private.'}
              </span>
              <Link to="/" className="btn btn-secondary">
                Return to redBank
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
