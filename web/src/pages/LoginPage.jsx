import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { IconAlert, IconBuilding } from '../components/Icons';

export default function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated && user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/tenant'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedInUser = await login(email.trim(), password);
      toast.success(`Welcome back, ${loggedInUser.name}!`);
      navigate(loggedInUser.role === 'admin' ? '/admin' : '/tenant', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (role) => {
    setError('');
    if (role === 'admin') {
      setEmail('admin@rentflow.in');
      setPassword('Admin@12345');
    } else {
      setEmail('ananya.verma@example.com');
      setPassword('Tenant@12345');
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="brand-mark">
          <span className="brand-icon">
            <IconBuilding size={20} />
          </span>
          <div>
            RentFlow
            <span className="brand-role" style={{ color: '#93c5fd' }}>Property OS</span>
          </div>
        </div>

        <div>
          <h1>Modern rent billing, utility tracking &amp; tenant management.</h1>
          <p>
            Run all your buildings, automate monthly INR invoices with sub-meter readings,
            verify UPI payments in one click, and issue instant PDF rent receipts.
          </p>

          <div className="auth-features">
            <div className="auth-feature">
              <strong>Automated Billing</strong>
              <span>1st-of-month bills with electricity &amp; water sub-meters.</span>
            </div>
            <div className="auth-feature">
              <strong>UPI Proof &amp; Receipts</strong>
              <span>Verify UTR screenshots and auto-generate PDF receipts.</span>
            </div>
            <div className="auth-feature">
              <strong>Smart Alerts</strong>
              <span>Due reminders, overdue notices &amp; building broadcasts.</span>
            </div>
            <div className="auth-feature">
              <strong>Maintenance &amp; Vault</strong>
              <span>Track repair tickets and keep police verification docs safe.</span>
            </div>
          </div>
        </div>

        <div className="text-xs" style={{ color: '#94a3b8' }}>
          © {new Date().getFullYear()} RentFlow · Built for Indian landlords &amp; residents
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <h2>Sign in to RentFlow</h2>
          <p className="muted text-sm mt-2">
            Use your landlord admin or tenant account credentials to continue.
          </p>

          {error ? (
            <div className="alert alert-danger mt-4" role="alert">
              <IconAlert size={18} />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="flex-col gap-4 mt-4">
            <div className="form-field">
              <label className="form-label" htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                className="input"
                placeholder="you@example.com"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                className="input"
                placeholder="••••••••"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block mt-2" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6" style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
            <div className="text-xs muted font-semibold" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Quick Demo Credentials
            </div>
            <div className="demo-pills">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('admin')}>
                Fill Admin Login
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('tenant')}>
                Fill Tenant Login
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
