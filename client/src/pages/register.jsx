import { useState } from "react";
import { Link } from "react-router-dom";
import API from "../api";

const passwordStrength =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,128}$/;

function Register() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!passwordStrength.test(form.password)) {
      setError(
        "Use at least 10 characters with uppercase and lowercase letters, a number, and a symbol.",
      );
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await API.post("/api/auth/register", form);
      setSuccess("Account created. You can now sign in.");
      setForm({
        name: "",
        email: "",
        phone: "",
        password: "",
        confirmPassword: "",
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Registration failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page container">
      <form className="auth-form" onSubmit={handleSubmit}>
        <p className="eyebrow">Join El Netto</p>
        <h1>Create your account</h1>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {success && <p className="auth-success" role="status">{success}</p>}
        <label>
          Full name
          <input
            required
            autoComplete="name"
            maxLength="160"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
        </label>
        <label>
          Email address
          <input
            required
            type="email"
            autoComplete="email"
            maxLength="254"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
        </label>
        <label>
          Phone number
          <input
            required
            type="tel"
            autoComplete="tel"
            maxLength="40"
            pattern="^\+?[0-9\s\x28\x29\.\x2D]{7,40}$"
            title="Enter a valid phone number."
            value={form.phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
          />
        </label>
        <label>
          Password
          <span className="auth-password-field">
            <input
              required
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength="10"
              maxLength="128"
              value={form.password}
              onChange={(event) =>
                setForm({ ...form, password: event.target.value })
              }
            />
            <button
              type="button"
              className="auth-toggle"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((visible) => !visible)}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </span>
          <small>At least 10 characters, including upper/lowercase, a number, and a symbol.</small>
        </label>
        <label>
          Confirm password
          <input
            required
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            minLength="10"
            maxLength="128"
            value={form.confirmPassword}
            onChange={(event) =>
              setForm({ ...form, confirmPassword: event.target.value })
            }
          />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? "Creating account..." : "Create account"}
        </button>
        <p className="auth-links">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </main>
  );
}

export default Register;
