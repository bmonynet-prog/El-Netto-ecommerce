import { Link } from "react-router-dom";

const products = [
  {
    name: "Smart Desk Lamp",
    category: "Home",
    price: "$42",
    accent: "#f7b267",
  },
  {
    name: "Wireless Headphones",
    category: "Audio",
    price: "$89",
    accent: "#6ec6ca",
  },
  {
    name: "Everyday Backpack",
    category: "Travel",
    price: "$58",
    accent: "#8cc084",
  },
  {
    name: "Ceramic Cup Set",
    category: "Kitchen",
    price: "$24",
    accent: "#d989b5",
  },
];

function Home() {
  return (
    <div className="shop-shell">
      <header className="shop-nav">
        <Link className="brand" to="/">
          <span className="brand-mark">E</span>
          El Netto
        </Link>
        <nav aria-label="Primary navigation">
          <Link to="/login">Login</Link>
          <Link to="/register">Register</Link>
          <Link className="nav-cta" to="/checkout">
            Checkout
          </Link>
        </nav>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <p className="eyebrow">Fresh arrivals every week</p>
            <h1>Shop everyday essentials with a smoother checkout.</h1>
            <p>
              Curated home, tech, and lifestyle picks with simple ordering and
              payment proof upload built into the store.
            </p>
            <div className="hero-actions">
              <Link className="primary-btn" to="/checkout">
                Start Shopping
              </Link>
              <Link className="secondary-btn" to="/register">
                Create Account
              </Link>
            </div>
          </div>

          <div className="hero-surface" aria-label="Animated ecommerce preview">
            <div className="floating-card order-card">
              <span>Today</span>
              <strong>24 orders</strong>
              <small>+18% from last week</small>
            </div>
            <div className="product-stage">
              <div className="bag-handle" />
              <div className="shopping-bag">
                <span className="bag-logo">EN</span>
                <span className="bag-line" />
                <span className="bag-line short" />
              </div>
              <div className="spark spark-one" />
              <div className="spark spark-two" />
              <div className="spark spark-three" />
            </div>
            <div className="floating-card delivery-card">
              <span>Delivery</span>
              <strong>Fast dispatch</strong>
              <small>Track every order</small>
            </div>
          </div>
        </section>

        <section className="product-section" aria-labelledby="featured-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Featured picks</p>
              <h2 id="featured-title">Ready for your cart</h2>
            </div>
            <Link to="/checkout">View checkout</Link>
          </div>

          <div className="product-grid">
            {products.map((product, index) => (
              <article
                className="product-card"
                key={product.name}
                style={{
                  "--accent": product.accent,
                  "--delay": `${index * 90}ms`,
                }}
              >
                <div className="product-art">
                  <span />
                </div>
                <div>
                  <p>{product.category}</p>
                  <h3>{product.name}</h3>
                </div>
                <div className="product-footer">
                  <strong>{product.price}</strong>
                  <Link to="/checkout">Buy</Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default Home;
