import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="site-footer" id="contact">
      <div className="container footer-grid">
        <div>
          <Link className="brand footer-brand" to="/">
            <span className="brand-mark" aria-hidden="true">
              <span>✦</span>
            </span>
            <span>
              red<span>Bank</span>
            </span>
          </Link>
          <p>
            Bringing people together
            <br />
            through the power of giving — with
            <br />
            privacy-first donor consent.
          </p>
        </div>

        <div>
          <strong>Explore</strong>
          <a href="/#about">About us</a>
          <a href="/#how-it-works">How it works</a>
          <a href="/#impact">Our impact</a>
        </div>

        <div>
          <strong>Get involved</strong>
          <Link to="/become-donor">Become a donor</Link>
          <Link to="/need-blood">Need blood</Link>
          <Link to="/track">Track request</Link>
          <Link to="/rewards">Donor rewards</Link>
        </div>

        <div className="footer-note">
          A drop of kindness
          <br />
          can create a wave of hope. <span>♥</span>
        </div>
      </div>

      <div className="container copyright">
        <span>© 2026 redBank. Privacy-first MERN blood network.</span>
        <span>Donor contact stays hidden until consent.</span>
      </div>
    </footer>
  );
}
