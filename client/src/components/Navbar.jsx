import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Droplet, HeartHandshake, Menu, Search, X } from 'lucide-react';

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        {/* Left: Logo */}
        <Link to="/" className="brand-logo" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark" aria-hidden="true">
            <Droplet size={20} fill="currentColor" />
          </span>
          <span>
            red<span className="brand-accent">Bank</span>
          </span>
        </Link>

        {/* Middle: Nav Links */}
        <nav className={`nav-links ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
          <NavLink to="/" end className="nav-link" onClick={() => setMenuOpen(false)}>
            Home
          </NavLink>
          <a href="/#how-it-works" className="nav-link" onClick={() => setMenuOpen(false)}>
            How It Works
          </a>
          <NavLink to="/need-blood" className="nav-link" onClick={() => setMenuOpen(false)}>
            Find Donors
          </NavLink>
          <NavLink to="/track" className="nav-link" onClick={() => setMenuOpen(false)}>
            Track Request
          </NavLink>
        </nav>

        {/* Right: Become a Donor + Need Blood CTA Buttons */}
        <div className="nav-actions">
          <Link to="/become-donor" className="btn btn-secondary">
            <HeartHandshake size={16} />
            <span>Become a Donor</span>
          </Link>
          <Link to="/need-blood" className="btn btn-primary">
            <Search size={16} />
            <span>Need Blood</span>
          </Link>
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Toggle navigation menu"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}
