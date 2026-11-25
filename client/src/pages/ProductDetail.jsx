import { useContext } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CartContext } from "../context/CartContext";
import { products } from "../data/products";

function ProductDetail() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useContext(CartContext);
  const product = products.find((item) => item.id === productId);

  if (!product) {
    return (
      <main className="page container empty-state">
        <h1>Product not found</h1>
        <Link className="primary-btn" to="/shop">Back to Shop</Link>
      </main>
    );
  }

  const buyNow = () => {
    addToCart(product);
    navigate("/cart");
  };

  return (
    <main className="page container">
      <Link className="back-link" to="/shop">Back to Shop</Link>
      <section className="product-detail">
        <div className="detail-art" style={{ "--accent": product.accent }}>
          <span />
        </div>
        <div className="detail-info">
          <p className="eyebrow">{product.category}</p>
          <h1>{product.name}</h1>
          <strong className="detail-price">${product.price}</strong>
          <p>{product.description}</p>
          <div className="detail-actions">
            <button className="secondary-btn" type="button" onClick={() => addToCart(product)}>
              Add to Cart
            </button>
            <button className="primary-btn" type="button" onClick={buyNow}>
              Buy Now
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

export default ProductDetail;
