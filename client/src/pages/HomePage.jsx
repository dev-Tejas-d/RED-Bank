import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, BLOOD_GROUPS } from '../api';

const QUICK_CITIES = ['Bengaluru', 'Mumbai', 'Navi Mumbai', 'New Delhi'];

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
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-dot" /> Zero login • Privacy-first blood network
            </div>
            <h1>
              Connecting
              <br />
              <em>lifesavers,</em>
              <br />
              one drop at a time.
            </h1>
            <p className="hero-lead">
              When every second matters, finding the right blood donor should be simple. redBank connects donors and
              people in need via instant email alerts — keeping donor contacts hidden until they say Yes.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/become-donor">
                Become a donor <span>→</span>
              </Link>
              <Link className="btn btn-text" to="/need-blood">
                I need blood <span>↗</span>
              </Link>
            </div>
            <div className="hero-note">
              <span className="mini-avatars">
                <b>+</b>
                <b>♥</b>
                <b>+</b>
              </span>
              <span>
                Small act. <strong>Big impact.</strong>
              </span>
            </div>
          </div>

          <div className="hero-art">
            <div className="art-blob" />
            <div className="floating-card card-top">
              <span className="float-icon">♥</span>
              <span>
                <strong>Be someone&apos;s hero</strong>
                <small>OTP-verified donors nearby</small>
              </span>
            </div>
            <img className="hero-illustration" src="/assets/hero-donation.svg" alt="Illustration of a person donating blood" />
            <div className="floating-card card-bottom">
              <span className="pulse-icon">⌖</span>
              <span>
                <strong>Privacy protected</strong>
                <small>Contact revealed only on Yes</small>
              </span>
            </div>
            <span className="decor decor-one">✳</span>
            <span className="decor decor-two">✦</span>
          </div>
        </div>

        <div className="hero-bottom container">
          <span>DONATE BLOOD. SHARE HOPE.</span>
          <span className="hero-line" />
          <span>ONE COMMUNITY, MANY LIVES.</span>
        </div>
      </section>

      {/* Quick Feature Strip */}
      <section className="quick-strip" id="about">
        <div className="container quick-grid">
          <div>
            <span className="quick-icon">♥</span>
            <div>
              <strong>Zero login barrier</strong>
              <small>Search or register in seconds</small>
            </div>
          </div>
          <div>
            <span className="quick-icon">⌖</span>
            <div>
              <strong>Location aware</strong>
              <small>Nearest donors sorted by distance</small>
            </div>
          </div>
          <div>
            <span className="quick-icon">🔒</span>
            <div>
              <strong>Consent first</strong>
              <small>Donor email stays hidden until Yes</small>
            </div>
          </div>
        </div>
      </section>

      {/* Find Donor Quick Panel */}
      <section className="section find-section" id="find-donor">
        <div className="container find-grid">
          <div>
            <div className="section-kicker">FIND THE HELP YOU NEED</div>
            <h2>
              Every moment matters.
              <br />
              <em>Let&apos;s find a match.</em>
            </h2>
            <p className="muted">
              Enter your city, area, or use GPS to view verified donors sorted by distance. Send an email alert in one
              click — once the donor accepts, you receive their contact details automatically.
            </p>
          </div>

          <form className="search-panel" onSubmit={handleQuickSearch}>
            <label htmlFor="bloodGroup">Blood group needed (optional)</label>
            <select id="bloodGroup" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
              <option value="">All blood groups</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>

            <label htmlFor="city">Your city or area</label>
            <input
              id="city"
              type="text"
              placeholder="e.g. Navi Mumbai, Bengaluru"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />

            <div className="city-chips" style={{ marginBottom: 18, marginTop: -6 }}>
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

            <button className="btn btn-primary btn-full" type="submit">
              Search donors <span>→</span>
            </button>
            <p className="form-hint">
              No account needed. For life-threatening emergencies, also contact a licensed hospital or blood bank.
            </p>
          </form>
        </div>
      </section>

      {/* How redBank Works */}
      <section className="section steps-section" id="how-it-works">
        <div className="container">
          <div className="section-heading centered">
            <div className="section-kicker">HOW REDBANK WORKS</div>
            <h2>
              Three steps. <em>One powerful impact.</em>
            </h2>
            <p className="muted">Designed for urgent requests with strict donor privacy.</p>
          </div>

          <div className="steps-grid">
            <article className="step-card">
              <span className="step-number">01</span>
              <div className="step-icon">♙</div>
              <h3>Register &amp; verify OTP</h3>
              <p>
                Donors sign up with their blood group, location (or GPS auto-fill), and verify via a 6-digit email OTP.
              </p>
            </article>

            <article className="step-card">
              <span className="step-number">02</span>
              <div className="step-icon">⌖</div>
              <h3>Find nearest donors</h3>
              <p>
                Requesters search by location to see verified nearby donors — while donor emails &amp; phones stay locked.
              </p>
            </article>

            <article className="step-card">
              <span className="step-number">03</span>
              <div className="step-icon">♡</div>
              <h3>Consent reveals contact</h3>
              <p>
                Clicking Contact emails the donor. Only when they reply <strong>Yes</strong> are their contact details shared.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Live Impact Strip */}
      <section className="impact-section" id="impact">
        <div className="container impact-grid">
          <div>
            <div className="section-kicker light">THE POWER OF GIVING</div>
            <h2>
              One donation.
              <br />
              <em>Many possibilities.</em>
            </h2>
            <p>Every verified donor on redBank is ready to receive nearby email alerts without exposing personal contact info.</p>
          </div>

          <div className="impact-stat">
            <strong>{String(stats.verifiedDonors).padStart(2, '0')}</strong>
            <span>
              Verified donors
              <br />
              ready across cities
            </span>
          </div>
          <div className="impact-stat">
            <strong>{String(stats.citiesCovered).padStart(2, '0')}</strong>
            <span>
              Active cities
              <br />
              with nearby matching
            </span>
          </div>
          <div className="impact-stat">
            <strong>{String(stats.livesConnected).padStart(2, '0')}</strong>
            <span>
              Requests accepted
              <br />
              via donor consent
            </span>
          </div>
        </div>
        <div className="impact-disclaimer container">Live metrics from the redBank database.</div>
      </section>

      {/* Bottom CTA */}
      <section className="cta-section">
        <div className="container cta-box">
          <div>
            <div className="section-kicker">YOUR NEXT STEP COULD SAVE A LIFE</div>
            <h2>
              Be the reason someone
              <br />
              gets a <em>second chance.</em>
            </h2>
          </div>
          <Link className="btn btn-primary" to="/become-donor">
            Enroll as a donor <span>→</span>
          </Link>
          <span className="cta-heart">♥</span>
        </div>
      </section>
    </>
  );
}
