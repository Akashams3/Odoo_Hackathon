import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LoginPage({ apiBaseUrl }) {
  const [mode, setMode] = useState('staff'); // 'staff' or 'customer'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [custName, setCustName] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleStaffLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const response = await fetch(`${apiBaseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (!response.ok) throw new Error('Invalid username or password');
      const data = await response.json();
      login(data.token, data.role, data.username);
      switch (data.role) {
        case 'ADMIN': navigate('/admin/analytics'); break;
        case 'KITCHEN': navigate('/kitchen'); break;
        default: navigate('/pos'); break;
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCustomerLogin = async (e) => {
    e.preventDefault();
    setError('');
    if (!custName.trim()) { setError('Please enter your name'); return; }
    if (!custEmail.trim()) { setError('Please enter your email'); return; }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(custEmail)) { setError('Please enter a valid email address'); return; }
    setIsLoading(true);
    try {
      const response = await fetch(`${apiBaseUrl}/auth/customer-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: custName.trim(), email: custEmail.trim().toLowerCase() })
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || 'Sign-in failed. Please try again.');
      }
      const data = await response.json();
      // Store guest details before login so AuthContext picks them up
      localStorage.setItem('guestName', custName.trim());
      localStorage.setItem('guestEmail', custEmail.trim().toLowerCase());
      login(data.token, 'CUSTOMER', data.username);
      navigate('/pos');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickLogin = (user, pass) => {
    setUsername(user);
    setPassword(pass);
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-logo">
          <span className="login-logo-icon">☕</span>
          <h2>AromaPOS</h2>
          <p>Premium Cafe Management System</p>
        </div>

        {/* Mode Toggle */}
        <div style={{ display: 'flex', background: 'var(--bg-cream)', borderRadius: '12px', padding: '4px', marginBottom: '24px', gap: '4px' }}>
          <button
            onClick={() => { setMode('customer'); setError(''); }}
            style={{
              flex: 1, padding: '10px', border: 'none', borderRadius: '9px', cursor: 'pointer',
              background: mode === 'customer' ? 'var(--primary-coffee)' : 'transparent',
              color: mode === 'customer' ? 'white' : 'var(--text-secondary)',
              fontWeight: mode === 'customer' ? '700' : '500',
              fontSize: '13px', transition: 'all 0.2s'
            }}
          >
            👤 Customer
          </button>
          <button
            onClick={() => { setMode('staff'); setError(''); }}
            style={{
              flex: 1, padding: '10px', border: 'none', borderRadius: '9px', cursor: 'pointer',
              background: mode === 'staff' ? 'var(--primary-coffee)' : 'transparent',
              color: mode === 'staff' ? 'white' : 'var(--text-secondary)',
              fontWeight: mode === 'staff' ? '700' : '500',
              fontSize: '13px', transition: 'all 0.2s'
            }}
          >
            🔐 Staff
          </button>
        </div>

        {error && <div className="login-error-badge">{error}</div>}

        {mode === 'customer' ? (
          /* ── Customer Sign-In Form ── */
          <form onSubmit={handleCustomerLogin} className="login-form">
            <div style={{ textAlign: 'center', marginBottom: '20px' }}>
              <p style={{ color: 'var(--text-secondary)', fontSize: '14px', lineHeight: 1.5 }}>
                Welcome! Enter your name and email to access the menu, track your orders, and use coupon codes.
              </p>
            </div>
            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label style={{ color: 'var(--primary-coffee-dark)' }}>Your Name</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. John Doe"
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                required
              />
            </div>
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label style={{ color: 'var(--primary-coffee-dark)' }}>Email Address</label>
              <input
                type="email"
                className="form-control"
                placeholder="e.g. john@email.com"
                value={custEmail}
                onChange={(e) => setCustEmail(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '12px' }}
              disabled={isLoading}
            >
              {isLoading ? 'Signing In...' : 'Continue to Menu ☕'}
            </button>
            <p style={{ textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)', marginTop: '12px' }}>
              No password needed. Your profile is saved securely by email.
            </p>
          </form>
        ) : (
          /* ── Staff Sign-In Form ── */
          <>
            <form onSubmit={handleStaffLogin} className="login-form">
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label style={{ color: 'var(--primary-coffee-dark)' }}>Username</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. admin, kitchen"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label style={{ color: 'var(--primary-coffee-dark)' }}>Password</label>
                <input
                  type="password"
                  className="form-control"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', padding: '12px' }}
                disabled={isLoading}
              >
                {isLoading ? 'Signing In...' : 'Log In 🔓'}
              </button>
            </form>

            <div className="quick-login-divider">
              <span>Quick Login Shortcuts</span>
            </div>
            <div className="quick-login-grid">
              <button className="quick-login-btn" onClick={() => handleQuickLogin('admin', 'admin123')}>
                <span style={{ fontSize: '20px' }}>📊</span>
                <span style={{ fontWeight: '600' }}>Admin</span>
                <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>admin / admin123</span>
              </button>
              <button className="quick-login-btn" onClick={() => handleQuickLogin('kitchen', 'kitchen123')}>
                <span style={{ fontSize: '20px' }}>🍳</span>
                <span style={{ fontWeight: '600' }}>Kitchen</span>
                <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>kitchen / kitchen123</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
