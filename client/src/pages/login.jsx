import { useContext, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";

function Login({ adminMode = false }) {
  const [form, setForm] = useState({
    email: "",
    password: "",
    rememberMe: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(form, { adminOnly: adminMode });
      const from = location.state?.from;
      const destination =
        typeof from === "string" ? from : from?.pathname;
      navigate(destination || (user.role === "admin" ? "/admin" : "/"), {
        replace: true,
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Login failed. Please check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page container">
      <form className="auth-form" onSubmit={handleSubmit}>
        <p className="eyebrow">{adminMode ? "Store management" : "Welcome back"}</p>
        <h1>{adminMode ? "Administrator login" : "Sign in"}</h1>
        {location.state?.success && (
          <p className="auth-success" role="status">{location.state.success}</p>
        )}
        {error && <p className="auth-error" role="alert">{error}</p>}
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
          Password
          <span className="auth-password-field">
            <input
              required
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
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
        </label>
        <label className="auth-checkbox">
          <input
            type="checkbox"
            checked={form.rememberMe}
            onChange={(event) =>
              setForm({ ...form, rememberMe: event.target.checked })
            }
          />
          Remember me on this device
        </label>
        <button type="submit" disabled={loading}>
          {loading ? "Signing in..." : adminMode ? "Sign in as admin" : "Sign in"}
        </button>
        {!adminMode && (
          <div className="auth-links">
            <Link to="/forgot-password">Forgot password?</Link>
            <span>
              New to El Netto? <Link to="/register">Create an account</Link>
            </span>
            <span>
              Administrator? <Link to="/admin/login">Admin login</Link>
            </span>
          </div>
        )}
        {adminMode && (
          <p className="auth-links">
            <Link to="/login">Customer login</Link>
          </p>
        )}
      </form>
    </main>
  );
}

export default Login;
