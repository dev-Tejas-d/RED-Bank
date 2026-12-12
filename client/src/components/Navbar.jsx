import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <div className="topbar">
        <div className="container topbar-inner">
          <span>♥ Every donation can save a life</span>
          <span className="topbar-right">A community of lifesavers, connected.</span>
        </div>
      </div>

      <header className="site-header">
        <div className="container nav-wrap">
          {/* Left: Teardrop Brand Logo */}
          <Link to="/" className="brand" aria-label="redBank home" onClick={() => setMenuOpen(false)}>
            <span className="brand-mark" aria-hidden="true">
              <span>✦</span>
            </span>
            <span>
              red<span>Bank</span>
            </span>
          </Link>

          {/* Middle: Nav Links */}
          <nav className={`main-nav ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
            <NavLink to="/" end onClick={() => setMenuOpen(false)}>
              Home
            </NavLink>
            <a href="/#how-it-works" onClick={() => setMenuOpen(false)}>
              How it works
            </a>
            <NavLink to="/need-blood" onClick={() => setMenuOpen(false)}>
              Find Donors
            </NavLink>
            <NavLink to="/track" onClick={() => setMenuOpen(false)}>
              Track Request
            </NavLink>
            <NavLink to="/rewards" onClick={() => setMenuOpen(false)}>
              Rewards
            </NavLink>
          </nav>

          {/* Right: Become a Donor + Need Blood CTA Buttons */}
          <div className="nav-actions">
            <Link to="/become-donor" className="btn btn-outline" onClick={() => setMenuOpen(false)}>
              Become a Donor
            </Link>
            <Link to="/need-blood" className="btn btn-primary" onClick={() => setMenuOpen(false)}>
              Need Blood <span>↗</span>
            </Link>
            <button
              type="button"
              className="menu-toggle"
              aria-label="Toggle navigation"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
