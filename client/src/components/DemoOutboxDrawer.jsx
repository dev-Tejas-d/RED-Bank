import { useEffect, useState } from 'react';
import { ExternalLink, Mail, RefreshCw, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

export function DemoOutboxDrawer() {
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [emails, setEmails] = useState([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function refresh() {
    setLoading(true);
    try {
      const status = await api.getDevStatus();
      setEnabled(Boolean(status.demoOutboxEnabled));
      if (status.demoOutboxEnabled) {
        const data = await api.getDemoOutbox();
        setEmails(data.emails || []);
      }
    } catch {
      // ignore if server is unreachable briefly
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    const onRefreshEvent = () => refresh();
    window.addEventListener('redbank:refresh-outbox', onRefreshEvent);
    const interval = setInterval(refresh, 6000);
    return () => {
      window.removeEventListener('redbank:refresh-outbox', onRefreshEvent);
      clearInterval(interval);
    };
  }, []);

  if (!enabled) return null;

  function openActionLink(url) {
    try {
      const parsed = new URL(url);
      setOpen(false);
      navigate(parsed.pathname);
    } catch {
      window.location.href = url;
    }
  }

  return (
    <>
      <button
        type="button"
        className="demo-inbox-fab"
        onClick={() => {
          setOpen((prev) => !prev);
          refresh();
        }}
      >
        <Mail size={16} />
        <span>Demo Email Outbox</span>
        <span className="demo-inbox-count">{emails.length}</span>
      </button>

      {open && (
        <div className="demo-drawer" role="dialog" aria-label="Demo Email Outbox">
          <div
            style={{
              padding: '14px 16px',
              borderBottom: '1px solid #ececef',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#20232a',
              color: '#fff',
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Hackathon Demo Email Outbox</div>
              <div style={{ fontSize: '0.75rem', color: '#d4cdd0' }}>
                Simulated emails (set GMAIL_USER & GMAIL_APP_PASSWORD in server/.env for real email)
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={refresh}
                title="Refresh"
                style={{ padding: '6px 8px' }}
              >
                <RefreshCw size={14} className={loading ? 'spin' : ''} />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={async () => {
                  await api.clearDemoOutbox();
                  setEmails([]);
                }}
                title="Clear outbox"
                style={{ padding: '6px 8px' }}
              >
                <Trash2 size={14} />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setOpen(false)}
                title="Close"
                style={{ padding: '6px 8px' }}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div style={{ overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {emails.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 12px', color: 'var(--muted)', fontSize: '0.9rem' }}>
                No emails sent yet. Register a donor or contact a donor to inspect the emails here!
              </div>
            ) : (
              emails.map((email) => (
                <div
                  key={email.id}
                  style={{
                    border: '1px solid #ececef',
                    borderRadius: 12,
                    padding: 12,
                    background: '#fff8f7',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                    <span className="badge badge-crimson">{email.meta?.type || 'email'}</span>
                    <span style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                      {new Date(email.sentAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: 4 }}>{email.subject}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginBottom: 8 }}>
                    <strong>To:</strong> {email.to}
                  </div>
                  {email.meta?.otp && (
                    <div
                      style={{
                        background: '#fff0ef',
                        border: '1px dashed var(--red)',
                        borderRadius: 8,
                        padding: '8px 12px',
                        marginBottom: 8,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Verification OTP:</span>
                      <strong style={{ fontSize: '1.15rem', letterSpacing: 3, color: 'var(--red)' }}>
                        {email.meta.otp}
                      </strong>
                    </div>
                  )}
                  <pre
                    style={{
                      whiteSpace: 'pre-wrap',
                      fontFamily: 'inherit',
                      fontSize: '0.8rem',
                      background: '#fff',
                      border: '1px solid #ececef',
                      borderRadius: 8,
                      padding: 10,
                      margin: '0 0 10px',
                      color: '#374151',
                    }}
                  >
                    {email.text}
                  </pre>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {email.meta?.actionUrl && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => openActionLink(email.meta.actionUrl)}
                      >
                        <ExternalLink size={14} />
                        <span>
                          {email.meta.type === 'blood_request'
                            ? 'Open Donor Yes/No Link'
                            : email.meta.type === 'reward_credited'
                              ? 'Open Donor Rewards'
                              : 'Open Request Tracker'}
                        </span>
                      </button>
                    )}
                    {email.meta?.previewUrl && (
                      <a
                        href={email.meta.previewUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-sm btn-outline"
                      >
                        <ExternalLink size={14} />
                        <span>Ethereal Preview</span>
                      </a>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </>
  );
}
