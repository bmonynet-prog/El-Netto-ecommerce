import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import useProducts from "../hooks/useProducts";

function Home() {
  const { products, loading, error } = useProducts();

  return (
    <main>
      <section className="hero-section">
        <p className="eyebrow">Computer accessories for work and play</p>
        <h1>Upgrade your setup with the right accessories.</h1>
        <p className="hero-subtitle">
          Browse keyboards, audio, monitors, laptop accessories, and more.
        </p>
        <div className="hero-actions">
          <Link className="primary-btn" to="/shop">
            Start Shopping
          </Link>
          <Link className="secondary-btn" to="/register">
            Create Account
          </Link>
        </div>
      </section>

      <section className="product-section" aria-labelledby="featured-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">From the catalog</p>
            <h2 id="featured-title">Computer accessories</h2>
          </div>
          <Link to="/shop">View all products</Link>
        </div>
        {loading && <p role="status">Loading products...</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && !error && !products.length && (
          <p>No products are available right now.</p>
        )}
        <div className="product-grid">
          {products.slice(0, 4).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
    </main>
  );
}

export default Home;
