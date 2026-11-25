import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner container">
        <Link className="brand" to="/">
          <span className="brand-mark">E</span>
          <span>El Netto</span>
        </Link>
        <p>Simple essentials, thoughtfully selected.</p>
        <p>&copy; {new Date().getFullYear()} El Netto</p>
      </div>
    </footer>
  );
}

export default Footer;
