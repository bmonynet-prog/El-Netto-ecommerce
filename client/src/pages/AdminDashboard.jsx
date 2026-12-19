import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import API from "../api";

const sections = [
  ["overview", "Overview"],
  ["products", "Products"],
  ["categories", "Categories"],
  ["users", "Customers"],
  ["inventory", "Inventory"],
  ["orders", "Orders"],
  ["login-history", "Login history"],
  ["activity", "Activity log"],
];

const routeSections = {
  products: "products",
  categories: "categories",
  customers: "users",
  inventory: "inventory",
  orders: "orders",
  "login-history": "login-history",
  activity: "activity",
};

const sectionRoutes = {
  overview: "/admin",
  products: "/admin/products",
  categories: "/admin/categories",
  users: "/admin/customers",
  inventory: "/admin/inventory",
  orders: "/admin/orders",
  "login-history": "/admin/login-history",
  activity: "/admin/activity",
};

const errorMessage = (error) =>
  error.response?.data?.message || "Request failed. Please try again.";

const dateTime = (value) => (value ? new Date(value).toLocaleString() : "—");

function AdminDashboard() {
  const [section, setSection] = useState("overview");
  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortField, setSortField] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(null);
  const [customerDetails, setCustomerDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const requestId = useRef(0);
  const navigate = useNavigate();
  const { section: routeSection } = useParams();

  useEffect(() => {
    if (routeSection && !routeSections[routeSection]) {
      navigate("/admin", { replace: true });
      return;
    }
    setSection(routeSections[routeSection] || "overview");
  }, [navigate, routeSection]);

  const loadData = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      if (section === "overview") {
        const { data: result } = await API.get("/api/admin/overview");
        if (currentRequest !== requestId.current) return;
        setData(result);
      } else if (section === "categories") {
        const { data: result } = await API.get("/api/admin/categories");
        if (currentRequest !== requestId.current) return;
        setCategories(result);
        setData({ items: result, total: result.length, page: 1, pages: 1 });
      } else {
        const params = new URLSearchParams({ page: String(page), limit: "10" });
        if (search && ["products", "users", "orders"].includes(section)) {
          params.set("q", search);
        }
        if (statusFilter !== "all") params.set("status", statusFilter);
        if (section === "users") params.set("role", "customer");
        if (categoryFilter !== "all" && section === "products") {
          params.set("category", categoryFilter);
        }
        if (section === "inventory") params.set("lowStock", "true");
        params.set("sort", sortField);
        params.set("order", sortOrder);
        const endpoint = section === "inventory" ? "products" : section;
        const { data: result } = await API.get(`/api/admin/${endpoint}?${params}`);
        if (currentRequest !== requestId.current) return;
        setData(result);
      }
      if (["products", "inventory"].includes(section)) {
        const { data: result } = await API.get("/api/admin/categories");
        if (currentRequest !== requestId.current) return;
        setCategories(result);
      }
    } catch (requestError) {
      if (currentRequest !== requestId.current) return;
      setError(errorMessage(requestError));
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [categoryFilter, page, refresh, search, section, sortField, sortOrder, statusFilter]);

  useEffect(() => {
    loadData();
    return () => {
      requestId.current += 1;
    };
  }, [loadData]);

  const saveProduct = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    const {
      imageFile,
      imageFiles = [],
      specificationsText,
      subcategory: _subcategory,
      ...productFields
    } = editing;
    let specifications;
    try {
      specifications = JSON.parse(specificationsText || "{}");
      if (!specifications || Array.isArray(specifications) || typeof specifications !== "object") {
        throw new Error("Specifications must be a JSON object.");
      }
    } catch {
      setError("Specifications must be valid JSON in an object format.");
      return;
    }
    const product = {
      ...productFields,
      price: Number(editing.price),
      stock: Number(editing.stock),
      discount: Number(editing.discount || 0),
      isActive: Boolean(editing.isActive),
      isDemo: Boolean(editing.isDemo),
      specifications,
    };
    let body = product;
    const uploadFiles = [...(imageFile ? [imageFile] : []), ...imageFiles];
    if (uploadFiles.length) {
      body = new FormData();
      Object.entries(product).forEach(([key, value]) => {
        body.append(key, value && typeof value === "object" ? JSON.stringify(value) : String(value));
      });
      uploadFiles.slice(0, 6).forEach((file) => body.append("imageFiles", file));
    }
    try {
      if (editing._id) {
        await API.patch(`/api/admin/products/${editing._id}`, body);
        setNotice("Product updated.");
      } else {
        await API.post("/api/admin/products", body);
        setNotice("Product created.");
      }
      setEditing(null);
      setRefresh((current) => current + 1);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  };

  const deleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.name}"?`)) return;
    setError("");
    setNotice("");
    try {
      await API.delete(`/api/admin/products/${product._id}`);
      setNotice("Product deleted.");
      setRefresh((current) => current + 1);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  };

  const updateUser = async (user, changes) => {
    setError("");
    setNotice("");
    try {
      await API.patch(`/api/admin/users/${user._id}`, changes);
      setNotice(`Account updated for ${user.email}.`);
      setRefresh((current) => current + 1);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  };

  const updateOrder = async (order, status) => {
    setError("");
    setNotice("");
    try {
      await API.patch(`/api/admin/orders/${order._id}`, { status });
      setNotice(`Order ${order.reference || order._id} updated.`);
      setRefresh((current) => current + 1);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  };

  const viewCustomerOrders = async (customer) => {
    setError("");
    setCustomerDetails(null);
    setDetailsLoading(true);
    try {
      const { data: result } = await API.get(
        `/api/admin/users/${customer._id}/orders`,
      );
      setCustomerDetails(result);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setDetailsLoading(false);
    }
  };

  const viewPaymentProof = async (order) => {
    setError("");
    const popup = window.open("about:blank", "_blank");
    if (!popup) {
      setError("Allow pop-ups to view payment proof.");
      return;
    }
    try {
      const { data } = await API.get(
        `/api/admin/orders/${order._id}/payment-proof`,
        { responseType: "blob" },
      );
      const url = URL.createObjectURL(data);
      popup.opener = null;
      popup.location = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (requestError) {
      popup.close();
      setError(errorMessage(requestError));
    }
  };

  const startNewProduct = () => setEditing({
    name: "",
    description: "",
    brand: "",
    sku: "",
    price: 0,
    discount: 0,
    category: "",
    image: "",
    images: [],
    stock: 0,
    isActive: true,
    isDemo: false,
    specifications: {},
    specificationsText: "{}",
  });

  const productRows = (items) => (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>{items.map((item) => (
          <tr key={item._id}>
            <td>
              {item.name}{item.brand ? <small className="admin-muted"> · {item.brand}</small> : null}
              {item.isDemo && <small className="admin-demo-label">DEMO · not for sale</small>}
            </td>
            <td>{item.category?.name || "Uncategorized"}</td>
            <td>${Number(item.price * (100 - (item.discount || 0)) / 100).toFixed(2)}{item.discount > 0 ? <small className="admin-muted"> · {item.discount}% off</small> : null}</td>
            <td>{item.stock}</td>
            <td>{item.isActive ? "Active" : "Hidden"}</td>
            <td className="admin-actions">
              <button type="button" onClick={() => {
                const { subcategory: _subcategory, ...product } = item;
                setEditing({
                  ...product,
                  category: item.category?._id || item.category,
                  specificationsText: JSON.stringify(item.specifications || {}, null, 2),
                });
              }}>Edit</button>
              <button type="button" className="admin-danger" onClick={() => deleteProduct(item)}>Delete</button>
            </td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );

  const renderUsers = (items) => (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Status</th><th>Joined</th><th>Details</th></tr></thead>
        <tbody>{items.map((item) => (
          <tr key={item._id}>
            <td>{item.name}</td>
            <td>{item.email}</td>
            <td>{item.phone || "—"}</td>
            <td>
              <button type="button" onClick={() => updateUser(item, { isActive: item.isActive === false })}>
                {item.isActive === false ? "Disabled" : "Active"}
              </button>
            </td>
            <td>{dateTime(item.createdAt)}</td>
            <td><button type="button" onClick={() => viewCustomerOrders(item)}>View orders</button></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );

  const renderCategories = (items) => (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr><th>Category</th><th>Slug</th><th>Products</th></tr></thead>
        <tbody>{items.map((item) => (
          <tr key={item._id}>
            <td>{item.name}</td>
            <td>{item.slug}</td>
            <td>{item.productCount ?? 0}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );

  const renderOrders = (items) => (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr><th>Reference</th><th>Customer</th><th>Shipping</th><th>Items</th><th>Total</th><th>Payment</th><th>Proof</th><th>Status</th><th>Created</th></tr></thead>
        <tbody>{items.map((item) => (
          <tr key={item._id}>
            <td>{item.reference || item._id}</td>
            <td>{item.user?.name || item.user?.email || "Unknown"}</td>
            <td>{item.shipping ? `${item.shipping.fullName}, ${item.shipping.city}` : "—"}</td>
            <td title={item.items?.map((product) => `${product.name} × ${product.quantity}`).join(", ")}>
              {item.items?.map((product) => `${product.name} × ${product.quantity}`).join(", ") || "—"}
            </td>
            <td>${Number(item.total || 0).toFixed(2)}</td>
            <td>{item.payment?.method?.replaceAll("_", " ") || "—"}<br />{item.payment?.status || "—"}</td>
            <td>{item.payment?.proof || item.paymentProof ? <button type="button" onClick={() => viewPaymentProof(item)}>View</button> : "—"}</td>
            <td>
              <select value={item.status} onChange={(event) => updateOrder(item, event.target.value)}>
                <option value="pending">Pending</option><option value="paid">Paid</option><option value="cancelled">Cancelled</option>
              </select>
            </td>
            <td>{dateTime(item.createdAt)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );

  const renderLoginHistory = (items) => (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr><th>Account</th><th>Result</th><th>Reason</th><th>IP address</th><th>Time</th></tr></thead>
        <tbody>{items.map((item) => (
          <tr key={item._id}>
            <td>{item.user?.email || item.email}</td><td>{item.status}</td><td>{item.reason.replaceAll("_", " ")}</td><td>{item.ipAddress || "—"}</td><td>{dateTime(item.createdAt)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );

  const renderActivity = (items) => (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr><th>Action</th><th>Account</th><th>Record</th><th>Details</th><th>Time</th></tr></thead>
        <tbody>{items.map((item) => (
          <tr key={item._id}>
            <td>{item.action}</td><td>{item.actor?.email || "System"}</td><td>{item.entity}{item.entityId ? ` · ${item.entityId}` : ""}</td><td>{Object.entries(item.details || {}).map(([key, value]) => `${key}: ${value}`).join(", ") || "—"}</td><td>{dateTime(item.createdAt)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );

  const renderOverview = () => (
    <>
      <div className="admin-stat-grid">
        {Object.entries(data?.stats || {}).map(([label, value]) => (
          <article className="admin-stat-card" key={label}>
            <span>{label}</span>
            <strong>{label === "revenue" ? `$${Number(value).toFixed(2)}` : value}</strong>
          </article>
        ))}
      </div>
      <h2>Recent orders</h2>
      {renderOrders(data?.recentOrders || [])}
      <h2>Recent activity</h2>
      {renderActivity(data?.recentActivity || [])}
      <h2>Recent sign-ins</h2>
      {renderLoginHistory(data?.recentLogins || [])}
    </>
  );

  const listItems = data?.items || [];
  const heading = sections.find(([key]) => key === section)?.[1] || "Admin";
  const sortOptions = {
    products: [["createdAt", "Date added"], ["name", "Name"], ["price", "Price"], ["stock", "Stock"]],
    users: [["createdAt", "Date joined"], ["name", "Name"], ["email", "Email"]],
    orders: [["createdAt", "Date created"], ["total", "Total"], ["status", "Status"]],
    "login-history": [["createdAt", "Date"], ["email", "Email"], ["status", "Status"]],
    activity: [["createdAt", "Date"], ["action", "Action"], ["entity", "Record type"]],
  }[section] || [];

  return (
    <main className="page container admin-page">
      <div className="page-heading">
        <p className="eyebrow">Store management</p>
        <h1>Admin dashboard</h1>
      </div>
      <nav className="admin-tabs" aria-label="Admin sections">
        {sections.map(([key, label]) => (
          <button type="button" key={key} className={section === key ? "active" : ""} onClick={() => {
            setSection(key);
            navigate(sectionRoutes[key] || "/admin");
            setPage(1);
            setSearch("");
            setStatusFilter("all");
            setCategoryFilter("all");
            setSortField("createdAt");
            setSortOrder("desc");
            setNotice("");
            setError("");
          }}>{label}</button>
        ))}
      </nav>
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <h2>{heading}</h2>
          {["products", "users", "orders"].includes(section) && (
            <input aria-label={`Search ${heading.toLowerCase()}`} type="search" placeholder={`Search ${heading.toLowerCase()}`} value={search} onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }} />
          )}
          {["products", "users", "orders", "login-history"].includes(section) && (
            <select aria-label={`${heading} status filter`} value={statusFilter} onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}>
              <option value="all">All statuses</option>
              {section === "products" && <><option value="active">Active</option><option value="inactive">Hidden</option></>}
              {section === "users" && <><option value="active">Active</option><option value="disabled">Disabled</option></>}
              {section === "orders" && <><option value="pending">Pending</option><option value="paid">Paid</option><option value="cancelled">Cancelled</option></>}
              {section === "login-history" && <><option value="success">Success</option><option value="failed">Failed</option></>}
            </select>
          )}
          {section === "products" && (
            <select aria-label="Filter products by category" value={categoryFilter} onChange={(event) => {
              setCategoryFilter(event.target.value);
              setPage(1);
            }}>
              <option value="all">All categories</option>
              {categories.map((category) => <option value={category._id} key={category._id}>{category.name}</option>)}
            </select>
          )}
          {sortOptions.length > 0 && (
            <label className="admin-sort">Sort
              <select aria-label="Sort records" value={`${sortField}:${sortOrder}`} onChange={(event) => {
                const [field, order] = event.target.value.split(":");
                setSortField(field);
                setSortOrder(order);
                setPage(1);
              }}>
                {sortOptions.flatMap(([field, label]) => [
                  <option value={`${field}:asc`} key={`${field}:asc`}>{label} ↑</option>,
                  <option value={`${field}:desc`} key={`${field}:desc`}>{label} ↓</option>,
                ])}
              </select>
            </label>
          )}
          {section === "products" && <button className="primary-btn" type="button" onClick={startNewProduct}>Add product</button>}
        </div>
        {notice && <p className="admin-notice" role="status">{notice}</p>}
        {error && <p className="admin-error" role="alert">{error}</p>}
        {loading ? <p role="status">Loading {heading.toLowerCase()}...</p> : (
          <>
            {section === "overview" && renderOverview()}
            {section === "products" && productRows(listItems)}
            {section === "categories" && renderCategories(listItems)}
            {section === "users" && renderUsers(listItems)}
            {section === "inventory" && productRows(listItems)}
            {section === "orders" && renderOrders(listItems)}
            {section === "login-history" && renderLoginHistory(listItems)}
            {section === "activity" && renderActivity(listItems)}
            {section !== "overview" && !listItems.length && <p>No records found.</p>}
            {section !== "overview" && data?.pages > 1 && (
              <div className="admin-pagination">
                <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
                <span>Page {data.page} of {data.pages}</span>
                <button type="button" disabled={page >= data.pages} onClick={() => setPage((value) => value + 1)}>Next</button>
              </div>
            )}
          </>
        )}
      </section>
      {editing && (
        <div className="admin-modal-backdrop">
          <form className="admin-form" onSubmit={saveProduct}>
            <div className="admin-panel-heading"><h2>{editing._id ? "Edit product" : "Add product"}</h2><button type="button" onClick={() => setEditing(null)}>Close</button></div>
            <label>Name<input required maxLength="160" value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} /></label>
            <label>Description<textarea required maxLength="5000" value={editing.description} onChange={(event) => setEditing({ ...editing, description: event.target.value })} /></label>
            <label>Brand<input maxLength="120" value={editing.brand || ""} onChange={(event) => setEditing({ ...editing, brand: event.target.value })} /></label>
            <label>SKU<input maxLength="80" value={editing.sku || ""} onChange={(event) => setEditing({ ...editing, sku: event.target.value.toUpperCase() })} /></label>
            <label>Price<input required type="number" min="0" step="0.01" value={editing.price} onChange={(event) => setEditing({ ...editing, price: event.target.value })} /></label>
            <label>Discount (%)<input type="number" min="0" max="100" step="0.01" value={editing.discount || 0} onChange={(event) => setEditing({ ...editing, discount: event.target.value })} /></label>
            <label>Stock<input required type="number" min="0" step="1" value={editing.stock} onChange={(event) => setEditing({ ...editing, stock: event.target.value })} /></label>
            <label>Category<select required value={editing.category} onChange={(event) => setEditing({ ...editing, category: event.target.value })}><option value="">Choose category</option>{categories.map((category) => <option value={category._id} key={category._id}>{category.name}</option>)}</select></label>
            <label>Image URL<input type="url" value={editing.image} onChange={(event) => setEditing({ ...editing, image: event.target.value })} /></label>
            <label>Upload images<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => {
              const existingImages = new Set([...(editing.images || []), ...(editing.image ? [editing.image] : [])]);
              const availableSlots = Math.max(0, 6 - existingImages.size);
              setEditing({ ...editing, imageFiles: Array.from(event.target.files || []).slice(0, availableSlots) });
            }} /></label>
            {editing.image && <img className="admin-image-preview" src={editing.image.startsWith("/") ? `${API.defaults.baseURL}${editing.image}` : editing.image} alt="Product preview" />}
            <label>Specifications (JSON)<textarea value={editing.specificationsText || "{}"} onChange={(event) => setEditing({ ...editing, specificationsText: event.target.value })} /></label>
            <label className="admin-checkbox"><input type="checkbox" checked={editing.isActive} onChange={(event) => setEditing({ ...editing, isActive: event.target.checked })} />Visible in shop</label>
            <label className="admin-checkbox"><input type="checkbox" checked={Boolean(editing.isDemo)} onChange={(event) => setEditing({ ...editing, isDemo: event.target.checked })} />Demo item (cannot be purchased)</label>
            <button className="primary-btn" type="submit">Save product</button>
          </form>
        </div>
      )}
      {detailsLoading && <div className="admin-modal-backdrop"><p className="admin-panel" role="status">Loading customer details...</p></div>}
      {customerDetails && (
        <div className="admin-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setCustomerDetails(null);
        }}>
          <section className="admin-form admin-customer-details" aria-label="Customer details">
            <div className="admin-panel-heading">
              <h2>Customer details</h2>
              <button type="button" onClick={() => setCustomerDetails(null)}>Close</button>
            </div>
            <p><strong>{customerDetails.customer.name}</strong></p>
            <p>{customerDetails.customer.email} · {customerDetails.customer.phone || "No phone"}</p>
            <h3>Order history</h3>
            {customerDetails.orders.length ? (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Reference</th><th>Items</th><th>Total</th><th>Status</th><th>Date</th></tr></thead>
                  <tbody>{customerDetails.orders.map((order) => (
                    <tr key={order._id}>
                      <td>{order.reference || order._id}</td>
                      <td>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</td>
                      <td>${Number(order.total || 0).toFixed(2)}</td>
                      <td>{order.status}</td>
                      <td>{dateTime(order.createdAt)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <p>No orders yet.</p>}
          </section>
        </div>
      )}
    </main>
  );
}

export default AdminDashboard;
