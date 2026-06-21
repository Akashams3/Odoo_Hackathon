import React, { useEffect, useState, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useLocation, NavLink } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import FloorPlanEditor from './pages/FloorPlanEditor';
import { AuthProvider, useAuth } from './context/AuthContext';
import POSTerminal from './components/POSTerminal';
import KitchenQueue from './components/KitchenQueue';
import MenuManager from './components/MenuManager';
import Analytics from './components/Analytics';
import CustomerView from './pages/CustomerView';
import CustomerProfileModal from './components/CustomerProfileModal';

const API_BASE_URL = 'http://localhost:5000/api';

// ─── Route Protection ────────────────────────────────────────────────────────
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Redirect to appropriate home page for role
    if (user.role === 'CASHIER' || user.role === 'CUSTOMER') return <Navigate to="/pos" replace />;
    if (user.role === 'KITCHEN') return <Navigate to="/kitchen" replace />;
    return <Navigate to="/admin/analytics" replace />;
  }
  return children;
};

// ─── Profile Picture Editor Component ──────────────────────────────────────────
function ProfilePictureEditor({ isOpen, onClose, user, updateProfilePic }) {
  const [url, setUrl] = useState(user?.profilePic || '');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSave = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/auth/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ username: user.username, profilePic: url })
      });
      if (res.ok) {
        updateProfilePic(url);
        onClose();
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 10000 }}>
      <div className="modal-content" style={{ maxWidth: '400px', padding: '24px' }}>
        <div className="modal-header">
          <h3>Edit Profile Picture</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '8px' }}>
            Image URL
          </label>
          <input 
            type="text" 
            className="info-input" 
            placeholder="https://example.com/avatar.png" 
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            style={{ width: '100%', marginBottom: '24px' }}
          />
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
            <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSave} disabled={loading}>
              {loading ? 'Saving...' : 'Save Avatar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Admin Layout (Dashboard / Floor Plan / Menu Manager ONLY) ──────────────
function AdminLayout({ children }) {
  const { user, logout, updateProfilePic } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);

  // Admin Marketing Popup State
  const [inactiveCustomers, setInactiveCustomers] = useState([]);
  const [isMarketingPopupOpen, setIsMarketingPopupOpen] = useState(false);
  const [customMessage, setCustomMessage] = useState('');
  const [sendingPromoId, setSendingPromoId] = useState(null);
  const [sentPromoIds, setSentPromoIds] = useState(new Set());

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Check for inactive customers on mount
  useEffect(() => {
    const checkInactiveCustomers = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_BASE_URL}/customers/inactive`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const customers = await res.json();
          if (customers.length > 0) {
            setInactiveCustomers(customers);
            setIsMarketingPopupOpen(true);
          }
        }
      } catch (err) {
        console.error('Failed to check inactive customers', err);
      }
    };
    checkInactiveCustomers();
  }, []);

  const sendPromoEmail = async (customerId) => {
    setSendingPromoId(customerId);
    try {
      const res = await fetch(`${API_BASE_URL}/customers/send-promo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ customerId, customMessage })
      });
      if (res.ok) {
        setSentPromoIds(prev => new Set(prev).add(customerId));
      }
    } catch (err) {
      console.error('Error sending promo:', err);
    }
    setSendingPromoId(null);
  };

  // Admin sees ONLY: Dashboard, Floor Plan, Menu Manager, Customers
  const navItems = [
    { path: '/admin/analytics', icon: '📊', label: 'Dashboard' },
    { path: '/admin/floors', icon: '🏠', label: 'Floor Plan' },
    { path: '/admin/menu', icon: '🍔', label: 'Menu Manager' },
    { path: '/admin/customers', icon: '👥', label: 'Customers' },
  ];

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="sidebar-brand">
          <span className="sidebar-brand-icon">☕</span>
          <div>
            <h3 className="sidebar-brand-name">AromaPOS</h3>
            <span className="sidebar-brand-sub">Admin Panel</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <span className="sidebar-link-icon">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user" onClick={() => setIsProfileEditorOpen(true)} style={{ cursor: 'pointer' }} title="Click to edit profile picture">
            {user?.profilePic ? (
              <img src={user.profilePic} alt="Profile" style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover' }} />
            ) : (
              <div className="sidebar-user-avatar">
                {(user?.username || 'A').charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <div className="sidebar-user-name">{user?.username || 'Admin'}</div>
              <div className="sidebar-user-role">{user?.role || 'ADMIN'}</div>
            </div>
          </div>
          <button className="sidebar-logout-btn" onClick={handleLogout}>
            🚪 Sign Out
          </button>
        </div>
      </aside>

      <main className="admin-main">
        {children}
      </main>

      <ProfilePictureEditor 
        isOpen={isProfileEditorOpen} 
        onClose={() => setIsProfileEditorOpen(false)} 
        user={user} 
        updateProfilePic={updateProfilePic} 
      />

      {/* Admin Marketing / Retention Popup */}
      {isMarketingPopupOpen && (
        <div className="modal-overlay" style={{ zIndex: 9999 }}>
          <div className="modal-content" style={{ maxWidth: '600px', width: '90%', padding: '30px' }}>
            <div className="modal-header">
              <h3 style={{ color: 'var(--primary-coffee)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '24px' }}>📣</span> Retention Alert
              </h3>
              <button className="modal-close" onClick={() => setIsMarketingPopupOpen(false)}>×</button>
            </div>
            <div className="modal-body" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>
                You have <strong>{inactiveCustomers.length}</strong> customers who haven't ordered in a week! Send them a manual promotional email with a 10% discount to win them back.
              </p>

              <div style={{ marginBottom: '20px', padding: '16px', background: 'var(--bg-cream)', borderRadius: '8px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '8px', color: 'var(--text-main)' }}>
                  Include a Custom Message (Optional)
                </label>
                <textarea 
                  className="info-input" 
                  placeholder="e.g., Come back and get a free pastry!" 
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  style={{ width: '100%', marginBottom: '8px', minHeight: '60px' }}
                />
                <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Write a custom message to attach to your email.</p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {inactiveCustomers.map(customer => (
                  <div key={customer.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', border: '1px solid var(--border-light)', borderRadius: '8px' }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '14px' }}>{customer.name}</h4>
                      <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>{customer.email} • {customer.days_inactive} days ago</p>
                    </div>
                    <button 
                      className={`btn ${sentPromoIds.has(customer.id) ? 'btn-secondary' : 'btn-primary'}`} 
                      onClick={() => sendPromoEmail(customer.id)}
                      disabled={sendingPromoId === customer.id || sentPromoIds.has(customer.id)}
                      style={{ padding: '6px 16px', fontSize: '13px' }}
                    >
                      {sendingPromoId === customer.id ? 'Sending...' : sentPromoIds.has(customer.id) ? 'Sent! ✓' : 'Send Promo Email'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="modal-footer" style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setIsMarketingPopupOpen(false)}>Close Window</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Customer Layout (POS Terminal ONLY) ────────────────────────────────────
function CustomerLayout({ children }) {
  const { user, logout, updateProfilePic, updateGuestDetails } = useAuth();
  const navigate = useNavigate();
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-cream)', display: 'flex', flexDirection: 'column' }}>
      <header className="simple-topbar" style={{ zIndex: 10 }}>
        <div className="simple-topbar-brand">
          <span style={{ fontSize: '22px' }}>☕</span>
          <span style={{ fontWeight: '700', fontSize: '16px', color: 'var(--primary-coffee)' }}>AromaPOS</span>
          <span style={{
            background: 'rgba(139,90,43,0.1)',
            color: 'var(--primary-coffee)',
            padding: '2px 10px',
            borderRadius: '20px',
            fontSize: '12px',
            fontWeight: '600'
          }}>
            🛒 POS Terminal
          </span>
        </div>
        <div className="simple-topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div onClick={() => setIsProfileEditorOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', background: 'rgba(139,90,43,0.05)', padding: '4px 12px', borderRadius: '24px', border: '1px solid rgba(139,90,43,0.1)' }} title="View Profile & Track Orders">
            {user?.profilePic ? (
              <img src={user.profilePic} alt="Profile" style={{ width: '30px', height: '30px', borderRadius: '50%', objectFit: 'cover' }} />
            ) : (
              <span style={{ fontSize: '20px' }}>👤</span>
            )}
            <span style={{ fontSize: '13px', color: 'var(--text-main)', fontWeight: '600' }}>
              My Profile
            </span>
          </div>
          <button className="sidebar-logout-btn" onClick={() => navigate('/login')} style={{ padding: '6px 14px', fontSize: '13px' }}>
            ⬅ Back
          </button>
        </div>
      </header>
      <div style={{ flex: 1 }}>
        {children}
      </div>
      <CustomerProfileModal isOpen={isProfileEditorOpen} onClose={() => setIsProfileEditorOpen(false)} user={user} updateProfilePic={updateProfilePic} updateGuestDetails={updateGuestDetails} />
    </div>
  );
}

// ─── Kitchen Layout (Kitchen Queue ONLY — no navigation) ─────────────────────
function KitchenLayout({ children }) {
  const { user, logout, updateProfilePic } = useAuth();
  const navigate = useNavigate();
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-cream)' }}>
      <header className="simple-topbar">
        <div className="simple-topbar-brand">
          <span style={{ fontSize: '22px' }}>☕</span>
          <span style={{ fontWeight: '700', fontSize: '16px', color: 'var(--primary-coffee)' }}>AromaPOS</span>
          <span style={{
            background: 'rgba(231,111,81,0.1)',
            color: '#E76F51',
            padding: '2px 10px',
            borderRadius: '20px',
            fontSize: '12px',
            fontWeight: '600'
          }}>
            🍳 Kitchen Display
          </span>
        </div>
        <div className="simple-topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div onClick={() => setIsProfileEditorOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }} title="Click to edit profile picture">
            {user?.profilePic ? (
              <img src={user.profilePic} alt="Profile" style={{ width: '30px', height: '30px', borderRadius: '50%', objectFit: 'cover' }} />
            ) : (
              <span style={{ fontSize: '20px' }}>👨‍🍳</span>
            )}
            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              {user?.username} <span style={{ fontSize: '11px', opacity: 0.6 }}>({user?.role})</span>
            </span>
          </div>
          <button className="sidebar-logout-btn" onClick={handleLogout} style={{ padding: '6px 14px', fontSize: '13px' }}>
            🚪 Sign Out
          </button>
        </div>
      </header>
      {children}
    </div>
  );
}

// ─── Simple Layout (generic, for customer view) ───────────────────────────────
function SimpleLayout({ children, title, icon }) {
  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0f1117' }}>
      <header className="simple-topbar" style={{ background: 'rgba(15,17,23,0.95)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <div className="simple-topbar-brand">
          <span style={{ fontSize: '22px' }}>☕</span>
          <span style={{ fontWeight: '700', fontSize: '16px', color: '#D2691E' }}>AromaCafé</span>
          <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px' }}>{icon} {title}</span>
        </div>
      </header>
      {children}
    </div>
  );
}

// ─── Page Components ─────────────────────────────────────────────────────────

function POSPage() {
  const [menuItems, setMenuItems] = useState([]);
  const [categories, setCategories] = useState([]);

  const fetchData = useCallback(async () => {
    const token = localStorage.getItem('token');
    const headers = { 'Authorization': `Bearer ${token}` };
    try {
      const [menuRes, catRes] = await Promise.all([
        fetch(`${API_BASE_URL}/menu`, { headers }),
        fetch(`${API_BASE_URL}/categories`, { headers })
      ]);
      if (menuRes.ok) setMenuItems(await menuRes.json());
      if (catRes.ok) setCategories(await catRes.json());
    } catch (err) {
      console.error('Error fetching POS data:', err);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  return (
    <POSTerminal
      menuItems={menuItems}
      categories={categories}
      apiBaseUrl={API_BASE_URL}
      onOrderPlaced={() => fetchData()}
    />
  );
}

function KitchenPage() {
  const [orders, setOrders] = useState([]);

  const fetchOrders = useCallback(async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE_URL}/orders`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setOrders(await res.json());
    } catch (err) {
      console.error('Error fetching orders:', err);
    }
  }, []);

  useEffect(() => {
    fetchOrders();

    const ws = new WebSocket('ws://localhost:5000/ws');
    ws.onopen = () => console.log('[WS] Kitchen connected');
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'order:new' || msg.type === 'order:status') {
          // Instantly refresh orders when a WebSocket event arrives
          fetchOrders();
        }
      } catch (err) {}
    };
    
    // Fallback polling just in case WS drops silently
    const interval = setInterval(fetchOrders, 10000);
    
    return () => {
      clearInterval(interval);
      ws.close();
    };
  }, [fetchOrders]);

  const handleStatusChange = async (orderId, newStatus) => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) fetchOrders();
    } catch (err) {
      console.error('Error updating order status:', err);
    }
  };

  return (
    <div style={{ padding: '24px' }}>
      <KitchenQueue orders={orders} onStatusChange={handleStatusChange} />
    </div>
  );
}

function MenuPage() {
  const [menuItems, setMenuItems] = useState([]);
  const [categories, setCategories] = useState([]);

  const fetchData = useCallback(async () => {
    const token = localStorage.getItem('token');
    const headers = { 'Authorization': `Bearer ${token}` };
    try {
      const [menuRes, catRes] = await Promise.all([
        fetch(`${API_BASE_URL}/menu`, { headers }),
        fetch(`${API_BASE_URL}/categories`, { headers })
      ]);
      if (menuRes.ok) setMenuItems(await menuRes.json());
      if (catRes.ok) setCategories(await catRes.json());
    } catch (err) {
      console.error('Error fetching menu data:', err);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  return (
    <div style={{ padding: '24px' }}>
      <MenuManager
        menuItems={menuItems}
        categories={categories}
        onMenuUpdated={fetchData}
        apiBaseUrl={API_BASE_URL}
      />
    </div>
  );
}

function AnalyticsPage() {
  const [orders, setOrders] = useState([]);

  const fetchOrders = useCallback(async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE_URL}/orders`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setOrders(await res.json());
    } catch (err) {
      console.error('Error fetching orders:', err);
    }
  }, []);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  return (
    <div style={{ padding: '24px' }}>
      <Analytics apiBaseUrl={API_BASE_URL} orders={orders} />
    </div>
  );
}

function FloorPage() {
  return (
    <div style={{ height: '100%' }}>
      <FloorPlanEditor apiBaseUrl={API_BASE_URL} />
    </div>
  );
}

// ─── Customers Page ────────────────────────────────────────────────────────────
function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [customMessage, setCustomMessage] = useState('');
  const [sendingPromoId, setSendingPromoId] = useState(null);
  const [sentPromoIds, setSentPromoIds] = useState(new Set());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_BASE_URL}/customers`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) setCustomers(await res.json());
      } catch (err) {
        console.error('Error fetching customers:', err);
      }
    };
    fetchCustomers();
  }, []);

  const openPromoModal = (customer) => {
    setSelectedCustomer(customer);
    setCustomMessage('');
    setIsModalOpen(true);
  };

  const sendPromoEmail = async () => {
    if (!selectedCustomer) return;
    setSendingPromoId(selectedCustomer.id);
    try {
      const res = await fetch(`${API_BASE_URL}/customers/send-promo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ customerId: selectedCustomer.id, customMessage })
      });
      if (res.ok) {
        setSentPromoIds(prev => new Set(prev).add(selectedCustomer.id));
        setIsModalOpen(false);
      }
    } catch (err) {
      console.error('Error sending promo:', err);
    }
    setSendingPromoId(null);
  };

  return (
    <div style={{ padding: '24px' }}>
      <h2 style={{ color: 'var(--primary-coffee)', marginBottom: '24px' }}>Customer Management</h2>
      <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: 'var(--bg-cream-dark)', color: 'var(--text-secondary)', fontSize: '13px', textTransform: 'uppercase' }}>
              <th style={{ padding: '16px' }}>Name</th>
              <th style={{ padding: '16px' }}>Email</th>
              <th style={{ padding: '16px' }}>Phone</th>
              <th style={{ padding: '16px' }}>Total Orders</th>
              <th style={{ padding: '16px', textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {customers.map(c => (
              <tr key={c.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                <td style={{ padding: '16px', fontWeight: '500' }}>{c.name || 'N/A'}</td>
                <td style={{ padding: '16px', color: 'var(--text-secondary)' }}>{c.email || 'N/A'}</td>
                <td style={{ padding: '16px', color: 'var(--text-secondary)' }}>{c.phone || 'N/A'}</td>
                <td style={{ padding: '16px' }}>
                  <span style={{ background: 'var(--accent-gold)', color: 'white', padding: '4px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 'bold' }}>
                    {c.total_orders}
                  </span>
                </td>
                <td style={{ padding: '16px', textAlign: 'right' }}>
                  <button 
                    className={`btn ${sentPromoIds.has(c.id) ? 'btn-secondary' : 'btn-primary'}`} 
                    style={{ padding: '6px 12px', fontSize: '12px' }}
                    onClick={() => openPromoModal(c)}
                    disabled={sentPromoIds.has(c.id) || !c.email}
                  >
                    {!c.email ? 'No Email' : sentPromoIds.has(c.id) ? 'Sent! ✓' : 'Send Promo Email'}
                  </button>
                </td>
              </tr>
            ))}
            {customers.length === 0 && (
              <tr>
                <td colSpan="5" style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>No customers found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {isModalOpen && selectedCustomer && (
        <div className="modal-overlay" style={{ zIndex: 10000 }}>
          <div className="modal-content" style={{ maxWidth: '400px', padding: '24px' }}>
            <div className="modal-header">
              <h3>Send Promo to {selectedCustomer.name}</h3>
              <button className="modal-close" onClick={() => setIsModalOpen(false)}>×</button>
            </div>
            <div className="modal-body">
              <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '16px' }}>
                This will instantly email a unique 10% coupon to <strong>{selectedCustomer.email}</strong>.
              </p>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '8px' }}>
                Custom Message (Optional)
              </label>
              <textarea 
                className="info-input" 
                placeholder="e.g., Come back and get a free pastry!" 
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                style={{ width: '100%', marginBottom: '24px', minHeight: '80px' }}
              />
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Cancel</button>
                <button 
                  className="btn btn-primary" 
                  onClick={sendPromoEmail}
                  disabled={sendingPromoId === selectedCustomer.id}
                >
                  {sendingPromoId === selectedCustomer.id ? 'Sending...' : 'Send Coupon Now'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Role-Based Default Redirect ─────────────────────────────────────────────
function RoleRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'CUSTOMER') return <Navigate to="/pos" replace />;
  if (user.role === 'KITCHEN') return <Navigate to="/kitchen" replace />;
  return <Navigate to="/admin/analytics" replace />;
}

// ─── App Routes ───────────────────────────────────────────────────────────────
function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage apiBaseUrl={API_BASE_URL} />} />

      {/* Admin-only routes — Dashboard, Floor Plan, Menu Manager, Customers */}
      <Route path="/admin/analytics" element={
        <ProtectedRoute allowedRoles={['ADMIN']}>
          <AdminLayout><AnalyticsPage /></AdminLayout>
        </ProtectedRoute>
      } />
      <Route path="/admin/floors" element={
        <ProtectedRoute allowedRoles={['ADMIN']}>
          <AdminLayout><FloorPage /></AdminLayout>
        </ProtectedRoute>
      } />
      <Route path="/admin/menu" element={
        <ProtectedRoute allowedRoles={['ADMIN']}>
          <AdminLayout><MenuPage /></AdminLayout>
        </ProtectedRoute>
      } />
      <Route path="/admin/customers" element={
        <ProtectedRoute allowedRoles={['ADMIN']}>
          <AdminLayout><CustomersPage /></AdminLayout>
        </ProtectedRoute>
      } />

      {/* POS — Customer only */}
      <Route path="/pos" element={
        <ProtectedRoute allowedRoles={['CUSTOMER', 'ADMIN']}>
          <CustomerLayout><POSPage /></CustomerLayout>
        </ProtectedRoute>
      } />

      {/* Kitchen — Kitchen staff only */}
      <Route path="/kitchen" element={
        <ProtectedRoute allowedRoles={['KITCHEN', 'ADMIN']}>
          <KitchenLayout><KitchenPage /></KitchenLayout>
        </ProtectedRoute>
      } />

      {/* Customer View — public, no auth required */}
      <Route path="/customer" element={
        <SimpleLayout title="Customer View" icon="👤">
          <CustomerView />
        </SimpleLayout>
      } />

      {/* Root redirect based on role */}
      <Route path="/" element={<RoleRedirect />} />

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  );
}
