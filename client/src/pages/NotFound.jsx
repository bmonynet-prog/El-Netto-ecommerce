import { Link } from "react-router-dom";

function NotFound() {
  return (
    <main className="page container empty-state">
      <p className="eyebrow">404</p>
      <h1>Page not found</h1>
      <Link className="primary-btn" to="/">Return home</Link>
    </main>
  );
}

export default NotFound;
