import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CartContext } from "../context/CartContext";

function Checkout() {
  const { cart, total } = useContext(CartContext);
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [shipping, setShipping] = useState({
    fullName: "",
    email: "",
    phone: "",
    address: "",
    city: "",
  });

  const handleChange = (event) => {
    setShipping({ ...shipping, [event.target.name]: event.target.value });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const idempotencyKey = crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem("pendingCheckout", JSON.stringify({ shipping, idempotencyKey }));
    setSubmitting(true);
    navigate("/payment", { state: { shipping, idempotencyKey } });
  };

  return (
    <main className="page container checkout-page">
      <div className="page-heading">
        <p className="eyebrow">Checkout</p>
        <h1>Shipping details</h1>
      </div>
      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={handleSubmit}>
          <label>
            Full name
            <input name="fullName" value={shipping.fullName} onChange={handleChange} required />
          </label>
          <label>
            Email
            <input name="email" type="email" value={shipping.email} onChange={handleChange} required />
          </label>
          <label>
            Phone
            <input name="phone" value={shipping.phone} onChange={handleChange} required />
          </label>
          <label>
            Address
            <input name="address" value={shipping.address} onChange={handleChange} required />
          </label>
          <label>
            City
            <input name="city" value={shipping.city} onChange={handleChange} required />
          </label>
          <button className="primary-btn" type="submit" disabled={submitting}>
            {submitting ? "Continuing..." : "Continue to Payment"}
          </button>
        </form>
        <aside className="order-summary">
          <h2>Order summary</h2>
          {cart.map((item) => (
            <div className="summary-row" key={item.id}>
              <span>{item.name} x {item.quantity}</span>
              <strong>${((item.finalPrice ?? item.price) * item.quantity).toFixed(2)}</strong>
            </div>
          ))}
          <div className="summary-total">
            <span>Total</span>
            <strong>${total}</strong>
          </div>
        </aside>
      </div>
    </main>
  );
}

export default Checkout;
