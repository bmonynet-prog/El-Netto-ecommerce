import { useContext } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { CartContext } from "../context/CartContext";
import { AuthContext } from "../context/AuthContext";

function CartRouteGuard({ children }) {
  const { cart } = useContext(CartContext);
  const { user, loading } = useContext(AuthContext);
  const location = useLocation();

  if (loading) return <main className="page container" role="status">Checking your account...</main>;
  if (!cart.length) return <Navigate to="/shop" replace />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export default CartRouteGuard;
