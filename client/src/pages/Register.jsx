import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(form);
      navigate('/dashboard');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-layout">
      <section className="intro-panel">
        <span className="eyebrow">JWT AUTH · START HERE</span>
        <h1>Your next chapter starts with a secure account.</h1>
        <p>Create an account to get your workspace ready. Your password is encrypted before it is stored.</p>
        <div className="orbit-mark" aria-hidden="true"><span>J</span><i /></div>
        <small>Simple by design. Yours from the start.</small>
      </section>
      <section className="form-panel">
        <div className="form-wrap">
          <div className="brand"><span className="brand-icon">J</span> jwt.auth</div>
          <p className="eyebrow form-eyebrow">CREATE ACCOUNT</p>
          <h2>Make it official.</h2>
          <p className="form-copy">Fill in a few details and you’re all set.</p>
          <form onSubmit={submit}>
            <label htmlFor="name">Full name</label>
            <input id="name" autoComplete="name" placeholder="Ada Lovelace" minLength="2" maxLength="80" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <label htmlFor="email">Email address</label>
            <input id="email" type="email" autoComplete="email" placeholder="you@example.com" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <label htmlFor="password">Password</label>
            <input id="password" type="password" autoComplete="new-password" placeholder="At least 8 characters" minLength="8" maxLength="128" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            {error && <p className="error-message" role="alert">{error}</p>}
            <button className="primary-button" disabled={busy}>{busy ? 'Creating account…' : 'Create account'} <span aria-hidden="true">↗</span></button>
          </form>
          <p className="switch-copy">Already have an account? <Link to="/login">Sign in</Link></p>
          <p className="legal-copy">By continuing, you agree to our <a href="#terms">Terms</a> and <a href="#privacy">Privacy Policy</a>.</p>
        </div>
      </section>
    </main>
  );
}
