import { createContext, useEffect, useMemo, useState } from "react";

export const CartContext = createContext();

const readCart = () => {
  try {
    const storedCart = localStorage.getItem("cart");
    return storedCart ? JSON.parse(storedCart) : [];
  } catch {
    return [];
  }
};

export function CartProvider({ children }) {
  const [cart, setCart] = useState(readCart);

  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(cart));
  }, [cart]);

  const addToCart = (product, quantity = 1) => {
    setCart((currentCart) => {
      if (product.stock != null && product.stock < 1) return currentCart;
      const existing = currentCart.find((item) => item.id === product.id);
      if (existing) {
        return currentCart.map((item) =>
          item.id === product.id
            ? { ...item, quantity: Math.min(item.stock ?? 100, item.quantity + quantity) }
            : item,
        );
      }
      return [...currentCart, { ...product, quantity: Math.min(product.stock ?? 100, quantity) }];
    });
  };

  const removeFromCart = (productId) => {
    setCart((currentCart) =>
      currentCart.filter((item) => item.id !== productId),
    );
  };

  const updateQuantity = (productId, quantity) => {
    if (quantity < 1) {
      removeFromCart(productId);
      return;
    }
    setCart((currentCart) =>
      currentCart.map((item) =>
        item.id === productId ? { ...item, quantity } : item,
      ),
    );
  };

  const clearCart = () => setCart([]);

  const value = useMemo(() => {
    const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
    const total = cart.reduce(
      (sum, item) =>       sum + (item.finalPrice ?? item.price) * item.quantity,
      0,
    );
    return {
      cart,
      itemCount,
      total,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
    };
  }, [cart]);

  return (
    <CartContext.Provider value={value}>{children}</CartContext.Provider>
  );
}
