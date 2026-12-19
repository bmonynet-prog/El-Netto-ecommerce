import { useEffect, useState } from "react";
import API from "../api";

const imageUrl = (image) => (
  image?.startsWith("/uploads/")
    ? `${API.defaults.baseURL}${image}`
    : image || ""
);

export const normalizeProduct = (product) => ({
  ...product,
  id: product._id,
  categoryId: product.category?._id || product.category,
  category: product.category?.name || "Uncategorized",
  categorySlug: product.category?.slug || "",
  image: imageUrl(product.image || product.images?.[0]),
  images: (product.images || []).map(imageUrl),
  finalPrice: Math.round(
    Number(product.price) * (100 - Number(product.discount || 0)),
  ) / 100,
});

export default function useProducts(params = {}) {
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const query = JSON.stringify(params);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    API.get("/api/products", { params: JSON.parse(query) })
      .then(({ data }) => {
        const items = Array.isArray(data) ? data : data.items || [];
        if (active) {
          setProducts(items.map(normalizeProduct));
          setPagination({
            page: data.page || 1,
            pages: data.pages || 1,
            total: data.total ?? items.length,
          });
        }
      })
      .catch(() => {
        if (active) setError("Products could not be loaded. Please try again later.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [query]);

  return { products, pagination, loading, error };
}
