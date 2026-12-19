import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { CartContext } from "../context/CartContext";
import categoryIcons from "../data/categoryIcons";

function ProductCard({ product }) {
  const { addToCart } = useContext(CartContext);
  const [imageFailed, setImageFailed] = useState(false);
  const price = product.finalPrice ?? product.price;

  return (
    <article className="product-card">
      <Link
        className="product-art"
        to={`/shop/${product.id}`}
        style={{ "--accent": product.accent || "#dce9e5" }}
        aria-label={`View ${product.name}`}
      >
        {product.image && !imageFailed
          ? <img src={product.image} alt={product.name} loading="lazy" onError={() => setImageFailed(true)} />
          : (
            <span className="image-unavailable">
              <span className="image-placeholder-icon" aria-hidden="true">
                {categoryIcons[product.categorySlug] || "◈"}
              </span>
              <span>No product photo yet</span>
            </span>
          )}
        {product.discount > 0 && <span className="product-discount">-{Number(product.discount)}%</span>}
      </Link>
      <div className="product-info">
        {product.isDemo && <p className="product-demo-label">DEMO · Not for sale</p>}
        <h3>
          <Link to={`/shop/${product.id}`}>{product.name}</Link>
        </h3>
        {product.brand && <p className="product-brand">{product.brand}</p>}
        <p className={`product-stock${product.stock > 0 ? " is-available" : " is-unavailable"}`}>
          {product.isDemo ? "Demo item · unavailable" : product.stock > 0 ? "In stock" : "Out of stock"}
        </p>
        {product.rating != null && <p className="product-rating">Rating {Number(product.rating).toFixed(1)} ({product.ratingCount || 0})</p>}
        <strong className="product-price">
          ${Number(price).toFixed(2)}
          {product.discount > 0 && <del>${Number(product.price).toFixed(2)}</del>}
        </strong>
      </div>
      <div className="product-actions">
        <button type="button" className="primary-btn" disabled={product.isDemo || product.stock <= 0} onClick={() => addToCart(product)}>
          Add to Cart
        </button>
      </div>
    </article>
  );
}

export default ProductCard;
