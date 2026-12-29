import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Dashboard() {
  const { session, logout } = useAuth();
  return <main className="message-page"><div className="brand"><span className="brand-icon">J</span> jwt.auth</div><p className="eyebrow">YOUR ACCOUNT</p><h1>Welcome, {session?.user?.name}.</h1><p>You’re registered as <strong>{session?.user?.email}</strong>.</p><button className="primary-button" onClick={logout}><Link to="/register">Sign out <span>↗</span></Link></button></main>;
}
