import { useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import API from "../api";

function Confirmation() {
  const location = useLocation();
  const [confirmation, setConfirmation] = useState(() => {
    if (location.state?.paymentId) return location.state;
    try {
      return JSON.parse(sessionStorage.getItem("orderConfirmation") || "null");
    } catch {
      return null;
    }
  });
  const [error, setError] = useState("");

  useEffect(() => {
    if (!confirmation?.paymentId) return;
    let active = true;
    API.get(`/api/payments/${confirmation.paymentId}`)
      .then(({ data }) => {
        if (active) setConfirmation((current) => ({ ...current, ...data }));
      })
      .catch(() => {
        if (active) setError("Payment status could not be refreshed.");
      });
    return () => {
      active = false;
    };
  }, [confirmation?.paymentId]);

  if (!confirmation?.paymentId) return <Navigate to="/shop" replace />;
  const message = confirmation.status === "paid"
    ? "Your payment has been verified."
    : confirmation.status === "cancelled" || confirmation.orderStatus === "cancelled"
      ? "This order has been cancelled."
      : confirmation.status === "failed"
        ? "The payment was not successful. Contact the store for assistance."
        : confirmation.status === "expired"
          ? "This payment request has expired."
          : confirmation.method === "cash_on_delivery"
            ? "Pay the delivery person when your order arrives."
            : "Your payment receipt was submitted and is awaiting verification.";

  return (
    <main className="page container confirmation-page">
      <div className="confirmation-card">
        <span className="confirmation-mark">✓</span>
        <p className="eyebrow">Order confirmation</p>
        <h1>Order received</h1>
        <p>{message}</p>
        <p>Your reference code is <strong>{confirmation.reference}</strong>.</p>
        <p>Payment status: <strong>{confirmation.status || "pending"}</strong></p>
        {confirmation.instructions && <p>{confirmation.instructions}</p>}
        {confirmation.qrImageUrl && <img className="confirmation-qr" src={confirmation.qrImageUrl} alt="Configured KHQR payment code" />}
        {error && <p role="alert">{error}</p>}
        <Link className="primary-btn" to="/shop">Continue Shopping</Link>
      </div>
    </main>
  );
}

export default Confirmation;
