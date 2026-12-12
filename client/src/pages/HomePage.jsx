import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Droplet,
  HeartHandshake,
  Lock,
  Mail,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { api, BLOOD_GROUPS } from '../api';

const QUICK_CITIES = ['Bengaluru', 'Mumbai', 'New Delhi', 'Hyderabad'];

export function HomePage() {
  const navigate = useNavigate();
  const [location, setLocation] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [stats, setStats] = useState({ verifiedDonors: 8, citiesCovered: 4, livesConnected: 0 });

  useEffect(() => {
    api
      .getStats()
      .then((data) => setStats(data))
      .catch(() => {});
  }, []);

  function handleQuickSearch(e) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (location.trim()) params.set('location', location.trim());
    if (bloodGroup) params.set('bloodGroup', bloodGroup);
    navigate(`/need-blood?${params.toString()}`);
  }

  return (
    <>
      {/* Hero Section */}
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="badge badge-crimson">
              <ShieldCheck size={14} /> Zero Login • Privacy-First Blood Network
            </span>
            <h1 className="hero-title">
              Find Verified Blood Donors Near You in <span className="brand-accent">Seconds</span>.
            </h1>
            <p className="hero-subtitle">
              redBank connects people in urgent need with nearby verified blood donors via instant email alerts —
              while keeping donor contact details completely private until they say <strong>Yes</strong>.
            </p>

            <div className="hero-cta-row">
              <Link to="/need-blood" className="btn btn-primary btn-lg">
                <Search size={18} />
                <span>Need Blood Now</span>
              </Link>
              <Link to="/become-donor" className="btn btn-secondary btn-lg">
                <HeartHandshake size={18} />
                <span>Become a Donor</span>
              </Link>
            </div>

            <div className="stats-row">
              <div className="stat-box">
                <div className="stat-value">{stats.verifiedDonors}</div>
                <div className="stat-label">Verified Donors</div>
              </div>
              <div className="stat-box">
                <div className="stat-value">{stats.citiesCovered}</div>
                <div className="stat-label">Cities Active</div>
              </div>
              <div className="stat-box">
                <div className="stat-value">{stats.livesConnected}</div>
                <div className="stat-label">Requests Accepted</div>
              </div>
            </div>
          </div>

          {/* Quick Search Panel */}
          <div className="card hero-panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <Droplet size={20} color="#d91e36" fill="#d91e36" />
              <h2 style={{ fontSize: '1.25rem' }}>Quick Donor Lookup</h2>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: '0 0 18px' }}>
              No sign-up required. Enter your city or area to see the nearest verified donors.
            </p>

            <form onSubmit={handleQuickSearch} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field">
                <label htmlFor="hero-location">Your City or Area</label>
                <div style={{ position: 'relative' }}>
                  <MapPin
                    size={16}
                    color="#7a7075"
                    style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    id="hero-location"
                    className="input"
                    style={{ paddingLeft: 36 }}
                    placeholder="e.g. Indiranagar, Bengaluru or Mumbai"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                </div>
                <div className="city-chips">
                  {QUICK_CITIES.map((city) => (
                    <button
                      key={city}
                      type="button"
                      className={`chip ${location === city ? 'active' : ''}`}
                      onClick={() => setLocation(city)}
                    >
                      {city}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label htmlFor="hero-blood-group">Blood Group Needed (Optional)</label>
                <select
                  id="hero-blood-group"
                  className="select"
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                >
                  <option value="">All Blood Groups</option>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }}>
                <span>Find Nearest Donors</span>
                <ArrowRight size={18} />
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="section">
        <div className="container">
          <div className="section-header">
            <span className="badge badge-crimson" style={{ marginBottom: 10 }}>
              Simple Two-Sided Flow
            </span>
            <h2>How redBank Works</h2>
            <p>Designed for emergencies: zero accounts to remember, instant email alerts, and strict donor privacy.</p>
          </div>

          <div className="two-col">
            <div className="card" style={{ padding: 28 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <span className="badge badge-crimson">Scenario 1</span>
                <h3 style={{ fontSize: '1.25rem' }}>You Need Blood</h3>
              </div>
              <div className="step-list">
                <div className="step-item">
                  <span className="step-num">1</span>
                  <div>
                    <strong>Enter Your Location</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                      Search by city, area, or GPS to view the nearest verified donors with their blood group and distance.
                    </div>
                  </div>
                </div>
                <div className="step-item">
                  <span className="step-num">2</span>
                  <div>
                    <strong>Send an Email Request</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                      Click <em>Contact</em> on a donor and share your email & hospital details. Donor contacts stay hidden.
                    </div>
                  </div>
                </div>
                <div className="step-item">
                  <span className="step-num">3</span>
                  <div>
                    <strong>Get Donor Contact on Approval</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                      Once the donor clicks <strong>Yes</strong> in their email, you immediately receive their contact details.
                    </div>
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 22 }}>
                <Link to="/need-blood" className="btn btn-primary">
                  <Search size={16} />
                  <span>Find Blood Donors</span>
                </Link>
              </div>
            </div>

            <div className="card" style={{ padding: 28 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <span className="badge badge-green">Scenario 2</span>
                <h3 style={{ fontSize: '1.25rem' }}>Become a Donor</h3>
              </div>
              <div className="step-list">
                <div className="step-item">
                  <span className="step-num">1</span>
                  <div>
                    <strong>Register & Verify Your Email (OTP)</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                      Enter your name, blood group, location, and email, then verify the 6-digit OTP sent to your inbox.
                    </div>
                  </div>
                </div>
                <div className="step-item">
                  <span className="step-num">2</span>
                  <div>
                    <strong>Your Contact Stays Protected</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                      Requesters only see your name, blood group, area, and distance — never your email or phone number.
                    </div>
                  </div>
                </div>
                <div className="step-item">
                  <span className="step-num">3</span>
                  <div>
                    <strong>Respond When Needed</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                      Receive email alerts when blood is needed nearby and choose <strong>Yes</strong> or <strong>No</strong> in one click.
                    </div>
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 22 }}>
                <Link to="/become-donor" className="btn btn-secondary">
                  <HeartHandshake size={16} />
                  <span>Register as a Donor</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Privacy Guarantee Strip */}
      <section className="section" style={{ paddingTop: 10 }}>
        <div className="container">
          <div
            className="card"
            style={{
              padding: 28,
              background: 'linear-gradient(120deg, #fff5f6 0%, #ffffff 100%)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 20,
            }}
          >
            <div style={{ maxWidth: 660 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--crimson)', fontWeight: 700 }}>
                <Lock size={18} />
                <span>Consent-First Contact Reveal</span>
              </div>
              <h3 style={{ fontSize: '1.35rem', margin: '6px 0 8px' }}>
                No public phone books. Donors stay in control.
              </h3>
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                Until a donor actively confirms they are available to donate, their email address and phone number are
                never returned by the API or shown in the browser.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <span className="badge badge-green">
                <CheckCircle2 size={14} /> Verified Emails Only
              </span>
              <span className="badge badge-crimson">
                <Mail size={14} /> Instant Email Bridge
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
