import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import AuthShell, { Field } from "../components/AuthShell.jsx";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = ({ target }) => {
    setForm((f) => ({ ...f, [target.name]: target.value }));
    setError("");
  };

  async function submit(event) {
    event.preventDefault();
    const name = form.name.trim();
    if (name.length < 2)
      return setError("Enter a name with at least 2 characters.");
    if (form.password !== form.confirm)
      return setError("Passwords do not match.");
    setBusy(true);
    setError("");
    try {
      await register({
        name,
        email: form.email.trim(),
        password: form.password,
      });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Registration failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const shared = { onChange: update, readOnly: busy };

  return (
    <AuthShell title="Create your account" subtitle="It only takes a minute">
      <form onSubmit={submit}>
        {error && (
          <p className="ui-error" role="alert">
            {error}
          </p>
        )}
        <Field
          label="Full name"
          name="name"
          autoComplete="name"
          maxLength={50}
          value={form.name}
          {...shared}
        />
        <Field
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          {...shared}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          placeholder="At least 8 characters"
          value={form.password}
          {...shared}
        />
        <Field
          label="Confirm password"
          name="confirm"
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          {...shared}
        />
        <button className="ui-submit" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="ui-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthShell>
  );
}
