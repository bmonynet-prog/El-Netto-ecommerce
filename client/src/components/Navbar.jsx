import { useContext } from "react";
import { Link, NavLink } from "react-router-dom";
import { CartContext } from "../context/CartContext";
import { AuthContext } from "../context/AuthContext";

function Navbar() {
  const { itemCount } = useContext(CartContext);
  const { user } = useContext(AuthContext);

  return (
    <header className="site-header">
      <nav className="navbar container" aria-label="Primary navigation">
        <Link className="brand" to="/">
          <span className="brand-mark">E</span>
          <span>El Netto</span>
        </Link>
        <div className="nav-links">
          <NavLink to="/shop">Shop</NavLink>
          <NavLink to="/cart" className="cart-link">
            Cart
            <span className="cart-count" aria-label={`${itemCount} items`}>
              {itemCount}
            </span>
          </NavLink>
          {user ? (
            <>
              {user.role === "admin" && <NavLink to="/admin">Admin</NavLink>}
              <NavLink to="/account">Account</NavLink>
            </>
          ) : (
            <NavLink className="nav-cta" to="/login">
              Login
            </NavLink>
          )}
        </div>
      </nav>
    </header>
  );
}

export default Navbar;
