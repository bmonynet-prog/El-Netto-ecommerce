import { useState } from "react";
import { Link } from "react-router-dom";
import API from "../api";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const { data } = await API.post("/api/auth/forgot-password", { email });
      setMessage(data.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not request a password reset. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page container">
      <form className="auth-form" onSubmit={handleSubmit}>
        <p className="eyebrow">Account recovery</p>
        <h1>Forgot password?</h1>
        <p>Enter your account email and we’ll send a reset link if it exists.</p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {message && <p className="auth-success" role="status">{message}</p>}
        <label>
          Email address
          <input
            required
            type="email"
            autoComplete="email"
            maxLength="254"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? "Sending request..." : "Send reset link"}
        </button>
        <p className="auth-links"><Link to="/login">Back to sign in</Link></p>
      </form>
    </main>
  );
}

export default ForgotPassword;
