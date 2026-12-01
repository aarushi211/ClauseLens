"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Scale, ArrowRight, Loader2, Mail, Lock } from "lucide-react";
import { authClient } from "@/lib/auth/client";

export default function AuthPage() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    authClient.getSession().then(({ data }) => {
      if (data?.user) router.replace("/dashboard");
    }).catch(() => {});
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const result = isLogin
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ name: email.split("@")[0], email, password });

      if (result.error) {
        throw new Error(result.error.message ?? "Authentication failed.");
      }

      if (isLogin || result.data?.token) {
        router.replace("/dashboard");
      } else {
        setSuccess("Account created! Check your email to confirm, then log in.");
        setIsLogin(true);
        setPassword("");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={{
      position: "relative",
      overflowY: "auto",
      overflowX: "hidden",
      height: "100dvh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: "2rem",
    }}>

      <div style={{
        position: "absolute", top: "-10%", right: "-5%",
        width: "500px", height: "500px",
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(139,92,246,0.15) 0%, transparent 70%)",
        zIndex: 0,
      }} />

      <div style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: "420px" }}>
        <div style={{ textAlign: "center", marginBottom: "2rem" }}>
          <div style={{
            display: "inline-flex",
            padding: "1rem",
            background: "rgba(59, 130, 246, 0.1)",
            borderRadius: "1rem",
            marginBottom: "1rem",
          }}>
            <Scale size={40} color="var(--accent-primary)" />
          </div>
          <h1
            className="heading-gradient"
            style={{ fontSize: "2.5rem", fontWeight: 700, marginBottom: "0.5rem" }}
          >
            ClauseLens
          </h1>
          <p className="text-muted">AI-powered legal document analysis</p>
        </div>

        <div className="glass-card">
          {/* Tab switcher */}
          <div style={{
            display: "flex",
            gap: "1rem",
            marginBottom: "2rem",
            borderBottom: "var(--glass-border)",
            paddingBottom: "1rem",
          }}>
            {[
              { label: "Log In", value: true },
              { label: "Sign Up", value: false },
            ].map(({ label, value }) => (
              <button
                key={label}
                className="btn"
                style={{
                  flex: 1,
                  background: isLogin === value ? "rgba(255,255,255,0.1)" : "transparent",
                  color: isLogin === value ? "white" : "var(--text-muted)",
                }}
                onClick={() => { setIsLogin(value); setError(""); setSuccess(""); }}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label className="input-label">Email Address</label>
              <div style={{ position: "relative" }}>
                <Mail
                  size={18}
                  style={{
                    position: "absolute", left: "1rem", top: "50%",
                    transform: "translateY(-50%)", color: "var(--text-muted)",
                  }}
                />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  className="input-field"
                  style={{ paddingLeft: "2.75rem" }}
                  placeholder="name@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label">Password</label>
              <div style={{ position: "relative" }}>
                <Lock
                  size={18}
                  style={{
                    position: "absolute", left: "1rem", top: "50%",
                    transform: "translateY(-50%)", color: "var(--text-muted)",
                  }}
                />
                <input
                  type="password"
                  required
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  className="input-field"
                  style={{ paddingLeft: "2.75rem" }}
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  minLength={8}
                />
              </div>
              {!isLogin && (
                <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>
                  Minimum 8 characters
                </p>
              )}
            </div>

            {error && (
              <div style={{
                padding: "0.75rem",
                background: "rgba(239, 68, 68, 0.1)",
                color: "var(--accent-danger)",
                borderRadius: "0.5rem",
                fontSize: "0.875rem",
                marginBottom: "1rem",
              }}>
                {error}
              </div>
            )}

            {success && (
              <div style={{
                padding: "0.75rem",
                background: "rgba(16, 185, 129, 0.1)",
                color: "var(--accent-success)",
                borderRadius: "0.5rem",
                fontSize: "0.875rem",
                marginBottom: "1rem",
              }}>
                {success}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: "100%", marginTop: "1rem" }}
              disabled={loading}
            >
              {loading
                ? <Loader2 className="spinner" size={18} />
                : isLogin ? "Log In" : "Create Account"
              }
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}