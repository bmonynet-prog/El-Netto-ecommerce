import { useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CartContext } from "../context/CartContext";

function ProductCard({ product }) {
  const { addToCart } = useContext(CartContext);
  const navigate = useNavigate();

  const buyNow = () => {
    addToCart(product);
    navigate("/cart");
  };

  return (
    <article className="product-card">
      <Link
        className="product-art"
        to={`/shop/${product.id}`}
        style={{ "--accent": product.accent }}
        aria-label={`View ${product.name}`}
      >
        <span />
      </Link>
      <div className="product-info">
        <p className="product-category">{product.category}</p>
        <h3>
          <Link to={`/shop/${product.id}`}>{product.name}</Link>
        </h3>
        <strong>${product.price}</strong>
      </div>
      <div className="product-actions">
        <button type="button" className="secondary-btn" onClick={() => addToCart(product)}>
          Add to Cart
        </button>
        <button type="button" className="primary-btn" onClick={buyNow}>
          Buy Now
        </button>
      </div>
    </article>
  );
}

export default ProductCard;
