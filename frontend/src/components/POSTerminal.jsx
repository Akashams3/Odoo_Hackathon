import React, { useState, useMemo, useEffect } from 'react';
import TableSelectionModal from './TableSelectionModal';
import QRScannerModal from './QRScannerModal';
import { useAuth } from '../context/AuthContext';

export default function POSTerminal({ menuItems, categories, onOrderPlaced, apiBaseUrl }) {
  const [cart, setCart] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  
  const { user } = useAuth();

  // Order Info
  const [orderType, setOrderType] = useState('dine-in');
  const [tableNumber, setTableNumber] = useState('');
  const [customerName, setCustomerName] = useState(user?.guestName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.guestEmail || '');

  useEffect(() => {
    if (user?.guestName && !customerName) setCustomerName(user.guestName);
    if (user?.guestEmail && !customerEmail) setCustomerEmail(user.guestEmail);
  }, [user?.guestName, user?.guestEmail]);

  // Discount Engine State
  const [discountType, setDiscountType] = useState('none'); // 'none', 'volume', 'combo', 'coupon'
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscountPercent, setCouponDiscountPercent] = useState(0);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [couponError, setCouponError] = useState('');

  // Upsell Modal State
  const [isUpsellOpen, setIsUpsellOpen] = useState(false);
  const [upsellMessage, setUpsellMessage] = useState('');

  // Table Occupied Popup State
  const [occupiedTableMsg, setOccupiedTableMsg] = useState('');
  const [isOccupiedModalOpen, setIsOccupiedModalOpen] = useState(false);
  
  // Table Allocated Popup State
  const [isAllocatedModalOpen, setIsAllocatedModalOpen] = useState(false);
  const [allocatedTableNumber, setAllocatedTableNumber] = useState('');

  // Checkout Modal
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [cashTendered, setCashTendered] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [isTableModalOpen, setIsTableModalOpen] = useState(false);
  const [isQRScannerOpen, setIsQRScannerOpen] = useState(false);

  // Filter menu items
  const filteredMenuItems = useMemo(() => {
    if (!Array.isArray(menuItems)) return [];
    return menuItems.filter(item => {
      const matchesCategory =
        selectedCategory === 'all' ||
        Number(item.category_id) === Number(selectedCategory);
      const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [menuItems, selectedCategory, searchQuery]);

  // Cart operations
  const addToCart = (item) => {
    if (!item.is_available) return;
    
    setCart(prevCart => {
      const existing = prevCart.find(cartItem => cartItem.id === item.id);
      if (existing) {
        return prevCart.map(cartItem => 
          cartItem.id === item.id 
            ? { ...cartItem, quantity: cartItem.quantity + 1 } 
            : cartItem
        );
      }
      return [...prevCart, { ...item, quantity: 1, notes: '' }];
    });
  };

  const updateQuantity = (itemId, delta) => {
    setCart(prevCart => {
      return prevCart.map(cartItem => {
        if (cartItem.id === itemId) {
          const newQty = cartItem.quantity + delta;
          return newQty > 0 ? { ...cartItem, quantity: newQty } : null;
        }
        return cartItem;
      }).filter(Boolean);
    });
  };

  const updateNotes = (itemId, notes) => {
    setCart(prevCart => {
      return prevCart.map(cartItem => 
        cartItem.id === itemId ? { ...cartItem, notes } : cartItem
      );
    });
  };

  const clearCart = () => {
    setCart([]);
    setCustomerName('');
    setCustomerEmail('');
    setTableNumber('');
    setDiscountType('none');
    setCouponCode('');
    setCouponDiscountPercent(0);
  };

  // Pricing calculations
  const subtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  }, [cart]);

  const tax = useMemo(() => {
    return subtotal * 0.05; // 5% flat tax
  }, [subtotal]);

  // Combo Checks
  const hasDrinkable = useMemo(() => cart.some(item => [1, 2, 4, 9].includes(Number(item.category_id))), [cart]);
  const hasEatable = useMemo(() => cart.some(item => [3, 5, 6].includes(Number(item.category_id))), [cart]);

  const discountAmount = useMemo(() => {
    if (discountType === 'volume') {
      return Math.floor(subtotal / 1000) * 75;
    } else if (discountType === 'combo') {
      return (hasDrinkable && hasEatable) ? subtotal * 0.05 : 0;
    } else if (discountType === 'coupon') {
      return (subtotal * couponDiscountPercent) / 100;
    }
    return 0;
  }, [subtotal, discountType, hasDrinkable, hasEatable, couponDiscountPercent]);

  const total = useMemo(() => {
    return Math.max(0, subtotal + tax - discountAmount);
  }, [subtotal, tax, discountAmount]);

  // Cash calculation helper
  const changeDue = useMemo(() => {
    const cash = parseFloat(cashTendered);
    if (isNaN(cash)) return 0;
    return cash - total;
  }, [cashTendered, total]);

  const cashSuggestions = useMemo(() => {
    if (total <= 0) return [];
    const t = Math.ceil(total);
    const roundToNearest5 = Math.ceil(t / 5) * 5;
    const roundToNearest10 = Math.ceil(t / 10) * 10;
    const roundToNearest50 = Math.ceil(t / 50) * 50;

    const options = new Set([t, roundToNearest5, roundToNearest10, roundToNearest50]);
    
    if (total < 10) options.add(10);
    if (total < 20) options.add(20);
    if (total < 50) options.add(50);
    if (total < 100) options.add(100);

    return Array.from(options).filter(opt => opt >= total).sort((a, b) => a - b).slice(0, 4);
  }, [total]);

  const handleCheckoutSubmit = async () => {
    if (cart.length === 0) return;
    
    // If dine-in and no table selected yet, open table selection modal
    if (orderType === 'dine-in' && !tableNumber) {
      setIsTableModalOpen(true);
      return;
    }

    // Check cash tendered if we are in the payment modal
    if (isCheckoutOpen && paymentMethod === 'cash' && (parseFloat(cashTendered) < total || !cashTendered)) {
      alert("Insufficient cash tendered.");
      return;
    }

    setIsSubmitting(true);
    
    const token = localStorage.getItem('token');
    
    // Build order data matching backend's snake_case OrderDto
    const orderPayload = {
      type: orderType,
      table_number: tableNumber,
      customer_name: customerName,
      customer_email: customerEmail,
      items: cart.map(item => ({ id: item.id, quantity: item.quantity, price: item.price, notes: item.notes })),
      subtotal: subtotal,
      tax: tax,
      discount: discountAmount,
      total: total,
      payment_method: paymentMethod
    };

    try {
      const response = await fetch(`${apiBaseUrl}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(orderPayload),
      });

      if (!response.ok) {
        throw new Error('Failed to create order');
      }

      const createdOrder = await response.json();
      setOrderSuccess(createdOrder);
      
      if (onOrderPlaced) {
        onOrderPlaced(createdOrder);
      }
    } catch (error) {
      console.error('Order checkout error:', error);
      alert('Failed to place order. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const closeReceiptModal = () => {
    setOrderSuccess(null);
    setIsCheckoutOpen(false);
    setCashTendered('');
    clearCart();
  };

  return (
    <div className="pos-container">
      {/* Menu items & filters (Left) */}
      <div className="menu-section">
        <div className="search-filter-row">
          <div className="search-input-wrapper">
            <span className="search-icon">🔍</span>
            <input 
              type="text" 
              placeholder="Search coffee, drinks, croissants..." 
              className="search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Categories Tab selector */}
        <ul className="category-tabs">
          <li 
            className={`category-tab ${selectedCategory === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedCategory('all')}
          >
            ☕ All Items
          </li>
          {Array.isArray(categories) && categories.map(cat => (
            <li 
              key={cat.id}
              className={`category-tab ${selectedCategory === cat.id ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat.id)}
            >
              {cat.name}
            </li>
          ))}
        </ul>

        {/* Menu Grid */}
        <div className="menu-grid">
          {filteredMenuItems.map(item => (
            <div 
              key={item.id} 
              className="menu-item-card"
              onClick={() => addToCart(item)}
            >
              {!item.is_available && (
                <div className="card-status-overlay">
                  <span className="out-of-stock-pill">Sold Out</span>
                </div>
              )}
              <div className="item-card-top">
                <span className="item-name">{item.name}</span>
                <span className="item-price">₹{Number(item.price).toFixed(0)}</span>
              </div>
              <span 
                className="category-badge" 
                style={{ 
                  backgroundColor: `${item.category_color || '#D4A373'}18`, 
                  color: item.category_color || '#D4A373'
                }}
              >
                {item.category_name || 'Uncategorized'}
              </span>
              {item.description && (
                <p className="item-desc">{item.description}</p>
              )}
            </div>
          ))}
          {filteredMenuItems.length === 0 && (
            <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              {!Array.isArray(menuItems) || menuItems.length === 0
                ? 'No menu items loaded. Check the backend server connection.'
                : 'No items match your search.'}
            </div>
          )}
        </div>
      </div>

      {/* Cart (Right) */}
      <div className="cart-section">
        <div className="cart-header">
          <div className="cart-title">
            <span>🛒</span> Active Order
            <span className="cart-item-count">{cart.reduce((sum, i) => sum + i.quantity, 0)}</span>
          </div>
          {cart.length > 0 && (
            <button className="clear-cart-btn" onClick={clearCart}>Clear All</button>
          )}
        </div>

        {/* Customer & Details Input */}
        <div className="customer-info-section">
          <div className="order-type-selector">
            <button 
              className={`order-type-btn ${orderType === 'dine-in' ? 'active' : ''}`}
              onClick={() => setOrderType('dine-in')}
            >
              Dine-In
            </button>
            <button 
              className={`order-type-btn ${orderType === 'takeaway' ? 'active' : ''}`}
              onClick={() => setOrderType('takeaway')}
            >
              Takeaway
            </button>
          </div>

          <div className="info-inputs" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ background: 'var(--bg-cream-dark)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px dashed var(--border-light)' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Ordering As:</div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ fontWeight: '600', color: 'var(--text-main)', fontSize: '14px' }}>
                  {customerName ? customerName : 'Guest Customer'}
                  {customerEmail && <span style={{ fontWeight: 'normal', color: 'var(--text-secondary)', marginLeft: '8px', fontSize: '13px' }}>({customerEmail})</span>}
                </div>
                {!customerName && <div style={{ fontSize: '12px', color: 'var(--primary-coffee)' }}>Edit in My Profile ↗</div>}
              </div>
            </div>
            {orderType === 'dine-in' ? (
              <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                <div 
                  className="info-input" 
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    cursor: 'pointer',
                    justifyContent: 'space-between',
                    background: tableNumber ? 'var(--bg-cream)' : 'white',
                    flex: 1
                  }}
                  onClick={() => setIsTableModalOpen(true)}
                >
                  <span>{tableNumber ? `Table: ${tableNumber}` : 'Select Table...'}</span>
                  <span style={{ fontSize: '12px' }}>📍</span>
                </div>
                <button 
                  className="btn btn-secondary" 
                  style={{ padding: '0 12px', whiteSpace: 'nowrap' }}
                  onClick={() => setIsQRScannerOpen(true)}
                  title="Scan Table QR"
                >
                  📷 Scan
                </button>
              </div>
            ) : (
              <div className="info-input" style={{ background: 'var(--bg-cream-dark)', opacity: 0.6, fontSize: '12px', display: 'flex', alignItems: 'center' }}>
                Takeaway
              </div>
            )}
          </div>
        </div>

        {/* Cart Item Rows */}
        <div className="cart-items-list">
          {cart.length === 0 ? (
            <div className="empty-cart-state">
              <span className="empty-cart-icon">☕</span>
              <p>Select items on the left to start an order</p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.id} className="cart-item-row">
                <div className="cart-item-main">
                  <div className="cart-item-details">
                    <span className="cart-item-name">{item.name}</span>
                    <span className="cart-item-price">₹{Number(item.price).toFixed(2)}</span>
                  </div>
                  <div className="cart-item-qty-control">
                    <button className="qty-btn" onClick={() => updateQuantity(item.id, -1)}>-</button>
                    <span className="qty-val">{item.quantity}</span>
                    <button className="qty-btn" onClick={() => updateQuantity(item.id, 1)}>+</button>
                  </div>
                  <span className="cart-item-subtotal">₹{(item.price * item.quantity).toFixed(2)}</span>
                </div>
                <input 
                  type="text" 
                  placeholder="Add item instructions (e.g., extra syrup, hot)..." 
                  className="cart-item-notes"
                  value={item.notes}
                  onChange={(e) => updateNotes(item.id, e.target.value)}
                />
              </div>
            ))
          )}
        </div>

        {/* Cart Footer / Checkout Aggregation */}
        {cart.length > 0 && (
          <div className="cart-totals">
            <div className="totals-row">
              <span>Subtotal</span>
              <span>₹{subtotal.toFixed(2)}</span>
            </div>
            <div className="totals-row">
              <span>Tax (5%)</span>
              <span>₹{tax.toFixed(2)}</span>
            </div>
            <div className="totals-row" style={{ display: 'flex', alignItems: 'center' }}>
              <span>Discount</span>
              <span style={{ color: discountAmount > 0 ? 'var(--danger-red)' : 'inherit' }}>
                {discountAmount > 0 ? `-₹${discountAmount.toFixed(2)}` : 'None'}
              </span>
            </div>
            <div className="totals-row grand-total">
              <span>Total</span>
              <span>₹{total.toFixed(2)}</span>
            </div>
            <div style={{ marginTop: '10px' }}>
              <button 
                className="checkout-btn"
                onClick={() => {
                  if (orderType === 'dine-in' && !tableNumber) {
                    setIsTableModalOpen(true);
                  } else {
                    // Smart Upsell Logic
                    if (discountType === 'none') {
                      if (hasDrinkable && !hasEatable) {
                        setUpsellMessage("Add an Eatable to your order to save 5% on a combo!");
                        setIsUpsellOpen(true);
                        return;
                      }
                      const remainder = subtotal % 1000;
                      if (remainder >= 800 && remainder < 1000) {
                        const needed = 1000 - remainder;
                        setUpsellMessage(`You are just ₹${needed.toFixed(2)} away from a ₹75 discount! Add more items?`);
                        setIsUpsellOpen(true);
                        return;
                      }
                    }
                    setIsCheckoutOpen(true);
                  }
                }}
              >
                Proceed to Checkout (₹{total.toFixed(2)})
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Checkout Modal */}
      {isCheckoutOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Checkout Details</h3>
              {!orderSuccess && (
                <button className="modal-close" onClick={() => setIsCheckoutOpen(false)}>×</button>
              )}
            </div>
            
            {/* If order placed successfully, show Receipt View */}
            {orderSuccess ? (
              <div className="modal-body" style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '48px', color: 'var(--color-ready)' }}>✓</span>
                <h4 style={{ fontSize: '20px', margin: '10px 0' }}>Order Placed Successfully!</h4>
                <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Order Number: <strong>{orderSuccess.order_number}</strong></p>
                
                {/* Digital Receipt */}
                <div style={{ background: 'white', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', padding: '16px', margin: '20px 0', textAlign: 'left', fontFamily: 'monospace', fontSize: '13px' }}>
                  <div style={{ textAlign: 'center', borderBottom: '1px dashed var(--border-light)', paddingBottom: '8px', marginBottom: '8px' }}>
                    <h5 style={{ fontFamily: 'Playfair Display', fontSize: '16px', color: 'var(--primary-coffee)' }}>AromaPOS Cafe</h5>
                    <p style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{orderSuccess.created_at ? new Date(orderSuccess.created_at).toLocaleString() : new Date().toLocaleString()}</p>
                  </div>
                  <div style={{ borderBottom: '1px dashed var(--border-light)', paddingBottom: '8px', marginBottom: '8px' }}>
                    <p>Order Type: {(orderSuccess.type || '').toUpperCase()}</p>
                    {orderSuccess.table_number && <p>Table Number: {orderSuccess.table_number}</p>}
                    <p>Guest: {orderSuccess.customer_name}</p>
                    <p>Payment: {(orderSuccess.payment_method || '').toUpperCase()}</p>
                  </div>
                  <div style={{ borderBottom: '1px dashed var(--border-light)', paddingBottom: '8px', marginBottom: '8px' }}>
                    {orderSuccess.items && orderSuccess.items.map((item, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{item.quantity}x {item.item_name}</span>
                        <span>₹{(item.price * item.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Subtotal</span>
                      <span>₹{Number(orderSuccess.subtotal).toFixed(2)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Tax (5%)</span>
                      <span>₹{Number(orderSuccess.tax).toFixed(2)}</span>
                    </div>
                    {Number(orderSuccess.discount) > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--danger-red)' }}>
                        <span>Discount</span>
                        <span>-₹{Number(orderSuccess.discount).toFixed(2)}</span>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '700', fontSize: '15px', borderTop: '1px solid var(--border-light)', paddingTop: '6px', marginTop: '6px' }}>
                      <span>Total Paid</span>
                      <span>₹{Number(orderSuccess.total).toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                <div style={{ padding: 0 }}>
                  <button className="btn btn-primary" style={{ width: '100%' }} onClick={closeReceiptModal}>Close & New Order</button>
                </div>
              </div>
            ) : (
              // Payment Selection & Discounts
              <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
                <div style={{ marginBottom: '24px', padding: '16px', background: 'var(--bg-cream)', borderRadius: 'var(--radius-md)' }}>
                  <h4 style={{ fontSize: '15px', marginBottom: '12px', color: 'var(--text-main)' }}>Available Offers & Discounts</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                      <input type="radio" name="discount" checked={discountType === 'none'} onChange={() => setDiscountType('none')} />
                      <span>No Discount</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: Math.floor(subtotal / 1000) > 0 ? 'pointer' : 'not-allowed', opacity: Math.floor(subtotal / 1000) > 0 ? 1 : 0.5 }}>
                      <input type="radio" name="discount" checked={discountType === 'volume'} onChange={() => { if(Math.floor(subtotal / 1000) > 0) setDiscountType('volume'); }} disabled={Math.floor(subtotal / 1000) === 0} />
                      <span>Volume Discount (-₹75 per ₹1000 spent)</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: (hasDrinkable && hasEatable) ? 'pointer' : 'not-allowed', opacity: (hasDrinkable && hasEatable) ? 1 : 0.5 }}>
                      <input type="radio" name="discount" checked={discountType === 'combo'} onChange={() => { if(hasDrinkable && hasEatable) setDiscountType('combo'); }} disabled={!(hasDrinkable && hasEatable)} />
                      <span>Combo Discount (5% off Drinkable + Eatable)</span>
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                      <input type="radio" name="discount" checked={discountType === 'coupon'} onChange={() => setDiscountType('coupon')} />
                      <input 
                        type="text" 
                        placeholder="Email Coupon Code" 
                        value={couponCode} 
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        style={{ padding: '6px 12px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', flex: 1 }}
                        disabled={discountType !== 'coupon'}
                      />
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '6px 12px' }}
                        disabled={discountType !== 'coupon' || !couponCode || isValidatingCoupon}
                        onClick={async () => {
                          setIsValidatingCoupon(true);
                          setCouponError('');
                          try {
                            const res = await fetch(`${apiBaseUrl}/coupons/validate`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}` },
                              body: JSON.stringify({ code: couponCode })
                            });
                            const data = await res.json();
                            if (res.ok) {
                              setCouponDiscountPercent(data.discount_percentage);
                              setCouponError('Coupon applied!');
                            } else {
                              setCouponDiscountPercent(0);
                              setCouponError(data.error);
                            }
                          } catch (err) {
                            setCouponError('Network error');
                          }
                          setIsValidatingCoupon(false);
                        }}
                      >
                        {isValidatingCoupon ? '...' : 'Apply'}
                      </button>
                    </div>
                    {couponError && <div style={{ fontSize: '12px', color: couponError === 'Coupon applied!' ? 'var(--color-ready)' : 'var(--danger-red)', marginLeft: '24px' }}>{couponError}</div>}
                  </div>
                </div>

                <div>
                  <h4 style={{ fontSize: '15px', marginBottom: '10px', color: 'var(--text-secondary)' }}>Payment Method</h4>
                  <div className="payment-grid">
                    <button 
                      className={`payment-option-btn ${paymentMethod === 'cash' ? 'active' : ''}`}
                      onClick={() => setPaymentMethod('cash')}
                    >
                      <span className="payment-icon">💵</span>
                      <span>Cash</span>
                    </button>
                    <button 
                      className={`payment-option-btn ${paymentMethod === 'card' ? 'active' : ''}`}
                      onClick={() => setPaymentMethod('card')}
                    >
                      <span className="payment-icon">💳</span>
                      <span>Card Terminal</span>
                    </button>
                    <button 
                      className={`payment-option-btn ${paymentMethod === 'upi' ? 'active' : ''}`}
                      onClick={() => setPaymentMethod('upi')}
                    >
                      <span className="payment-icon">📱</span>
                      <span>UPI / QR</span>
                    </button>
                  </div>
                </div>

                {paymentMethod === 'cash' ? (
                  <div className="cash-tendered-section">
                    <h4 style={{ fontSize: '15px', color: 'var(--text-secondary)' }}>Cash Received</h4>
                    <input 
                      type="number"
                      placeholder="0.00"
                      className="cash-tendered-input"
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                    />
                    
                    <div className="cash-suggestions">
                      {cashSuggestions.map((suggestion) => (
                        <button 
                          key={suggestion}
                          className="suggestion-btn"
                          onClick={() => setCashTendered(suggestion.toString())}
                        >
                          ₹{suggestion}
                        </button>
                      ))}
                    </div>

                    <div className="change-summary">
                      <span className="change-label">Change Due</span>
                      <span className={`change-value ${changeDue < 0 ? 'insufficient' : ''}`}>
                        {changeDue < 0 ? 'Insufficient' : `₹${changeDue.toFixed(2)}`}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div style={{ background: 'var(--bg-cream-dark)', borderRadius: 'var(--radius-md)', padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                    {paymentMethod === 'card' ? (
                      <div>
                        <span style={{ fontSize: '32px' }}>💳</span>
                        <p style={{ marginTop: '10px', fontSize: '14px', fontWeight: '500' }}>Please swipe or tap card on payment device.</p>
                        <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>Simulating connection to card terminal...</p>
                      </div>
                    ) : (
                      <div>
                        <span style={{ fontSize: '32px' }}>📱</span>
                        <p style={{ marginTop: '10px', fontSize: '14px', fontWeight: '500' }}>Dynamic UPI QR Code Generated</p>
                        <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>AromaPOS merchant QR code active for scan.</p>
                      </div>
                    )}
                  </div>
                )}

                <div className="modal-footer" style={{ padding: '10px 0 0', display: 'flex', gap: '12px' }}>
                  <button 
                    className="btn btn-secondary" 
                    onClick={() => setIsCheckoutOpen(false)}
                    disabled={isSubmitting}
                  >
                    Back to POS
                  </button>
                  <button 
                    className="btn btn-primary" 
                    onClick={handleCheckoutSubmit}
                    disabled={isSubmitting || (paymentMethod === 'cash' && (parseFloat(cashTendered) < total || !cashTendered))}
                  >
                    {isSubmitting ? 'Processing...' : 'Complete Payment'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Table Selection Modal overlay */}
      {isTableModalOpen && (
        <TableSelectionModal 
          apiBaseUrl={apiBaseUrl}
          onClose={() => setIsTableModalOpen(false)}
          onSelectTable={(selectedTableNumber) => {
            setTableNumber(selectedTableNumber);
            setAllocatedTableNumber(selectedTableNumber);
            setIsTableModalOpen(false);
            setIsAllocatedModalOpen(true);
          }}
        />
      )}

      {/* QR Scanner Modal */}
      {isQRScannerOpen && (
        <QRScannerModal 
          onClose={() => setIsQRScannerOpen(false)}
          onScanSuccess={async (scannedText) => {
            try {
              const res = await fetch(`${apiBaseUrl}/tables/number/${scannedText}`, {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
              });
              
              if (!res.ok) {
                setOccupiedTableMsg(`Table ${scannedText} not found in the system.`);
                setIsOccupiedModalOpen(true);
                setIsQRScannerOpen(false);
                return;
              }

              const tableData = await res.json();
              
              if (tableData.status === 'occupied') {
                setOccupiedTableMsg(`Table ${scannedText} is already occupied! Please try another table.`);
                setIsOccupiedModalOpen(true);
                setIsQRScannerOpen(false);
              } else {
                setTableNumber(tableData.tableNumber || scannedText);
                setAllocatedTableNumber(tableData.tableNumber || scannedText);
                setIsQRScannerOpen(false);
                setIsAllocatedModalOpen(true);
              }
            } catch (err) {
              console.error('Error fetching table status:', err);
              setOccupiedTableMsg('Failed to verify table. Please try again.');
              setIsOccupiedModalOpen(true);
              setIsQRScannerOpen(false);
            }
          }}
        />
      )}

      {/* Upsell Modal */}
      {isUpsellOpen && (
        <div className="modal-overlay" style={{ zIndex: 10000 }}>
          <div className="modal-content" style={{ maxWidth: '400px', textAlign: 'center', padding: '30px' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>✨</div>
            <h3 style={{ color: 'var(--accent-gold)', marginBottom: '12px' }}>Unlock a Discount!</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', lineHeight: '1.5' }}>
              {upsellMessage}
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button className="btn btn-secondary" onClick={() => setIsUpsellOpen(false)}>
                Go Back (Add Items)
              </button>
              <button className="btn btn-primary" onClick={() => {
                setIsUpsellOpen(false);
                setIsCheckoutOpen(true);
              }}>
                Continue to Payment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Table Occupied / Error Popup */}
      {isOccupiedModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 10001 }}>
          <div className="modal-content" style={{ maxWidth: '350px', textAlign: 'center', padding: '30px' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>🚫</div>
            <h3 style={{ color: 'var(--danger-red)', marginBottom: '12px' }}>Action Required</h3>
            <p style={{ color: 'var(--text-main)', marginBottom: '24px', lineHeight: '1.5', fontWeight: '500' }}>
              {occupiedTableMsg}
            </p>
            <button className="btn btn-primary" style={{ width: '100%', background: 'var(--danger-red)' }} onClick={() => setIsOccupiedModalOpen(false)}>
              OK, Got It
            </button>
          </div>
        </div>
      )}

      {/* Table Allocated Success Popup */}
      {isAllocatedModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 10001 }}>
          <div className="modal-content" style={{ maxWidth: '350px', textAlign: 'center', padding: '30px' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>✅</div>
            <h3 style={{ color: 'var(--color-ready)', marginBottom: '12px' }}>Table Allocated</h3>
            <p style={{ color: 'var(--text-main)', marginBottom: '24px', lineHeight: '1.5', fontWeight: '500' }}>
              Table {allocatedTableNumber} has been successfully assigned to your order.
            </p>
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => {
              setIsAllocatedModalOpen(false);
              if (!isCheckoutOpen) {
                setIsCheckoutOpen(true);
              }
            }}>
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
