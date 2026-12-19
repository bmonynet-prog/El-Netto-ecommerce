import { useEffect, useState } from "react";
import ProductCard from "../components/ProductCard";
import useProducts from "../hooks/useProducts";
import API from "../api";

function Shop() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoryError, setCategoryError] = useState("");
  const { products, pagination, loading, error } = useProducts({
    limit: 12,
    page,
    ...(search.trim() ? { q: search.trim() } : {}),
    ...(category ? { category } : {}),
  });

  useEffect(() => {
    let active = true;
    API.get("/api/categories")
      .then(({ data }) => {
        if (active) setCategories(data);
      })
      .catch(() => {
        if (active) setCategoryError("Categories could not be loaded.");
      })
      .finally(() => {
        if (active) setCategoriesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedCategory = categories.find((item) => item._id === category);

  const selectCategory = (categoryId) => {
    setCategory(categoryId);
    setPage(1);
  };

  return (
    <main className="page container shop-page">
      <div className="page-heading">
        <p className="eyebrow">Computer accessories</p>
        <h1>Shop</h1>
      </div>

      <section className="shop-categories" aria-labelledby="shop-categories-title">
        {categoriesLoading && <p role="status">Loading categories...</p>}
        {categoryError && <p role="alert">{categoryError}</p>}
        {!categoriesLoading && !categoryError && (
          <div className="shop-category-panel">
            <div className="shop-category-copy">
              <p className="eyebrow">Browse the collection</p>
              <h2 id="shop-categories-title">Choose a category</h2>
              <p>Find products by category or view the full collection.</p>
            </div>
            <label className="shop-category-select">
              <span>Category</span>
              <select value={category} onChange={(event) => selectCategory(event.target.value)}>
                <option value="">All categories</option>
                {categories.map((item) => (
                  <option value={item._id} key={item._id}>
                    {item.name} ({item.productCount ?? 0})
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </section>

      <section className="shop-results" aria-labelledby="shop-results-title">
        <div className="shop-results-heading">
          <div>
            <h2 id="shop-results-title">{selectedCategory?.name || "All products"}</h2>
            {!loading && !error && (
              <p>{pagination.total} {pagination.total === 1 ? "product" : "products"}</p>
            )}
          </div>
          <label className="search-field">
            <span>Search products</span>
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search products"
            />
          </label>
        </div>

        {products.length ? (
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : loading || error ? null : (
          <div className="empty-state">
            <h2>No products found</h2>
            <p>Try another category or search term.</p>
          </div>
        )}
        {loading && <p role="status">Loading products...</p>}
        {error && <p role="alert">{error}</p>}
        {pagination.pages > 1 && (
          <nav className="shop-pagination" aria-label="Product pages">
            <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
            <span>Page {pagination.page} of {pagination.pages} · {pagination.total} products</span>
            <button type="button" disabled={page >= pagination.pages} onClick={() => setPage((value) => value + 1)}>Next</button>
          </nav>
        )}
      </section>
    </main>
  );
}

export default Shop;
