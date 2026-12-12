import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { api } from '../api';

export function VerifyDonorPage() {
  const { token } = useParams();
  const [status, setStatus] = useState('loading'); // loading | success | error
  const [message, setMessage] = useState('');
  const [donor, setDonor] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .verifyDonor(token)
      .then((data) => {
        if (!active) return;
        setStatus('success');
        setMessage(data.message);
        setDonor(data.donor);
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setMessage(err.message);
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="container" style={{ paddingTop: 56, paddingBottom: 60, maxWidth: 600 }}>
      <div className="card" style={{ padding: 36, textAlign: 'center' }}>
        {status === 'loading' && (
          <>
            <Loader2 size={40} color="#d91e36" style={{ margin: '0 auto 14px' }} />
            <h2>Verifying your donor profile...</h2>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle2 size={48} color="#16a34a" style={{ margin: '0 auto 14px' }} />
            <h1 style={{ fontSize: '1.7rem', marginBottom: 10 }}>Donor Profile Verified!</h1>
            <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>{message}</p>
            {donor && (
              <div
                style={{
                  background: 'var(--surface-muted)',
                  borderRadius: 12,
                  padding: 16,
                  marginBottom: 22,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 14,
                  textAlign: 'left',
                }}
              >
                <div className="blood-pill">{donor.bloodGroup}</div>
                <div>
                  <div style={{ fontWeight: 700 }}>{donor.name}</div>
                  <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    {donor.area ? `${donor.area}, ${donor.city}` : donor.city}
                  </div>
                </div>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
              <Link to="/need-blood" className="btn btn-primary">
                Browse Donor Directory
              </Link>
              <Link to="/" className="btn btn-ghost">
                Back Home
              </Link>
            </div>
          </>
        )}

        {status === 'error' && (
          <>
            <AlertCircle size={48} color="#dc2626" style={{ margin: '0 auto 14px' }} />
            <h1 style={{ fontSize: '1.6rem', marginBottom: 10 }}>Verification Failed</h1>
            <p style={{ color: 'var(--text-muted)', marginBottom: 22 }}>{message}</p>
            <Link to="/become-donor" className="btn btn-primary">
              Register Again
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
