import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  Gift,
  LogOut,
  RefreshCw,
  Send,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '../api';
import { EmailOtpGate } from '../components/EmailOtpGate';

const STORAGE_KEY = 'redbank_rewards_session';

function readStoredSession() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function RewardsPage() {
  const [session, setSession] = useState(readStoredSession);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(false);
  const [claimingId, setClaimingId] = useState('');
  const [redeemItem, setRedeemItem] = useState(null);
  const [upiId, setUpiId] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (activeSession) => {
    if (!activeSession?.sessionToken) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.getRewardsDashboard(activeSession.sessionToken);
      setDashboard(data);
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
      loadDashboard(session);
    }
  }, [session, loadDashboard]);

  function handleVerified(nextSession) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextSession));
    setSession(nextSession);
    setBanner('');
    setError('');
  }

  function handleLogout() {
    sessionStorage.removeItem(STORAGE_KEY);
    setSession(null);
    setDashboard(null);
    setBanner('');
    setError('');
  }

  async function handleClaimDonation(requestId) {
    if (!session?.sessionToken) return;
    setClaimingId(requestId);
    setError('');
    setBanner('');
    try {
      const res = await api.claimDonation(requestId, session.sessionToken);
      setBanner(res.message);
      await loadDashboard(session);
      window.dispatchEvent(new Event('redbank:refresh-outbox'));
    } catch (err) {
      setError(err.message);
    } finally {
      setClaimingId('');
    }
  }

  async function handleConfirmRedeem(e) {
    e.preventDefault();
    if (!redeemItem || !session?.sessionToken) return;
    setRedeeming(true);
    setError('');
    setBanner('');
    try {
      const res = await api.redeemReward(
        { catalogId: redeemItem.id, upiId: redeemItem.requiresUpi ? upiId : '' },
        session.sessionToken
      );
      setBanner(res.message);
      setRedeemItem(null);
      setUpiId('');
      await loadDashboard(session);
      window.dispatchEvent(new Event('redbank:refresh-outbox'));
    } catch (err) {
      setError(err.message);
    } finally {
      setRedeeming(false);
    }
  }

  return (
    <div className="page-shell">
      <div className="container" style={{ maxWidth: 1040 }}>
        <div style={{ marginBottom: 24 }}>
          <div className="section-kicker">DONOR REWARDS &amp; REIMBURSEMENTS</div>
          <h1 className="page-title">
            Every drop deserves <em>appreciation</em>
          </h1>
          <p className="muted" style={{ maxWidth: 680, margin: 0 }}>
            Once a requester confirms they received blood, verified donors earn reward points redeemable for travel
            &amp; refreshment UPI reimbursements or partner health vouchers.
          </p>
        </div>

        {!session ? (
          <EmailOtpGate
            kicker="DONOR WALLET ACCESS"
            title="Verify your donor email"
            subtitle="Enter the email you registered as a verified donor. We will send a 6-digit OTP to open your rewards balance and donation approvals."
            emailPlaceholder="donor@example.com"
            sendOtp={(email) => api.sendRewardsOtp(email)}
            verifyOtp={(email, otp) => api.verifyRewardsOtp(email, otp)}
            onVerified={handleVerified}
          />
        ) : (
          <>
            {banner && (
              <div className="alert alert-success" style={{ marginBottom: 18 }}>
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{banner}</span>
              </div>
            )}

            {error && (
              <div className="alert alert-error" style={{ marginBottom: 18 }}>
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{error}</span>
              </div>
            )}

            {loading && !dashboard ? (
              <div className="card" style={{ padding: 36, textAlign: 'center' }}>
                Loading your donor rewards wallet...
              </div>
            ) : (
              dashboard && (
                <>
                  {/* Wallet Summary Banner */}
                  <div className="wallet-banner">
                    <div>
                      <div className="section-kicker light" style={{ marginBottom: 6 }}>
                        {dashboard.donor.tier} • {dashboard.donor.bloodGroup}
                      </div>
                      <h2 style={{ font: '800 28px var(--display)', margin: '0 0 6px' }}>
                        Welcome, {dashboard.donor.name}
                      </h2>
                      <div style={{ fontSize: 13, color: '#c3c9d2' }}>
                        {dashboard.donor.email} •{' '}
                        {dashboard.donor.area
                          ? `${dashboard.donor.area}, ${dashboard.donor.city}`
                          : dashboard.donor.city}
                      </div>
                    </div>

                    <div className="wallet-balance">
                      <div style={{ fontSize: 11, color: '#ff9da1', fontWeight: 700, textTransform: 'uppercase' }}>
                        Available Balance
                      </div>
                      <div style={{ font: '800 36px var(--display)', color: '#fff' }}>
                        {dashboard.donor.rewardPoints} <span style={{ fontSize: 16, color: '#ff9da1' }}>pts</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#c3c9d2' }}>
                        ≈ ₹{dashboard.donor.rewardPoints} reimbursement value
                      </div>
                    </div>

                    <div className="wallet-actions">
                      <div className="badge" style={{ background: '#ffffff18', color: '#fff' }}>
                        <Award size={14} /> {dashboard.donor.totalDonations} Confirmed Donation
                        {dashboard.donor.totalDonations === 1 ? '' : 's'}
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => loadDashboard(session)}
                          disabled={loading}
                        >
                          <RefreshCw size={14} />
                          <span>Refresh</span>
                        </button>
                        <button type="button" className="btn btn-sm btn-ghost" onClick={handleLogout}>
                          <LogOut size={14} />
                          <span>Switch Email</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Donations & Approval Requests */}
                  <section style={{ marginBottom: 30 }}>
                    <h2 style={{ font: '800 20px var(--display)', margin: '0 0 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Sparkles size={18} color="var(--red)" />
                      <span>Your Accepted Donations &amp; Point Approvals</span>
                    </h2>

                    {dashboard.donations.length === 0 ? (
                      <div className="card" style={{ padding: 24, color: 'var(--muted)', fontSize: 14 }}>
                        No accepted blood requests yet. Once you accept a request and donate blood, you can request
                        reward approval from the recipient here.
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gap: 14 }}>
                        {dashboard.donations.map((don) => (
                          <div
                            key={don.id}
                            className="card"
                            style={{
                              padding: 20,
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: 14,
                            }}
                          >
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                                <span className="badge badge-crimson">{don.bloodGroupNeeded}</span>
                                {don.status === 'completed' ? (
                                  <span className="badge badge-green">
                                    <CheckCircle2 size={13} /> Approved • +{don.rewardPointsAwarded} pts
                                  </span>
                                ) : don.status === 'claim_pending' ? (
                                  <span className="badge badge-amber">
                                    <Clock size={13} /> Approval Sent — Waiting on {don.requesterName}
                                  </span>
                                ) : (
                                  <span className="badge badge-neutral">Accepted • Eligible for +{don.potentialPoints} pts</span>
                                )}
                              </div>
                              <div style={{ fontWeight: 700, fontSize: 16 }}>
                                {don.requesterName} • {don.hospitalOrLocation}
                              </div>
                            </div>

                            {don.status === 'accepted' && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={claimingId === don.id}
                                onClick={() => handleClaimDonation(don.id)}
                              >
                                <Send size={14} />
                                <span>
                                  {claimingId === don.id
                                    ? 'Sending Approval Request...'
                                    : 'I Donated — Request Approval'}
                                </span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Redeem Catalog */}
                  <section style={{ marginBottom: 30 }}>
                    <h2 style={{ font: '800 20px var(--display)', margin: '0 0 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Gift size={18} color="var(--red)" />
                      <span>Redeem Points (Cash Reimbursement &amp; Vouchers)</span>
                    </h2>

                    <div className="donor-grid">
                      {dashboard.catalog.map((item) => {
                        const canAfford = dashboard.donor.rewardPoints >= item.points;
                        return (
                          <article key={item.id} className="card donor-card">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                              <span className="badge badge-crimson">{item.badge}</span>
                              <span style={{ font: '800 18px var(--display)', color: 'var(--red)' }}>
                                {item.points} pts
                              </span>
                            </div>

                            <h3 style={{ font: '800 17px/1.35 var(--display)', margin: 0 }}>{item.title}</h3>
                            <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0, lineHeight: 1.6 }}>
                              {item.description}
                            </p>

                            <div className="donor-card-bottom">
                              <button
                                type="button"
                                className={`btn ${canAfford ? 'btn-primary' : 'btn-ghost'} btn-full`}
                                disabled={!canAfford}
                                onClick={() => {
                                  setRedeemItem(item);
                                  setUpiId('');
                                  setError('');
                                }}
                              >
                                <Wallet size={15} />
                                <span>
                                  {canAfford
                                    ? `Redeem for ${item.points} pts`
                                    : `Need ${item.points - dashboard.donor.rewardPoints} more pts`}
                                </span>
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>

                  {/* Transaction History */}
                  <section>
                    <h2 style={{ font: '800 20px var(--display)', margin: '0 0 14px' }}>Points &amp; Redemption History</h2>
                    {dashboard.transactions.length === 0 ? (
                      <div className="card" style={{ padding: 24, color: 'var(--muted)', fontSize: 14 }}>
                        No points earned or redeemed yet.
                      </div>
                    ) : (
                      <div className="card" style={{ padding: 8 }}>
                        {dashboard.transactions.map((tx, idx) => (
                          <div
                            key={tx.id}
                            style={{
                              padding: '14px 16px',
                              borderTop: idx === 0 ? 'none' : '1px solid #f0f0f1',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: 10,
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 14 }}>{tx.title}</div>
                              <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                                {new Date(tx.createdAt).toLocaleString()}
                                {tx.referenceCode ? ` • Ref: ${tx.referenceCode}` : ''}
                                {tx.payoutTarget && tx.type === 'redeem' ? ` • To: ${tx.payoutTarget}` : ''}
                              </div>
                            </div>
                            <span
                              className={`badge ${tx.type === 'credit' ? 'badge-green' : 'badge-crimson'}`}
                              style={{ fontSize: 13 }}
                            >
                              {tx.type === 'credit' ? `+${tx.points} pts` : `-${tx.points} pts`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </>
              )
            )}
          </>
        )}
      </div>

      {/* Redeem Confirmation Modal */}
      {redeemItem && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm Reward Redemption">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
              <div>
                <span className="badge badge-crimson" style={{ marginBottom: 6 }}>
                  {redeemItem.points} pts • ₹{redeemItem.rupeeValue} value
                </span>
                <h2 style={{ font: '800 22px var(--display)', margin: 0 }}>{redeemItem.title}</h2>
              </div>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setRedeemItem(null)}>
                <X size={16} />
              </button>
            </div>

            <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.6, marginTop: 0 }}>
              {redeemItem.description}
            </p>

            <form onSubmit={handleConfirmRedeem}>
              {redeemItem.requiresUpi && (
                <div className="field">
                  <label htmlFor="redeem-upi">
                    Enter your UPI ID for Travel/Refreshment Reimbursement <b>*</b>
                  </label>
                  <input
                    id="redeem-upi"
                    required
                    placeholder="e.g. tejas@okicici or 9876543210@ybl"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                  />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setRedeemItem(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={redeeming}>
                  <Wallet size={16} />
                  <span>{redeeming ? 'Processing...' : `Confirm & Redeem (${redeemItem.points} pts)`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
