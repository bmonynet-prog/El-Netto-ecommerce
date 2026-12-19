import { useContext, useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { CartContext } from "../context/CartContext";
import API from "../api";

function Payment() {
  const { cart, total, clearCart } = useContext(CartContext);
  const location = useLocation();
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [methods, setMethods] = useState([]);
  const [methodsLoading, setMethodsLoading] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [order, setOrder] = useState(null);
  const [instructions, setInstructions] = useState("");
  const [qrImageUrl, setQrImageUrl] = useState("");
  const pendingCheckout = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("pendingCheckout") || "{}");
    } catch {
      return {};
    }
  })();
  const shipping = location.state?.shipping || pendingCheckout.shipping;
  const idempotencyKey = location.state?.idempotencyKey || pendingCheckout.idempotencyKey;

  useEffect(() => {
    let active = true;
    API.get("/api/payments/methods")
      .then(({ data }) => {
        if (!active) return;
        setMethods(data);
        setPaymentMethod(data[0]?.id || "");
      })
      .catch(() => {
        if (active) setError("Payment methods could not be loaded. Please try again.");
      })
      .finally(() => {
        if (active) setMethodsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const submitPayment = async (event) => {
    event.preventDefault();
    if (!paymentMethod || (paymentMethod === "khqr_manual" && !file)) return;
    setError("");
    setSubmitting(true);

    try {
      const { data: createdOrder } = await API.post("/api/orders", {
        items: cart.map((item) => ({
          productId: item._id || item.id,
          quantity: item.quantity,
        })),
        shipping,
        idempotencyKey,
      });
      setOrder(createdOrder);

      let paymentResponse;
      if (paymentMethod === "khqr_manual") {
        const formData = new FormData();
        formData.append("orderId", createdOrder.orderId);
        formData.append("method", paymentMethod);
        formData.append("paymentProof", file);
        paymentResponse = await API.post("/api/payments", formData);
      } else {
        paymentResponse = await API.post("/api/payments", {
          orderId: createdOrder.orderId,
          method: paymentMethod,
        });
      }

      setInstructions(paymentResponse.data.instructions || "");
      setQrImageUrl(paymentResponse.data.qrImageUrl || "");
      clearCart();
      sessionStorage.removeItem("pendingCheckout");
      const confirmation = {
        reference: paymentResponse.data.reference,
        status: paymentResponse.data.status,
        method: paymentResponse.data.method,
        paymentId: paymentResponse.data.paymentId,
        instructions: paymentResponse.data.instructions,
        qrImageUrl: paymentResponse.data.qrImageUrl,
      };
      sessionStorage.setItem("orderConfirmation", JSON.stringify(confirmation));
      navigate("/confirmation", {
        state: confirmation,
      });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not submit your order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!shipping || !idempotencyKey) return <Navigate to="/checkout" replace />;

  return (
    <main className="page container payment-page">
      <div className="page-heading">
        <p className="eyebrow">Payment</p>
        <h1>Complete your order</h1>
      </div>
      <form className="payment-card" onSubmit={submitPayment}>
        <div className="payment-details">
          <p><span>Order total</span><strong>${Number(order?.total ?? total).toFixed(2)}</strong></p>
          {order && <p><span>Order reference</span><strong>{order.reference}</strong></p>}
        </div>
        {methodsLoading ? <p role="status">Loading payment methods...</p> : (
          <fieldset className="payment-methods">
            <legend>Choose a payment method</legend>
            {methods.map((method) => (
              <label key={method.id}>
                <input
                  type="radio"
                  name="paymentMethod"
                  value={method.id}
                  checked={paymentMethod === method.id}
                  onChange={() => {
                    setPaymentMethod(method.id);
                    setFile(null);
                    setInstructions(method.instructions);
                    setQrImageUrl(method.qrImageUrl || "");
                  }}
                />
                <span>{method.label}</span>
              </label>
            ))}
          </fieldset>
        )}
        {paymentMethod === "khqr_manual" && (
          <>
            {qrImageUrl && <img src={qrImageUrl} alt="Configured KHQR payment code" />}
            {instructions && <p className="payment-instructions">{instructions}</p>}
            <label>
              Payment receipt
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(event) => setFile(event.target.files?.[0] || null)}
                required
              />
            </label>
          </>
        )}
        {paymentMethod === "cash_on_delivery" && (
          <p className="payment-instructions">
            Pay the delivery person when your order arrives. The order will remain pending until payment is received.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary-btn" type="submit" disabled={submitting || methodsLoading || !paymentMethod || (paymentMethod === "khqr_manual" && !file)}>
          {submitting ? "Processing..." : paymentMethod === "cash_on_delivery" ? "Place Order" : "Submit Payment Proof"}
        </button>
      </form>
    </main>
  );
}

export default Payment;
