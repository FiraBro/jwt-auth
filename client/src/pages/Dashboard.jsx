import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const APP_NAME = "Your App"; // same name as in AuthShell.jsx

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch {
      setError("Sign-out failed. Check your connection and try again.");
      setBusy(false);
    }
  }

  const details = [
    ["Name", user?.name],
    ["Email", user?.email],
    ["Role", user?.role === "admin" ? "Administrator" : user?.role && "Member"],
  ].filter(([, value]) => value);

  const initial = user?.name?.trim().charAt(0).toUpperCase() || "?";

  return (
    <main className="ui-page ui-dash">
      <header className="ui-bar">
        <strong className="ui-brand">{APP_NAME}</strong>
        <button type="button" onClick={signOut} disabled={busy}>
          {busy ? "Signing out…" : "Sign out"}
        </button>
      </header>

      <div className="ui-content">
        {error && (
          <p className="ui-error" role="alert">
            {error}
          </p>
        )}

        <section className="ui-hero">
          <span className="ui-avatar" aria-hidden="true">
            {initial}
          </span>
          <h1>Welcome, {user?.name}</h1>
        </section>

        <section className="ui-panel">
          <h2>Account details</h2>
          <dl>
            {details.map(([term, value]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </main>
  );
}
