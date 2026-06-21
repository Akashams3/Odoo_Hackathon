import React, { useState } from 'react';

const STATUS_CONFIG = {
  pending:    { label: 'Order Received',    icon: '📋', color: '#F59E0B', bg: '#FEF3C7' },
  preparing:  { label: 'Being Prepared',    icon: '🍳', color: '#F97316', bg: '#FFEDD5' },
  ready:      { label: 'Ready for Pickup',  icon: '✅', color: '#10B981', bg: '#D1FAE5' },
  completed:  { label: 'Order Completed',   icon: '🎉', color: '#6366F1', bg: '#EDE9FE' },
  cancelled:  { label: 'Order Cancelled',   icon: '❌', color: '#EF4444', bg: '#FEE2E2' },
};

export default function CustomerProfileModal({ isOpen, onClose, user, updateProfilePic, updateGuestDetails }) {
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' or 'avatar'
  
  // Avatar & Guest Details state
  const [url, setUrl] = useState(user?.profilePic || '');
  const [guestName, setGuestName] = useState(user?.guestName || '');
  const [guestEmail, setGuestEmail] = useState(user?.guestEmail || '');
  const [savingPic, setSavingPic] = useState(false);

  // Orders state
  const [email, setEmail] = useState(user?.guestEmail || user?.username || '');
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orders, setOrders] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);

  if (!isOpen) return null;

  const handleSaveProfile = async () => {
    setSavingPic(true);
    try {
      const res = await fetch(`http://localhost:5000/api/auth/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ username: user.username, profilePic: url })
      });
      if (res.ok) {
        updateProfilePic(url);
      }
    } catch (e) {
      console.error(e);
    }
    if (guestEmail) {
      try {
        await fetch(`http://localhost:5000/api/customers/profile`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}` },
          body: JSON.stringify({ name: guestName, email: guestEmail })
        });
      } catch (err) {
        console.error('Failed to save to mysql', err);
      }
    }
    
    if (updateGuestDetails) {
      updateGuestDetails(guestName, guestEmail);
      if (!email && guestEmail) setEmail(guestEmail); // auto-fill tracking email
    }
    
    setSavingPic(false);
    onClose();
  };

  const handleFetchOrders = async (e) => {
    e.preventDefault();
    if (!email) return;
    setLoadingOrders(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/customers/orders?email=${encodeURIComponent(email)}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      } else {
        setOrders([]);
      }
      setHasSearched(true);
    } catch (err) {
      console.error('Error fetching orders:', err);
    }
    setLoadingOrders(false);
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 10000 }}>
      <div className="modal-content" style={{ maxWidth: '600px', padding: '0', overflow: 'hidden' }}>
        
        {/* Header */}
        <div className="modal-header" style={{ padding: '24px 24px 16px', background: 'var(--bg-cream-dark)' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {user?.profilePic ? (
              <img src={user.profilePic} alt="Profile" style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }} />
            ) : (
              <span style={{ fontSize: '24px' }}>👤</span>
            )}
            My Profile
          </h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-light)', background: 'var(--bg-cream-dark)' }}>
          <button 
            style={{ flex: 1, padding: '12px', background: 'none', border: 'none', borderBottom: activeTab === 'orders' ? '3px solid var(--primary-coffee)' : '3px solid transparent', fontWeight: activeTab === 'orders' ? 'bold' : 'normal', color: activeTab === 'orders' ? 'var(--primary-coffee)' : 'var(--text-secondary)', cursor: 'pointer' }}
            onClick={() => setActiveTab('orders')}
          >
            Track Order
          </button>
          <button 
            style={{ flex: 1, padding: '12px', background: 'none', border: 'none', borderBottom: activeTab === 'avatar' ? '3px solid var(--primary-coffee)' : '3px solid transparent', fontWeight: activeTab === 'avatar' ? 'bold' : 'normal', color: activeTab === 'avatar' ? 'var(--primary-coffee)' : 'var(--text-secondary)', cursor: 'pointer' }}
            onClick={() => setActiveTab('avatar')}
          >
            Profile Settings
          </button>
        </div>

        {/* Body */}
        <div className="modal-body" style={{ padding: '24px', minHeight: '300px', maxHeight: '60vh', overflowY: 'auto' }}>
          
          {activeTab === 'avatar' && (
            <div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '16px' }}>
                Sign in with your details so you don't have to enter them at checkout.
              </p>
              
              <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '8px' }}>Your Name</label>
                  <input 
                    type="text" 
                    className="info-input" 
                    placeholder="E.g. Alex" 
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    style={{ width: '100%' }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '8px' }}>Email Address</label>
                  <input 
                    type="email" 
                    className="info-input" 
                    placeholder="alex@example.com" 
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    style={{ width: '100%' }}
                  />
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--border-light)', margin: '24px 0' }}></div>

              <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '16px' }}>Personalize your POS experience with a custom avatar.</p>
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
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button className="btn btn-primary" onClick={handleSaveProfile} disabled={savingPic}>
                  {savingPic ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '16px' }}>
                Enter the email address you used during checkout to track your live orders and view history.
              </p>
              {hasSearched ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
                  <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
                    Showing results for <strong>{email}</strong>
                  </span>
                  <button 
                    className="btn btn-secondary" 
                    onClick={() => {
                      setHasSearched(false);
                      setOrders([]);
                    }}
                    style={{ padding: '6px 12px', fontSize: '13px' }}
                  >
                    ⬅ Back to Search
                  </button>
                </div>
              ) : (
                <form onSubmit={handleFetchOrders} style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
                  <input 
                    type="email" 
                    className="info-input" 
                    placeholder="Email Address" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button type="submit" className="btn btn-primary" disabled={loadingOrders}>
                    {loadingOrders ? 'Searching...' : 'Track Orders'}
                  </button>
                </form>
              )}

              {hasSearched && orders.length === 0 && (
                <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--text-muted)' }}>
                  <span style={{ fontSize: '32px', display: 'block', marginBottom: '12px' }}>📭</span>
                  No orders found for this email.
                </div>
              )}

              {orders.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {orders.map(order => {
                    const statusCfg = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending;
                    return (
                      <div key={order.id} style={{ 
                        padding: '16px', 
                        border: '1px solid var(--border-light)', 
                        borderRadius: '8px',
                        background: 'var(--bg-cream-light)'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                          <div>
                            <h4 style={{ margin: '0 0 4px', fontSize: '15px' }}>Order #{order.order_number}</h4>
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                              {new Date(order.created_at).toLocaleString()}
                            </span>
                          </div>
                          <span style={{ 
                            background: statusCfg.bg, 
                            color: statusCfg.color, 
                            padding: '4px 10px', 
                            borderRadius: '12px', 
                            fontSize: '12px', 
                            fontWeight: 'bold',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}>
                            {statusCfg.icon} {statusCfg.label}
                          </span>
                        </div>
                        <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                          {order.items_summary}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed var(--border-light)', paddingTop: '12px' }}>
                          <span style={{ fontSize: '13px', fontWeight: '500' }}>
                            {order.type === 'dine-in' ? `Table ${order.table_number}` : 'Takeaway'}
                          </span>
                          <span style={{ fontWeight: 'bold', color: 'var(--text-main)' }}>
                            ${parseFloat(order.total).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
