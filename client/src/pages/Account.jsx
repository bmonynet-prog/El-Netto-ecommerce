import { useContext } from "react";
import { Navigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";

function Account() {
  const { user, logout } = useContext(AuthContext);
  if (!user) return <Navigate to="/login" replace />;

  return (
    <main className="page container">
      <div className="page-heading">
        <p className="eyebrow">Account</p>
        <h1>Your account</h1>
      </div>
      <button className="secondary-btn" type="button" onClick={logout}>Logout</button>
    </main>
  );
}

export default Account;
