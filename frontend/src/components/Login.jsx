import React, { useState } from 'react';

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    // Demo role credentials
    const credentials = {
      cashier: { username: 'cashier', password: '123', role: 'cashier' },
      manager: { username: 'manager', password: '123', role: 'manager' },
      kitchen: { username: 'kitchen', password: '123', role: 'kitchen' }
    };

    let matchedRole = null;
    const inputUser = username.toLowerCase().trim();
    
    if (credentials[inputUser] && credentials[inputUser].password === password) {
      matchedRole = credentials[inputUser].role;
    }

    if (matchedRole) {
      onLogin(matchedRole);
    } else {
      setError('Invalid username or password. (Demo Hint: username is role, password is "123")');
    }
  };

  const handleQuickLogin = (role) => {
    onLogin(role);
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-logo">
          <span className="login-logo-icon">☕</span>
          <h2>AromaPOS</h2>
          <p>Premium Cafe Management System</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          {error && <div className="login-error-badge">{error}</div>}
          
          <div className="form-group" style={{ marginBottom: '14px' }}>
            <label style={{ color: 'var(--primary-coffee-dark)' }}>Username</label>
            <input 
              type="text" 
              className="form-control" 
              placeholder="e.g. cashier, manager, kitchen" 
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
              placeholder="e.g. 123" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '12px' }}>
            Log In 🔓
          </button>
        </form>

        <div className="quick-login-divider">
          <span>Demo Role Shortcuts</span>
        </div>

        <div className="quick-login-grid">
          <button className="quick-login-btn" onClick={() => handleQuickLogin('cashier')}>
            <span style={{ fontSize: '20px' }}>🛒</span>
            <span style={{ fontWeight: '600' }}>Cashier</span>
            <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>cashier / 123</span>
          </button>
          <button className="quick-login-btn" onClick={() => handleQuickLogin('kitchen')}>
            <span style={{ fontSize: '20px' }}>🍳</span>
            <span style={{ fontWeight: '600' }}>Kitchen</span>
            <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>kitchen / 123</span>
          </button>
          <button className="quick-login-btn" onClick={() => handleQuickLogin('manager')}>
            <span style={{ fontSize: '20px' }}>📊</span>
            <span style={{ fontWeight: '600' }}>Manager</span>
            <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>manager / 123</span>
          </button>
        </div>
      </div>
    </div>
  );
}
