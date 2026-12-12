import { Droplet, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="footer">
      <div
        className="container"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Droplet size={18} color="#d91e36" fill="#d91e36" />
          <strong>redBank</strong>
          <span>• Privacy-first blood donor matching without login barriers.</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={16} color="#15803d" />
            Donor contact stays hidden until consent
          </span>
          <Link to="/need-blood" style={{ color: '#d91e36', fontWeight: 600 }}>
            Need Blood
          </Link>
          <Link to="/become-donor" style={{ color: '#d91e36', fontWeight: 600 }}>
            Become a Donor
          </Link>
        </div>
      </div>
    </footer>
  );
}
