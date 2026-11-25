import { Link, useLocation } from "react-router-dom";

function Confirmation() {
  const location = useLocation();
  const reference = location.state?.reference || "Pending";

  return (
    <main className="page container confirmation-page">
      <div className="confirmation-card">
        <span className="confirmation-mark">✓</span>
        <p className="eyebrow">Order confirmation</p>
        <h1>Payment submitted</h1>
        <p>Your reference code is <strong>{reference}</strong>.</p>
        <Link className="primary-btn" to="/shop">Continue Shopping</Link>
      </div>
    </main>
  );
}

export default Confirmation;
