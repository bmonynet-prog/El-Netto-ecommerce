import { createContext, useEffect, useState } from "react";
import API from "../api";

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    localStorage.removeItem("token");
    const clearUser = () => setUser(null);
    window.addEventListener("auth:unauthorized", clearUser);
    API.get("/api/auth/me")
      .then(({ data }) => setUser(data))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
    return () => window.removeEventListener("auth:unauthorized", clearUser);
  }, []);

  const login = async (credentials, { adminOnly = false } = {}) => {
    const endpoint = adminOnly ? "/api/auth/admin/login" : "/api/auth/login";
    await API.post(endpoint, credentials);
    const { data } = await API.get("/api/auth/me");
    setUser(data);
    return data;
  };

  const logout = async () => {
    await API.post("/api/auth/logout");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
