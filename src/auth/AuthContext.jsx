import { createContext, useCallback, useContext, useEffect, useState } from "react";

const AuthContext = createContext(null);

async function readResponse(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [loading, setLoading] = useState(true);

  const request = useCallback(async (url, options = {}) => {
    const method = (options.method || "GET").toUpperCase();
    const headers = new Headers(options.headers || {});
    let body = options.body;
    if (body && typeof body !== "string" && !(body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(body);
    }
    if (!["GET", "HEAD", "OPTIONS"].includes(method) && csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
    const response = await fetch(url, { ...options, method, headers, body, credentials: "same-origin" });
    const result = await readResponse(response);
    if (!response.ok) throw new Error(result.error || "La demande n'a pas pu aboutir.");
    if (Object.hasOwn(result, "user")) setUser(result.user);
    if (result.csrfToken) setCsrfToken(result.csrfToken);
    if (Object.hasOwn(result, "user") && result.user === null) setCsrfToken("");
    return result;
  }, [csrfToken]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then(readResponse)
      .then((result) => {
        if (cancelled) return;
        setUser(result.user || null);
        setCsrfToken(result.csrfToken || "");
      })
      .catch(() => {
        if (!cancelled) {
          setUser(null);
          setCsrfToken("");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, request }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth doit être utilisé dans AuthProvider.");
  return context;
}
