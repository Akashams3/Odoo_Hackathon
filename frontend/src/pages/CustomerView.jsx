import React, { useState, useEffect, useRef, useCallback } from 'react';

const API_BASE_URL = 'http://localhost:5000/api';
const WS_URL = 'ws://localhost:5000/ws';

const STATUS_CONFIG = {
  pending:    { label: 'Order Received',    icon: '📋', color: '#F59E0B', bg: '#FEF3C7' },
  preparing:  { label: 'Being Prepared',    icon: '🍳', color: '#F97316', bg: '#FFEDD5' },
  ready:      { label: 'Ready for Pickup',  icon: '✅', color: '#10B981', bg: '#D1FAE5' },
  completed:  { label: 'Order Completed',   icon: '🎉', color: '#6366F1', bg: '#EDE9FE' },
  cancelled:  { label: 'Order Cancelled',   icon: '❌', color: '#EF4444', bg: '#FEE2E2' },
};

export default function CustomerView() {
  const [phase, setPhase] = useState('identify'); // 'identify' | 'dashboard'
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [customer, setCustomer] = useState(null);
  const [orderHistory, setOrderHistory] = useState([]);
  const [liveUpdates, setLiveUpdates] = useState([]);
  const [tables, setTables] = useState([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const wsRef = useRef(null);
  const reconnectRef = useRef(null);

  // WebSocket connection
  const connectWS = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;

    try {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        console.log('[WS] Connected to AromaPOS server');
        if (reconnectRef.current) {
          clearTimeout(reconnectRef.current);
          reconnectRef.current = null;
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'tables:all') {
            setTables(msg.data || []);
          } else if (msg.type === 'table:updated') {
            setTables(prev => prev.map(t => t.id === msg.data.id ? msg.data : t));
          } else if (msg.type === 'order:new') {
            const update = {
              id: Date.now(),
              type: 'new',
              icon: '🆕',
              message: `New order #${msg.data.order_number} placed${msg.data.customer_name ? ` by ${msg.data.customer_name}` : ''}`,
              timestamp: new Date().toLocaleTimeString(),
              status: 'pending',
              orderNumber: msg.data.order_number
            };
            setLiveUpdates(prev => [update, ...prev].slice(0, 20));
          } else if (msg.type === 'order:status') {
            const cfg = STATUS_CONFIG[msg.data.status] || { icon: '📦', label: msg.data.status };
            const update = {
              id: Date.now(),
              type: 'status',
              icon: cfg.icon,
              message: `Order #${msg.data.orderId}${msg.data.customerName ? ` (${msg.data.customerName})` : ''} is now ${cfg.label}`,
              timestamp: new Date().toLocaleTimeString(),
              status: msg.data.status,
              tableNumber: msg.data.tableNumber
            };
            setLiveUpdates(prev => [update, ...prev].slice(0, 20));

            // Refresh order history if this matches our customer
            if (customer) {
              fetchCustomerHistory(customer.id);
            }
          }
        } catch (e) {
          console.error('[WS] Parse error:', e);
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        console.log('[WS] Disconnected, reconnecting in 3s...');
        reconnectRef.current = setTimeout(connectWS, 3000);
      };

      ws.onerror = (err) => {
        console.error('[WS] Error:', err);
        ws.close();
      };
    } catch (err) {
      console.error('[WS] Failed to connect:', err);
      reconnectRef.current = setTimeout(connectWS, 3000);
    }
  }, [customer]);

  useEffect(() => {
    connectWS();
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  // Fetch order history for a customer
  const fetchCustomerHistory = useCallback(async (customerId) => {
    try {
      const res = await fetch(`${API_BASE_URL}/customers?phone=${encodeURIComponent(phone)}`);
      if (res.ok) {
        const data = await res.json();
        setOrderHistory(data.orders || []);
      }
    } catch (e) {
      console.error('Error refreshing history:', e);
    }
  }, [phone]);

  // Handle customer identification form
  const handleIdentify = async (e) => {
    e.preventDefault();
    setFormError('');
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName) { setFormError('Please enter your name.'); return; }
    if (!trimmedPhone || trimmedPhone.length < 7) { setFormError('Please enter a valid phone number.'); return; }

    setIsSubmitting(true);

    try {
      // Try to find existing customer
      const lookupRes = await fetch(`${API_BASE_URL}/customers?phone=${encodeURIComponent(trimmedPhone)}`);

      if (lookupRes.ok) {
        // Customer found
        const existingCustomer = await lookupRes.json();
        setCustomer(existingCustomer);
        setOrderHistory(existingCustomer.orders || []);
        setPhase('dashboard');
      } else if (lookupRes.status === 404) {
        // Customer not found — create new one
        const createRes = await fetch(`${API_BASE_URL}/customers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: trimmedName, phone: trimmedPhone })
        });

        if (createRes.ok) {
          const newCustomer = await createRes.json();
          setCustomer({ ...newCustomer, name: trimmedName, phone: trimmedPhone });
          setOrderHistory([]);
          setPhase('dashboard');
        } else {
          const err = await createRes.json();
          setFormError(err.error || 'Could not create customer. Please try again.');
        }
      } else {
        setFormError('Connection error. Please try again.');
      }
    } catch (err) {
      console.error('Error identifying customer:', err);
      setFormError('Could not connect to server. Please check your connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    setPhase('identify');
    setCustomer(null);
    setOrderHistory([]);
    setName('');
    setPhone('');
    setFormError('');
  };

  // ─── Identification Phase ────────────────────────────────────────────────
  if (phase === 'identify') {
    return (
      <div style={{
        minHeight: 'calc(100vh - 60px)',
        background: 'linear-gradient(135deg, #1a0a00 0%, #2d1a00 40%, #1a2a1a 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px'
      }}>
        <div style={{
          background: 'rgba(255,255,255,0.03)',
          backdropFilter: 'blur(20px)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '24px',
          padding: '48px 40px',
          width: '100%',
          maxWidth: '460px',
          boxShadow: '0 32px 64px rgba(0,0,0,0.4)'
        }}>
          {/* Logo */}
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <div style={{
              width: '72px', height: '72px',
              background: 'linear-gradient(135deg, #8B5A2B, #D2691E)',
              borderRadius: '50%',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '32px', margin: '0 auto 16px'
            }}>☕</div>
            <h1 style={{ fontFamily: 'Outfit', fontSize: '28px', color: '#fff', margin: '0 0 8px' }}>Welcome to AromaCafé</h1>
            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '14px', margin: 0 }}>
              Enter your details to track your orders & view live updates
            </p>
          </div>

          {/* WS Status */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            background: wsConnected ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
            border: `1px solid ${wsConnected ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
            borderRadius: '8px', padding: '8px 12px', marginBottom: '24px'
          }}>
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              background: wsConnected ? '#10B981' : '#EF4444',
              animation: wsConnected ? 'pulse 2s infinite' : 'none',
              flexShrink: 0
            }} />
            <span style={{ fontSize: '12px', color: wsConnected ? '#6EE7B7' : '#FCA5A5' }}>
              {wsConnected ? '🔴 Live updates connected' : '⏳ Connecting to live updates...'}
            </span>
          </div>

          {/* Form */}
          <form onSubmit={handleIdentify} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', color: 'rgba(255,255,255,0.6)', marginBottom: '6px', fontFamily: 'Outfit' }}>
                Full Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Arjun Sharma"
                required
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  background: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: '10px',
                  color: '#fff',
                  fontSize: '15px',
                  fontFamily: 'Outfit',
                  outline: 'none',
                  boxSizing: 'border-box',
                  transition: 'border-color 0.2s'
                }}
                onFocus={e => e.target.style.borderColor = '#8B5A2B'}
                onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.15)'}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', color: 'rgba(255,255,255,0.6)', marginBottom: '6px', fontFamily: 'Outfit' }}>
                Phone Number *
              </label>
              <input
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value.replace(/[^0-9+\-\s]/g, ''))}
                placeholder="e.g. +91 98765 43210"
                required
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  background: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: '10px',
                  color: '#fff',
                  fontSize: '15px',
                  fontFamily: 'Outfit',
                  outline: 'none',
                  boxSizing: 'border-box',
                  transition: 'border-color 0.2s'
                }}
                onFocus={e => e.target.style.borderColor = '#8B5A2B'}
                onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.15)'}
              />
              <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.3)', margin: '4px 0 0' }}>
                Used to look up your order history
              </p>
            </div>

            {formError && (
              <div style={{
                background: 'rgba(239,68,68,0.15)',
                border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: '8px',
                padding: '10px 14px',
                color: '#FCA5A5',
                fontSize: '13px'
              }}>
                ⚠️ {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                padding: '14px',
                background: 'linear-gradient(135deg, #8B5A2B, #D2691E)',
                border: 'none',
                borderRadius: '10px',
                color: '#fff',
                fontSize: '16px',
                fontFamily: 'Outfit',
                fontWeight: '600',
                cursor: isSubmitting ? 'wait' : 'pointer',
                opacity: isSubmitting ? 0.7 : 1,
                transition: 'opacity 0.2s, transform 0.1s',
                marginTop: '4px'
              }}
              onMouseDown={e => { e.currentTarget.style.transform = 'scale(0.98)'; }}
              onMouseUp={e => { e.currentTarget.style.transform = 'scale(1)'; }}
            >
              {isSubmitting ? '⏳ Please wait...' : '🚀 Track My Orders'}
            </button>
          </form>
        </div>

        <style>{`
          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.4; }
          }
        `}</style>
      </div>
    );
  }

  // ─── Dashboard Phase ─────────────────────────────────────────────────────
  const freeTables = tables.filter(t => t.status === 'free');
  const occupiedTables = tables.filter(t => t.status === 'occupied');
  const reservedTables = tables.filter(t => t.status === 'reserved');

  return (
    <div style={{ minHeight: 'calc(100vh - 60px)', background: '#0f1117', padding: '24px' }}>

      {/* Customer Header */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(139,90,43,0.3) 0%, rgba(210,105,30,0.15) 100%)',
        border: '1px solid rgba(139,90,43,0.3)',
        borderRadius: '16px',
        padding: '20px 24px',
        marginBottom: '20px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{
            width: '52px', height: '52px',
            background: 'linear-gradient(135deg, #8B5A2B, #D2691E)',
            borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '22px', fontFamily: 'Outfit', fontWeight: '700', color: '#fff'
          }}>
            {customer?.name?.charAt(0).toUpperCase() || '?'}
          </div>
          <div>
            <div style={{ fontSize: '18px', fontWeight: '700', color: '#fff', fontFamily: 'Outfit' }}>
              {customer?.name}
            </div>
            <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.5)' }}>
              📞 {customer?.phone} · {orderHistory.length > 0 ? `${orderHistory.length} past orders` : 'New customer'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: '6px',
            background: wsConnected ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
            border: `1px solid ${wsConnected ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
            borderRadius: '20px', padding: '6px 12px'
          }}>
            <span style={{
              width: 7, height: 7, borderRadius: '50%',
              background: wsConnected ? '#10B981' : '#EF4444',
              animation: wsConnected ? 'pulse 2s infinite' : 'none'
            }} />
            <span style={{ fontSize: '12px', color: wsConnected ? '#6EE7B7' : '#FCA5A5' }}>
              {wsConnected ? 'Live' : 'Offline'}
            </span>
          </div>
          <button
            onClick={handleBack}
            style={{
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: '8px',
              padding: '8px 14px',
              color: 'rgba(255,255,255,0.7)',
              cursor: 'pointer',
              fontSize: '13px'
            }}
          >
            ← Back
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: '16px' }}>

        {/* Left Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* Live Updates Feed */}
          <div style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '16px',
            padding: '20px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontFamily: 'Outfit', fontSize: '16px', color: '#fff', margin: 0 }}>
                🔔 Live Kitchen Updates
              </h3>
              <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.3)' }}>
                {liveUpdates.length} events
              </span>
            </div>

            {liveUpdates.length === 0 ? (
              <div style={{
                textAlign: 'center', padding: '32px',
                color: 'rgba(255,255,255,0.3)', fontSize: '13px'
              }}>
                <div style={{ fontSize: '32px', marginBottom: '8px' }}>📡</div>
                <div>Waiting for live kitchen updates...</div>
                <div style={{ fontSize: '11px', marginTop: '4px', opacity: 0.7 }}>
                  Updates appear here when orders are placed or status changes
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '280px', overflowY: 'auto' }}>
                {liveUpdates.map((upd) => {
                  const cfg = STATUS_CONFIG[upd.status] || {};
                  return (
                    <div key={upd.id} style={{
                      display: 'flex', alignItems: 'flex-start', gap: '10px',
                      background: cfg.bg ? `${cfg.bg}15` : 'rgba(255,255,255,0.04)',
                      border: `1px solid ${cfg.color ? `${cfg.color}30` : 'rgba(255,255,255,0.08)'}`,
                      borderRadius: '10px', padding: '10px 12px',
                      animation: 'slideIn 0.3s ease'
                    }}>
                      <span style={{ fontSize: '18px', flexShrink: 0 }}>{upd.icon}</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '13px', color: '#fff' }}>{upd.message}</div>
                        {upd.tableNumber && (
                          <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', marginTop: '2px' }}>
                            Table {upd.tableNumber}
                          </div>
                        )}
                      </div>
                      <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.3)', whiteSpace: 'nowrap' }}>
                        {upd.timestamp}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Order History */}
          <div style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '16px',
            padding: '20px'
          }}>
            <h3 style={{ fontFamily: 'Outfit', fontSize: '16px', color: '#fff', margin: '0 0 16px' }}>
              📜 Your Order History
            </h3>

            {orderHistory.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px', color: 'rgba(255,255,255,0.3)', fontSize: '13px' }}>
                <div style={{ fontSize: '32px', marginBottom: '8px' }}>🛒</div>
                <div>No orders found for your account.</div>
                <div style={{ fontSize: '11px', marginTop: '4px', opacity: 0.7 }}>
                  Your future orders will appear here
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '400px', overflowY: 'auto' }}>
                {orderHistory.map((order) => {
                  const cfg = STATUS_CONFIG[order.status] || { icon: '📦', label: order.status, color: '#6B7280', bg: '#F3F4F6' };
                  return (
                    <div key={order.id} style={{
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: '12px',
                      padding: '14px 16px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                        <div>
                          <span style={{ fontFamily: 'Outfit', fontWeight: '700', color: '#D2691E', fontSize: '14px' }}>
                            #{order.order_number}
                          </span>
                          <span style={{
                            marginLeft: '10px',
                            background: `${cfg.color}20`,
                            color: cfg.color,
                            border: `1px solid ${cfg.color}40`,
                            borderRadius: '20px',
                            padding: '2px 10px',
                            fontSize: '11px',
                            fontWeight: '600'
                          }}>
                            {cfg.icon} {cfg.label}
                          </span>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ color: '#fff', fontWeight: '700', fontSize: '15px' }}>
                            ₹{Number(order.total).toFixed(2)}
                          </div>
                          <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.3)' }}>
                            {order.created_at ? new Date(order.created_at).toLocaleString() : '-'}
                          </div>
                        </div>
                      </div>
                      {order.items_summary && (
                        <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.4)' }}>
                          🍽️ {order.items_summary}
                        </div>
                      )}
                      <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.3)', marginTop: '6px', display: 'flex', gap: '12px' }}>
                        <span style={{ textTransform: 'capitalize' }}>{order.type === 'dine-in' ? `🪑 Dine-In (${order.table_number || '-'})` : '📦 Takeaway'}</span>
                        <span style={{ textTransform: 'uppercase' }}>💳 {order.payment_method}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column — Floor / Tables */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* Table Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            {[
              { label: 'Available', count: freeTables.length, color: '#10B981', bg: 'rgba(16,185,129,0.1)', icon: '🟢' },
              { label: 'Occupied', count: occupiedTables.length, color: '#F97316', bg: 'rgba(249,115,22,0.1)', icon: '🔴' },
              { label: 'Reserved', count: reservedTables.length, color: '#6366F1', bg: 'rgba(99,102,241,0.1)', icon: '🟡' },
            ].map(({ label, count, color, bg, icon }) => (
              <div key={label} style={{
                background: bg,
                border: `1px solid ${color}30`,
                borderRadius: '12px',
                padding: '14px 10px',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: '20px', marginBottom: '4px' }}>{icon}</div>
                <div style={{ color, fontWeight: '700', fontSize: '22px', fontFamily: 'Outfit' }}>{count}</div>
                <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)' }}>{label}</div>
              </div>
            ))}
          </div>

          {/* Tables Grid */}
          <div style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '16px',
            padding: '20px',
            flex: 1
          }}>
            <h3 style={{ fontFamily: 'Outfit', fontSize: '16px', color: '#fff', margin: '0 0 16px' }}>
              🏠 Floor Availability
            </h3>

            {tables.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px', color: 'rgba(255,255,255,0.3)', fontSize: '13px' }}>
                <div style={{ fontSize: '32px', marginBottom: '8px' }}>🏠</div>
                <div>Loading floor plan...</div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                {tables.map((table) => {
                  const isFree = table.status === 'free';
                  const isOccupied = table.status === 'occupied';
                  const color = isFree ? '#10B981' : isOccupied ? '#EF4444' : '#F59E0B';
                  const bg = isFree ? 'rgba(16,185,129,0.1)' : isOccupied ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)';
                  const icon = isFree ? '✅' : isOccupied ? '🔴' : '🔒';

                  return (
                    <div key={table.id} style={{
                      background: bg,
                      border: `1px solid ${color}40`,
                      borderRadius: '12px',
                      padding: '14px 10px',
                      textAlign: 'center',
                      transition: 'all 0.3s ease'
                    }}>
                      <div style={{ fontSize: '18px', marginBottom: '4px' }}>{icon}</div>
                      <div style={{ color: '#fff', fontWeight: '700', fontSize: '15px', fontFamily: 'Outfit' }}>
                        {table.table_number}
                      </div>
                      <div style={{ fontSize: '11px', color, textTransform: 'capitalize', marginTop: '2px' }}>
                        {table.status}
                      </div>
                      <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.3)', marginTop: '2px' }}>
                        {table.seats} seats
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Today's Tip */}
          <div style={{
            background: 'linear-gradient(135deg, rgba(139,90,43,0.2) 0%, rgba(210,105,30,0.1) 100%)',
            border: '1px solid rgba(139,90,43,0.3)',
            borderRadius: '12px',
            padding: '16px'
          }}>
            <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.6)', lineHeight: '1.5' }}>
              ☕ <strong style={{ color: '#D2691E' }}>AromaCafé Tip:</strong><br />
              Real-time table availability is updated automatically as orders are placed and completed. 
              Green tables are available for walk-in seating!
            </div>
          </div>
        </div>

      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
        @keyframes slideIn {
          from { opacity: 0; transform: translateY(-8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
