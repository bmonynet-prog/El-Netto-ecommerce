import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import API from "../api";

const passwordStrength =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,128}$/;

function ResetPassword() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({ password: "", confirmPassword: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const token = searchParams.get("token") || "";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!token) {
      setError("This reset link is invalid or expired. Request a new one.");
      return;
    }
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
      const { data } = await API.post("/api/auth/reset-password", {
        token,
        ...form,
      });
      navigate("/login", { replace: true, state: { success: data.message } });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not reset the password. Request a new link and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page container">
      <form className="auth-form" onSubmit={handleSubmit}>
        <p className="eyebrow">Account recovery</p>
        <h1>Choose a new password</h1>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <label>
          New password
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
          <small>Use at least 10 characters with upper/lowercase, a number, and a symbol.</small>
        </label>
        <label>
          Confirm new password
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
        <button type="submit" disabled={loading || !token}>
          {loading ? "Saving password..." : "Reset password"}
        </button>
        <p className="auth-links"><Link to="/forgot-password">Request another link</Link></p>
      </form>
    </main>
  );
}

export default ResetPassword;
