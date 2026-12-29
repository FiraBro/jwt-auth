import { Link } from 'react-router-dom';

export default function Login() {
  return <main className="message-page"><div className="brand"><span className="brand-icon">J</span> jwt.auth</div><p className="eyebrow">COMING NEXT</p><h1>Login is ready for the next step.</h1><p>Account registration is implemented. Add the login endpoint to enable sign in.</p><Link className="primary-button link-button" to="/register">Back to registration <span>↗</span></Link></main>;
}
