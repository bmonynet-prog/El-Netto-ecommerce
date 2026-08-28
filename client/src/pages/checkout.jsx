import { useState } from "react";
import API from "../api";

function Checkout() {
  const [file, setFile] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      alert("Please select a payment proof file.");
      return;
    }

    const formData = new FormData();
    formData.append("paymentProof", file);

    try {
      await API.post("/api/orders", formData);
      alert("Order submitted!");
      setFile(null);
    } catch (error) {
      const message =
        error.response?.data?.message || "Failed to submit order. Please login first.";
      alert(message);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <h2>Checkout</h2>
      <img src="/bank-qr.png" width="200" alt="QR Code" />
      <input type="file" onChange={(e) => setFile(e.target.files[0])} />
      <button type="submit">Submit Payment</button>
    </form>
  );
}

export default Checkout;
