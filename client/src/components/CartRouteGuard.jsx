import { useContext } from "react";
import { Navigate } from "react-router-dom";
import { CartContext } from "../context/CartContext";

function CartRouteGuard({ children }) {
  const { cart } = useContext(CartContext);
  return cart.length ? children : <Navigate to="/shop" replace />;
}

export default CartRouteGuard;
