import { useContext, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CartContext } from "../context/CartContext";
import API from "../api";
import { normalizeProduct } from "../hooks/useProducts";

function ProductDetail() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useContext(CartContext);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const [selectedImage, setSelectedImage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setProduct(null);
    setImageFailed(false);
    API.get(`/api/products/${productId}`)
      .then(({ data }) => {
        if (active) {
          const normalized = normalizeProduct(data);
          setProduct(normalized);
          setSelectedImage(normalized.image);
        }
      })
      .catch(() => {
        if (active) setError("Product could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  if (loading) {
    return <main className="page container" role="status">Loading product...</main>;
  }
  if (error) {
    return <main className="page container" role="alert">{error}</main>;
  }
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
  const productImages = [...new Set([product.image, ...(product.images || [])].filter(Boolean))];

  return (
    <main className="page container">
      <Link className="back-link" to="/shop">Back to Shop</Link>
      <section className="product-detail">
        <div className="detail-gallery">
          {selectedImage && !imageFailed ? (
            <img className="detail-art-image" src={selectedImage} alt={product.name} onError={() => setImageFailed(true)} />
          ) : (
            <div className="detail-art image-unavailable">Image unavailable</div>
          )}
          {productImages.length > 1 && (
            <div className="detail-thumbnails" aria-label="Product images">
              {productImages.map((image) => (
                <button
                  type="button"
                  key={image}
                  className={selectedImage === image ? "active" : ""}
                  onClick={() => {
                    setSelectedImage(image);
                    setImageFailed(false);
                  }}
                  aria-label={`View ${product.name} image`}
                >
                  <img src={image} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="detail-info">
          <p className="eyebrow">{product.category}</p>
          <h1>{product.name}</h1>
          {product.isDemo && (
            <p className="product-demo-notice" role="note">
              Demo listing only. This is not a real product and cannot be purchased.
            </p>
          )}
          <strong className="detail-price">
            ${Number(product.finalPrice).toFixed(2)}
            {product.discount > 0 && <del>${Number(product.price).toFixed(2)}</del>}
          </strong>
          {product.brand && <p>Brand: {product.brand}</p>}
          <p>{product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}</p>
          {product.rating != null && <p>Rating {Number(product.rating).toFixed(1)} ({product.ratingCount || 0})</p>}
          <p>{product.description}</p>
          <div className="detail-actions">
            <button className="secondary-btn" type="button" disabled={product.isDemo || product.stock <= 0} onClick={() => addToCart(product)}>
              Add to Cart
            </button>
            <button className="primary-btn" type="button" disabled={product.isDemo || product.stock <= 0} onClick={buyNow}>
              Buy Now
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

export default ProductDetail;
