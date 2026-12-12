import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Crosshair,
  Lock,
  Mail,
  MapPin,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api, BLOOD_GROUPS } from '../api';

const QUICK_CITIES = ['Bengaluru', 'Mumbai', 'Navi Mumbai', 'New Delhi'];

export function NeedBloodPage() {
  const [searchParams] = useSearchParams();
  const [location, setLocation] = useState(searchParams.get('location') || '');
  const [coords, setCoords] = useState({ lat: '', lng: '' });
  const [bloodGroup, setBloodGroup] = useState(searchParams.get('bloodGroup') || '');
  const [compatible, setCompatible] = useState(true);
  const [radiusKm, setRadiusKm] = useState('50');

  const [donors, setDonors] = useState([]);
  const [searchCenter, setSearchCenter] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [locating, setLocating] = useState(false);

  // Contact modal state
  const [selectedDonor, setSelectedDonor] = useState(null);
  const [requestResult, setRequestResult] = useState(null);

  async function fetchDonors(overrides = {}) {
    setLoading(true);
    setError('');
    try {
      const data = await api.getNearbyDonors({
        location: overrides.location ?? location,
        lat: overrides.lat ?? coords.lat,
        lng: overrides.lng ?? coords.lng,
        bloodGroup: overrides.bloodGroup ?? bloodGroup,
        compatible: overrides.compatible ?? compatible,
        radiusKm: overrides.radiusKm ?? radiusKm,
      });
      setDonors(data.donors || []);
      setSearchCenter(data.searchCenter || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDonors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. Please type your city instead.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextCoords = {
          lat: pos.coords.latitude.toFixed(5),
          lng: pos.coords.longitude.toFixed(5),
        };
        setCoords(nextCoords);
        setLocation('Current GPS Location');
        setLocating(false);
        fetchDonors({ location: 'Current GPS Location', ...nextCoords });
      },
      () => {
        setLocating(false);
        setError('Unable to access your GPS location. Please enter your city or area name.');
      }
    );
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    const isGpsText = location === 'Current GPS Location' && coords.lat && coords.lng;
    const nextCoords = isGpsText ? coords : { lat: '', lng: '' };
    if (!isGpsText) {
      setCoords(nextCoords);
    }
    fetchDonors({ location, ...nextCoords, bloodGroup, compatible, radiusKm });
  }

  function handleQuickCity(city) {
    setLocation(city);
    setCoords({ lat: '', lng: '' });
    fetchDonors({ location: city, lat: '', lng: '' });
  }

  return (
    <div className="page-shell">
      <div className="container">
        <div style={{ marginBottom: 24 }}>
          <div className="section-kicker">NEED BLOOD • NO LOGIN REQUIRED</div>
          <h1 className="page-title">
            Find nearest <em>verified donors</em>
          </h1>
          <p className="muted" style={{ maxWidth: 660, margin: 0 }}>
            Enter your location to see nearby donors sorted by distance. Donor contact details stay locked until the
            donor accepts your email request.
          </p>
        </div>

        {/* Search Filters */}
        <form onSubmit={handleSearchSubmit} className="card search-bar-card">
          <div className="search-controls">
            <div className="field">
              <label htmlFor="search-location">Your Location (City or Area)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="search-location"
                  placeholder="e.g. Navi Mumbai, Bengaluru, Panvel..."
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    setCoords({ lat: '', lng: '' });
                  }}
                />
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={handleUseMyLocation}
                  disabled={locating}
                  title="Use my current GPS location"
                  style={{ height: 48, flexShrink: 0 }}
                >
                  <Crosshair size={16} />
                  <span>{locating ? 'Locating...' : 'GPS'}</span>
                </button>
              </div>
            </div>

            <div className="field">
              <label htmlFor="search-blood-group">Blood Group Needed</label>
              <select
                id="search-blood-group"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
              >
                <option value="">Any Blood Group</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="search-radius">Max Radius</label>
              <select
                id="search-radius"
                value={radiusKm}
                onChange={(e) => setRadiusKm(e.target.value)}
              >
                <option value="15">Within 15 km</option>
                <option value="50">Within 50 km</option>
                <option value="200">Within 200 km</option>
                <option value="5000">All Cities</option>
              </select>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ height: 48 }}>
              <Search size={16} />
              <span>{loading ? 'Searching...' : 'Search'}</span>
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              marginTop: 16,
              paddingTop: 14,
              borderTop: '1px solid #f0f0f1',
            }}
          >
            <div className="city-chips">
              <span style={{ fontSize: 12, color: 'var(--muted)', alignSelf: 'center', fontWeight: 600 }}>
                Quick cities:
              </span>
              {QUICK_CITIES.map((city) => (
                <button
                  key={city}
                  type="button"
                  className={`chip ${location === city ? 'active' : ''}`}
                  onClick={() => handleQuickCity(city)}
                >
                  {city}
                </button>
              ))}
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={compatible}
                onChange={(e) => setCompatible(e.target.checked)}
                style={{ accentColor: 'var(--red)' }}
              />
              <span>Include medically compatible donor blood groups</span>
            </label>
          </div>
        </form>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 20 }}>
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      )}

      {requestResult && (
        <div className="alert alert-success" style={{ marginBottom: 22, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Email sent to {requestResult.request.donor?.name}!</strong>
              <div style={{ fontSize: '0.88rem', marginTop: 2 }}>
                {requestResult.message} Bookmark your live tracking page to see as soon as they accept.
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Link
              to={`/track?email=${encodeURIComponent(requestResult.request.requesterEmail || '')}`}
              className="btn btn-sm btn-success"
            >
              Track Requests (OTP)
            </Link>
            {requestResult.demoRespondUrl && (
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => window.dispatchEvent(new Event('redbank:refresh-outbox'))}
              >
                Check Demo Outbox
              </button>
            )}
          </div>
        </div>
      )}

      {/* Result header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 14,
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ fontWeight: 600 }}>
          {loading
            ? 'Searching nearest donors...'
            : `${donors.length} verified donor${donors.length === 1 ? '' : 's'} found`}
          {searchCenter?.label ? ` near ${searchCenter.label}` : ''}
        </div>
        <div style={{ fontSize: 13, color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Lock size={14} /> Donor emails are hidden until they accept your request
        </div>
      </div>

      {/* Donor Cards */}
      {!loading && donors.length === 0 ? (
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <h3 style={{ margin: '0 0 8px' }}>No matching donors in this radius</h3>
          <p className="muted" style={{ maxWidth: 480, margin: '0 auto 18px' }}>
            Try widening your radius to 200 km / All Cities, enabling compatible blood groups, or searching another city.
          </p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setRadiusKm('5000');
              setCompatible(true);
              fetchDonors({ radiusKm: '5000', compatible: true });
            }}
          >
            Show All Verified Donors
          </button>
        </div>
      ) : (
        <div className="donor-grid">
          {donors.map((donor) => (
            <article key={donor.id} className="card donor-card">
              <div className="donor-card-top">
                <div className="donor-identity">
                  <div className="blood-pill">{donor.bloodGroup}</div>
                  <div className="donor-meta">
                    <h3 className="donor-name">{donor.name}</h3>
                    <div className="donor-location">
                      <MapPin size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{donor.area ? `${donor.area}, ${donor.city}` : donor.city}</span>
                    </div>
                  </div>
                </div>
                {donor.distanceKm !== null && (
                  <span className="badge badge-crimson">{donor.distanceKm} km away</span>
                )}
              </div>

              <div className="donor-card-bottom">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <span className="badge badge-green">
                    <ShieldCheck size={13} /> Verified Donor
                  </span>
                  <span
                    className={`badge ${donor.availabilityStatus === 'available' ? 'badge-green' : 'badge-amber'}`}
                  >
                    <Clock size={13} /> {donor.availabilityStatus === 'available' ? 'Available Now' : 'Busy / Check'}
                  </span>
                  {donor.totalDonations > 0 && (
                    <span className="badge badge-crimson">
                      ★ {donor.tier} ({donor.totalDonations})
                    </span>
                  )}
                </div>

                <div className="privacy-box">
                  <Lock size={15} style={{ flexShrink: 0 }} />
                  <span>Contact details hidden until donor accepts your email request</span>
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  onClick={() => setSelectedDonor(donor)}
                >
                  <Mail size={16} />
                  <span>Contact Donor via Email</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {selectedDonor && (
        <ContactDonorModal
          donor={selectedDonor}
          defaultBloodGroup={bloodGroup || selectedDonor.bloodGroup}
          defaultLocation={location && location !== 'Current GPS Location' ? location : selectedDonor.city}
          onClose={() => setSelectedDonor(null)}
          onSuccess={(result) => {
            setRequestResult(result);
            setSelectedDonor(null);
            window.dispatchEvent(new Event('redbank:refresh-outbox'));
          }}
        />
      )}
      </div>
    </div>
  );
}

function ContactDonorModal({ donor, defaultBloodGroup, defaultLocation, onClose, onSuccess }) {
  const [form, setForm] = useState({
    requesterName: '',
    requesterEmail: '',
    requesterPhone: '',
    bloodGroupNeeded: defaultBloodGroup || donor.bloodGroup,
    unitsNeeded: 1,
    urgency: 'urgent',
    hospitalOrLocation: defaultLocation || '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const result = await api.createBloodRequest({
        donorId: donor.id,
        ...form,
      });
      onSuccess(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Contact Donor">
      <div className="modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
          <div>
            <span className="badge badge-crimson" style={{ marginBottom: 6 }}>
              {donor.bloodGroup} Donor • {donor.area ? `${donor.area}, ${donor.city}` : donor.city}
            </span>
            <h2 style={{ fontSize: '1.3rem' }}>Send Request to {donor.name}</h2>
          </div>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <div className="alert alert-info" style={{ marginBottom: 16 }}>
          <Lock size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <span style={{ fontSize: '0.85rem' }}>
            Your details will be emailed to <strong>{donor.name}</strong>. If they click <strong>Yes</strong>, you will
            receive their email & contact details automatically.
          </span>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 14 }}>
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="req-name">
                Your Name <b>*</b>
              </label>
              <input
                id="req-name"
                required
                placeholder="e.g. Riya Patel"
                value={form.requesterName}
                onChange={(e) => setForm({ ...form, requesterName: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="req-email">
                Your Email <b>*</b> (for donor reply)
              </label>
              <input
                id="req-email"
                type="email"
                required
                placeholder="you@example.com"
                value={form.requesterEmail}
                onChange={(e) => setForm({ ...form, requesterEmail: e.target.value })}
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="req-phone">Your Phone (Optional)</label>
              <input
                id="req-phone"
                placeholder="+91 98..."
                value={form.requesterPhone}
                onChange={(e) => setForm({ ...form, requesterPhone: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="req-blood">
                Blood Group Needed <b>*</b>
              </label>
              <select
                id="req-blood"
                value={form.bloodGroupNeeded}
                onChange={(e) => setForm({ ...form, bloodGroupNeeded: e.target.value })}
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="req-urgency">Urgency</label>
              <select
                id="req-urgency"
                value={form.urgency}
                onChange={(e) => setForm({ ...form, urgency: e.target.value })}
              >
                <option value="critical">Critical (Immediate)</option>
                <option value="urgent">Urgent (Within 24h)</option>
                <option value="standard">Standard (Scheduled)</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="req-units">Units Needed</label>
              <input
                id="req-units"
                type="number"
                min={1}
                max={10}
                value={form.unitsNeeded}
                onChange={(e) => setForm({ ...form, unitsNeeded: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="req-hospital">
              Hospital / Location <b>*</b>
            </label>
            <input
              id="req-hospital"
              required
              placeholder="e.g. Manipal Hospital, Old Airport Road"
              value={form.hospitalOrLocation}
              onChange={(e) => setForm({ ...form, hospitalOrLocation: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="req-msg">Note for Donor (Optional)</label>
            <textarea
              id="req-msg"
              rows={2}
              placeholder="Any helpful timing or ward details..."
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Send size={16} />
              <span>{submitting ? 'Sending Email...' : 'Send Email Request'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
