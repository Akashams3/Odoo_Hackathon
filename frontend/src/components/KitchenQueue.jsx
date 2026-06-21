import React, { useState, useEffect } from 'react';

// Individual Kitchen Card Component to handle its own timer
function KitchenCard({ order, onStatusChange }) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const calculateElapsed = () => {
      const orderTime = new Date(order.created_at).getTime();
      const difference = Math.floor((Date.now() - orderTime) / 1000);
      setElapsedSeconds(difference >= 0 ? difference : 0);
    };

    calculateElapsed();
    const interval = setInterval(calculateElapsed, 1000);
    return () => clearInterval(interval);
  }, [order.created_at]);

  const formatElapsed = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs.toString().padStart(2, '0')}s`;
  };

  const getStatusActionText = (status) => {
    switch (status) {
      case 'pending': return 'Start Preparing 🍳';
      case 'preparing': return 'Mark Ready ☕';
      case 'ready': return 'Complete / Serve ✔';
      default: return '';
    }
  };

  const getNextStatus = (status) => {
    switch (status) {
      case 'pending': return 'preparing';
      case 'preparing': return 'ready';
      case 'ready': return 'completed';
      default: return '';
    }
  };

  const nextStatus = getNextStatus(order.status);
  const actionText = getStatusActionText(order.status);

  return (
    <div className="kitchen-card">
      <div className={`kitchen-card-header ${order.status}`}>
        <span className="k-number">{order.order_number}</span>
        <span className="k-time">⏱ {formatElapsed(elapsedSeconds)}</span>
      </div>
      <div className="kitchen-card-body">
        <div className="k-meta">
          <span>Guest: <strong>{order.customer_name || 'Walk-in'}</strong></span>
          <span>{order.type === 'dine-in' ? `Table ${order.table_number}` : '🥡 Takeaway'}</span>
        </div>
        <ul className="k-items-list">
          {order.items && order.items.map((item, idx) => (
            <li key={idx} className="k-item">
              <span className="k-item-qty">{item.quantity}x</span>
              <span className="k-item-name">{item.item_name}</span>
              {item.notes && (
                <div className="k-item-notes">★ "{item.notes}"</div>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="kitchen-card-footer">
        <button 
          className="btn btn-secondary action-btn-delete"
          onClick={() => onStatusChange(order.id, 'cancelled')}
          style={{ padding: '8px 12px', flexGrow: 0 }}
        >
          Cancel
        </button>
        {nextStatus && (
          <button 
            className="btn btn-primary"
            onClick={() => onStatusChange(order.id, nextStatus)}
            style={{ 
              background: order.status === 'pending' ? 'var(--color-pending)' : 
                          order.status === 'preparing' ? 'var(--color-preparing)' : 
                          'var(--color-ready)',
              color: 'white',
              fontWeight: '600'
            }}
          >
            {actionText}
          </button>
        )}
      </div>
    </div>
  );
}

export default function KitchenQueue({ orders, onStatusChange }) {
  const [filterStatus, setFilterStatus] = useState('active'); // 'active', 'pending', 'preparing', 'ready', 'all'

  const filteredOrders = orders.filter(order => {
    if (filterStatus === 'active') {
      return ['pending', 'preparing', 'ready'].includes(order.status);
    }
    if (filterStatus === 'all') {
      return true;
    }
    return order.status === filterStatus;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Kitchen Sub-filters */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <ul className="category-tabs" style={{ margin: 0 }}>
          <li 
            className={`category-tab ${filterStatus === 'active' ? 'active' : ''}`}
            onClick={() => setFilterStatus('active')}
          >
            🔥 Active ({orders.filter(o => ['pending', 'preparing', 'ready'].includes(o.status)).length})
          </li>
          <li 
            className={`category-tab ${filterStatus === 'pending' ? 'active' : ''}`}
            onClick={() => setFilterStatus('pending')}
            style={{ borderColor: 'var(--color-pending)', color: filterStatus === 'pending' ? 'white' : 'var(--color-pending)' }}
          >
            🟠 Pending ({orders.filter(o => o.status === 'pending').length})
          </li>
          <li 
            className={`category-tab ${filterStatus === 'preparing' ? 'active' : ''}`}
            onClick={() => setFilterStatus('preparing')}
            style={{ borderColor: 'var(--color-preparing)', color: filterStatus === 'preparing' ? 'white' : 'var(--color-preparing)' }}
          >
            🟡 Preparing ({orders.filter(o => o.status === 'preparing').length})
          </li>
          <li 
            className={`category-tab ${filterStatus === 'ready' ? 'active' : ''}`}
            onClick={() => setFilterStatus('ready')}
            style={{ borderColor: 'var(--color-ready)', color: filterStatus === 'ready' ? 'white' : 'var(--color-ready)' }}
          >
            🟢 Ready ({orders.filter(o => o.status === 'ready').length})
          </li>
          <li 
            className={`category-tab ${filterStatus === 'all' ? 'active' : ''}`}
            onClick={() => setFilterStatus('all')}
          >
            📋 All History ({orders.length})
          </li>
        </ul>
        <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          Auto-updates active orders list.
        </div>
      </div>

      {/* Kitchen Grid */}
      <div className="kitchen-grid">
        {filteredOrders.map(order => (
          <KitchenCard 
            key={order.id} 
            order={order} 
            onStatusChange={onStatusChange} 
          />
        ))}
        {filteredOrders.length === 0 && (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '60px', background: 'var(--card-bg)', borderRadius: 'var(--radius-lg)', color: 'var(--text-muted)' }}>
            <span style={{ fontSize: '48px', display: 'block', marginBottom: '10px' }}>☕</span>
            No orders in this queue state.
          </div>
        )}
      </div>
    </div>
  );
}
