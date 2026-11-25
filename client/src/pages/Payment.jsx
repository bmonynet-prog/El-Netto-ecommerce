import { useContext, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CartContext } from "../context/CartContext";

function Payment() {
  const { total, clearCart } = useContext(CartContext);
  const location = useLocation();
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const reference = `ELN-${Date.now().toString().slice(-8)}`;

  const submitPayment = (event) => {
    event.preventDefault();
    if (!file) return;
    clearCart();
    navigate("/confirmation", {
      state: {
        reference,
        shipping: location.state?.shipping,
      },
    });
  };

  return (
    <main className="page container payment-page">
      <div className="page-heading">
        <p className="eyebrow">Payment</p>
        <h1>Complete your order</h1>
      </div>
      <form className="payment-card" onSubmit={submitPayment}>
        <img src="/bank-qr.png" alt="Bank QR code" />
        <div className="payment-details">
          <p><span>Order total</span><strong>${total}</strong></p>
          <p><span>Reference code</span><strong>{reference}</strong></p>
        </div>
        <label>
          Payment proof
          <input
            type="file"
            accept="image/*,.pdf"
            onChange={(event) => setFile(event.target.files[0])}
            required
          />
        </label>
        <button className="primary-btn" type="submit">Submit Payment</button>
      </form>
    </main>
  );
}

export default Payment;
