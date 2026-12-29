import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import AuthShell, { Field } from "../components/AuthShell.jsx";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = ({ target }) => {
    setForm((f) => ({ ...f, [target.name]: target.value }));
    setError("");
  };

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login({ ...form, email: form.email.trim() });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Sign-in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your account">
      <form onSubmit={submit}>
        {error && (
          <p className="ui-error" role="alert">
            {error}
          </p>
        )}
        <Field
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={update}
          readOnly={busy}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={update}
          readOnly={busy}
        />
        <button className="ui-submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="ui-switch">
        Don’t have an account? <Link to="/register">Sign up</Link>
      </p>
    </AuthShell>
  );
}
