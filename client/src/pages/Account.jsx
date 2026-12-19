import { useContext, useState } from "react";
import { Navigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";

function Account() {
  const { user, logout } = useContext(AuthContext);
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  if (!user) return <Navigate to="/login" replace />;

  const handleLogout = async () => {
    setLogoutError("");
    setLoggingOut(true);
    try {
      await logout();
    } catch (error) {
      setLogoutError(error.response?.data?.message || "Could not end the session.");
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <main className="page container">
      <div className="page-heading">
        <p className="eyebrow">Account</p>
        <h1>Your account</h1>
        <p>{user.name} · {user.email}</p>
        {user.phone && <p>{user.phone}</p>}
      </div>
      {logoutError && <p className="auth-error" role="alert">{logoutError}</p>}
      <button className="secondary-btn" type="button" disabled={loggingOut} onClick={handleLogout}>
        {loggingOut ? "Signing out..." : "Logout"}
      </button>
    </main>
  );
}

export default Account;
