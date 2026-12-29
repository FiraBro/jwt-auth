import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children }) {
  const { status, error } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <main className="message-page" aria-live="polite"><div className="brand"><span className="brand-icon">J</span> jwt.auth</div><p className="eyebrow">CHECKING SESSION</p><h1>One moment.</h1><p>{error || 'Restoring your secure session…'}</p></main>;
  }
  if (status === 'error') {
    return <main className="message-page" role="alert"><div className="brand"><span className="brand-icon">J</span> jwt.auth</div><p className="eyebrow">SESSION CHECK</p><h1>We couldn’t restore your session.</h1><p>{error}</p><Link className="primary-button link-button" to="/login">Go to sign in <span>↗</span></Link></main>;
  }
  if (status !== 'authenticated') return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
}
