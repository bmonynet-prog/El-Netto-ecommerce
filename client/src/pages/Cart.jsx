import { useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CartContext } from "../context/CartContext";

function Cart() {
  const { cart, total, updateQuantity, removeFromCart } = useContext(CartContext);
  const navigate = useNavigate();

  if (!cart.length) {
    return (
      <main className="page container empty-state">
        <p className="eyebrow">Cart</p>
        <h1>Your cart is empty</h1>
        <Link className="primary-btn" to="/shop">Browse products</Link>
      </main>
    );
  }

  return (
    <main className="page container">
      <div className="page-heading">
        <p className="eyebrow">Cart</p>
        <h1>Your cart</h1>
      </div>
      <div className="cart-layout">
        <div className="cart-items">
          {cart.map((item) => (
            <article className="cart-item" key={item.id}>
              <div className="cart-art" style={{ "--accent": item.accent }}>
                <span />
              </div>
              <div className="cart-item-info">
                <p>{item.category}</p>
                <h2>{item.name}</h2>
                <strong>${item.price}</strong>
              </div>
              <div className="quantity-control">
                <button type="button" onClick={() => updateQuantity(item.id, item.quantity - 1)} aria-label={`Decrease ${item.name} quantity`}>-</button>
                <span>{item.quantity}</span>
                <button type="button" onClick={() => updateQuantity(item.id, item.quantity + 1)} aria-label={`Increase ${item.name} quantity`}>+</button>
              </div>
              <button className="remove-btn" type="button" onClick={() => removeFromCart(item.id)}>
                Remove
              </button>
            </article>
          ))}
        </div>
        <aside className="order-summary">
          <h2>Cart summary</h2>
          <div className="summary-total">
            <span>Total</span>
            <strong>${total}</strong>
          </div>
          <button className="primary-btn" type="button" onClick={() => navigate("/checkout")}>
            Continue to Checkout
          </button>
          <Link className="secondary-btn text-center" to="/shop">Continue Shopping</Link>
        </aside>
      </div>
    </main>
  );
}

export default Cart;
