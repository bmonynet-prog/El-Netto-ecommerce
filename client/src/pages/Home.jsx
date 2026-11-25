import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { products } from "../data/products";

function Home() {
  return (
    <main>
      <section className="hero-section">
        <p className="eyebrow">Fresh arrivals every week</p>
        <h1>Shop everyday essentials with a smoother checkout.</h1>
        <p className="hero-subtitle">
          Curated home, tech and lifestyle picks, with simple ordering and
          secure payment.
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
            <p className="eyebrow">Featured picks</p>
            <h2 id="featured-title">Featured products</h2>
          </div>
          <Link to="/shop">View all products</Link>
        </div>
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
    </main>
  );
}

export default Home;
