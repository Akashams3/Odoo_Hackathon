import React, { useState, useEffect, useCallback } from 'react';
import PieChart from './PieChart';

// Palette for category colors (fallback if DB doesn't have colors)
const CHART_COLORS = [
  '#8B5A2B', '#1E90FF', '#D2691E', '#2E8B57',
  '#FF6B6B', '#4ECDC4', '#FFE66D', '#A78BFA',
  '#F97316', '#06B6D4'
];

// Mini bar chart component for hourly sales
function HourlyBarChart({ data }) {
  const parsedData = data.map(d => ({ ...d, revenue: Number(d.revenue) || 0, orders: Number(d.orders) || 0, hour: Number(d.hour) || 0 }));
  const maxRevenue = Math.max(...parsedData.map(d => d.revenue), 1);

  const hoursLabel = (h) => {
    if (h === 0) return '12am';
    if (h < 12) return `${h}am`;
    if (h === 12) return '12pm';
    return `${h - 12}pm`;
  };

  if (data.length === 0) {
    return (
      <div style={{ height: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
        No sales recorded today.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: '160px', paddingBottom: '24px', position: 'relative' }}>
      {parsedData.map((d, i) => {
        const pct = (d.revenue / maxRevenue) * 100;
        return (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', height: '100%', justifyContent: 'flex-end' }}>
            <div
              title={`${hoursLabel(d.hour)}: ₹${d.revenue.toFixed(2)} (${d.orders} orders)`}
              style={{
                width: '100%',
                height: `${Math.max(pct, 4)}%`,
                background: 'linear-gradient(180deg, var(--primary-coffee) 0%, var(--primary-coffee-light) 100%)',
                borderRadius: '4px 4px 0 0',
                transition: 'height 0.4s ease',
                cursor: 'pointer',
                minHeight: '4px'
              }}
            />
            <span style={{ fontSize: '9px', color: 'var(--text-muted)', whiteSpace: 'nowrap', transform: 'rotate(-30deg)', display: 'block', marginTop: '2px' }}>
              {hoursLabel(d.hour)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function Analytics({ apiBaseUrl, orders }) {
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastRefresh, setLastRefresh] = useState(null);

  const fetchStats = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const response = await fetch(`${apiBaseUrl}/dashboard/stats`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}: Failed to fetch stats`);
      const data = await response.json();
      setStats(data);
      setLastRefresh(new Date());
    } catch (err) {
      console.error('Error fetching dashboard stats:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [apiBaseUrl]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats, orders]);

  // Auto-refresh every 30s
  useEffect(() => {
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  if (isLoading && !stats) {
    return (
      <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-secondary)' }}>
        <div style={{ fontSize: '40px', marginBottom: '12px' }}>📊</div>
        <div style={{ fontSize: '16px', fontFamily: 'Outfit' }}>Loading analytics...</div>
        <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>Compiling sales metrics from database</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ textAlign: 'center', padding: '60px', color: 'var(--danger-red)' }}>
        <div style={{ fontSize: '36px', marginBottom: '12px' }}>⚠️</div>
        <div style={{ fontSize: '16px' }}>Error loading analytics</div>
        <div style={{ fontSize: '13px', marginTop: '6px', color: 'var(--text-muted)' }}>{error}</div>
        <button className="btn btn-primary" style={{ marginTop: '20px' }} onClick={fetchStats}>
          🔄 Retry
        </button>
      </div>
    );
  }

  if (!stats) return null;

  const summary = stats.summary || {};
  const salesByDay = stats.salesByDay || [];
  const topItems = stats.topItems || [];
  const categoryBreakdown = stats.categoryBreakdown || [];
  const hourlySales = stats.hourlySales || [];
  const orderTypes = stats.orderTypes || [];
  const paymentMethods = stats.paymentMethods || [];

  const toNum = (val) => Number(val) || 0;

  const maxDailyRevenue = salesByDay.reduce((max, day) => Math.max(max, toNum(day.revenue)), 1);
  const maxItemQty = topItems.reduce((max, item) => Math.max(max, toNum(item.quantity)), 1);

  // Pie chart data for categories
  const categoryPieData = categoryBreakdown.map((cat, i) => ({
    label: cat.name,
    value: toNum(cat.value),
    color: cat.color || CHART_COLORS[i % CHART_COLORS.length]
  }));

  // Pie chart data for order types
  const orderTypePieData = orderTypes.map((t, i) => ({
    label: t.type === 'dine-in' ? 'Dine-In' : t.type === 'takeaway' ? 'Takeaway' : t.type,
    value: toNum(t.count),
    color: i === 0 ? '#8B5A2B' : i === 1 ? '#2E8B57' : CHART_COLORS[i]
  }));

  // Pie chart data for payment methods
  const paymentPieData = paymentMethods.map((p, i) => ({
    label: p.method?.toUpperCase() || 'Unknown',
    value: toNum(p.count),
    color: i === 0 ? '#1E90FF' : i === 1 ? '#FF6B6B' : CHART_COLORS[i]
  }));

  // Daily sales pie data (today's hourly breakdown by revenue)
  const dailySalesPieData = hourlySales
    .filter(h => h.revenue > 0)
    .map((h, i) => {
      const hoursLabel = (hr) => {
        if (hr === 0) return '12am';
        if (hr < 12) return `${hr}am`;
        if (hr === 12) return '12pm';
        return `${hr - 12}pm`;
      };
      return {
        label: hoursLabel(h.hour),
        value: h.revenue,
        color: CHART_COLORS[i % CHART_COLORS.length]
      };
    });

  return (
    <div className="dashboard-grid">

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <div>
          <h2 style={{ fontFamily: 'Outfit', fontSize: '22px', margin: 0, color: 'var(--text-primary)' }}>📊 Admin Dashboard</h2>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Real-time analytics from your database
            {lastRefresh && ` · Last updated ${lastRefresh.toLocaleTimeString()}`}
          </p>
        </div>
        <button
          onClick={fetchStats}
          disabled={isLoading}
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-light)',
            borderRadius: '8px',
            padding: '8px 16px',
            cursor: 'pointer',
            fontSize: '13px',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          {isLoading ? '⏳' : '🔄'} Refresh
        </button>
      </div>

      {/* 1. Summary Cards */}
      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ backgroundColor: 'rgba(38, 70, 83, 0.1)', color: 'var(--color-completed)' }}>💵</div>
          <div className="stat-details">
            <span className="stat-label">Total Revenue</span>
            <span className="stat-value">₹{toNum(summary.totalRevenue).toFixed(2)}</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ backgroundColor: 'rgba(231, 111, 81, 0.1)', color: 'var(--color-pending)' }}>📋</div>
          <div className="stat-details">
            <span className="stat-label">Total Orders</span>
            <span className="stat-value">{toNum(summary.totalOrders)}</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ backgroundColor: 'rgba(244, 162, 97, 0.1)', color: 'var(--color-preparing)' }}>📈</div>
          <div className="stat-details">
            <span className="stat-label">Avg Order Value</span>
            <span className="stat-value">₹{toNum(summary.avgOrderValue).toFixed(2)}</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ backgroundColor: 'rgba(42, 157, 143, 0.1)', color: 'var(--color-ready)' }}>🍳</div>
          <div className="stat-details">
            <span className="stat-label">Active Orders</span>
            <span className="stat-value">{toNum(summary.activeOrders)}</span>
          </div>
        </div>
      </div>

      {/* 2. Main Charts Row */}
      <div className="charts-row">

        {/* Daily Sales Bar Chart (Last 7 Days) */}
        <div className="chart-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h4 style={{ fontFamily: 'Outfit', fontSize: '15px', margin: 0 }}>📅 Daily Sales (Last 7 Days)</h4>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Hover bars for details</span>
          </div>
          <div className="sales-chart">
            {salesByDay.map((day, idx) => {
              const heightPct = (toNum(day.revenue) / maxDailyRevenue) * 80 + 10;
              const dateObj = new Date(day.date + 'T00:00:00');
              const dayStr = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
              return (
                <div key={idx} className="sales-chart-bar-wrapper">
                  <div
                    className="sales-chart-bar"
                    style={{ height: `${heightPct}%` }}
                    data-val={`₹${toNum(day.revenue).toFixed(2)} (${toNum(day.count)} orders)`}
                  />
                  <span className="sales-chart-label">{dayStr}</span>
                </div>
              );
            })}
            {salesByDay.length === 0 && (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                No sales in the past 7 days.
              </div>
            )}
          </div>
        </div>

        {/* Top Selling Items */}
        <div className="chart-card">
          <h4 style={{ fontFamily: 'Outfit', fontSize: '15px', marginBottom: '12px' }}>🏆 Top Selling Products</h4>
          <div className="bar-chart-container">
            {topItems.map((item, idx) => {
              const widthPct = (toNum(item.quantity) / maxItemQty) * 100;
              return (
                <div key={idx} className="bar-row">
                  <span className="bar-label" title={item.name}>{item.name}</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${widthPct}%` }} />
                  </div>
                  <span className="bar-value">{toNum(item.quantity)} sold</span>
                </div>
              );
            })}
            {topItems.length === 0 && (
              <div style={{ height: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                No products sold yet.
              </div>
            )}
          </div>
        </div>

      </div>

      {/* 3. Pie Charts Row */}
      <div className="charts-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>

        {/* Category Revenue Pie */}
        <div className="chart-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <h4 style={{ fontFamily: 'Outfit', fontSize: '15px', marginBottom: '16px', alignSelf: 'flex-start' }}>🍕 Sales by Category</h4>
          <PieChart
            data={categoryPieData}
            size={200}
            donut={true}
            showLegend={true}
          />
          {categoryPieData.length === 0 && (
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '12px' }}>No category sales yet.</p>
          )}
        </div>

        {/* Order Type Pie */}
        <div className="chart-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <h4 style={{ fontFamily: 'Outfit', fontSize: '15px', marginBottom: '16px', alignSelf: 'flex-start' }}>🪑 Order Types</h4>
          <PieChart
            data={orderTypePieData}
            size={200}
            donut={true}
            showLegend={true}
          />
          {orderTypePieData.length === 0 && (
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '12px' }}>No order type data.</p>
          )}
        </div>

        {/* Payment Method Pie */}
        <div className="chart-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <h4 style={{ fontFamily: 'Outfit', fontSize: '15px', marginBottom: '16px', alignSelf: 'flex-start' }}>💳 Payment Methods</h4>
          <PieChart
            data={paymentPieData}
            size={200}
            donut={true}
            showLegend={true}
          />
          {paymentPieData.length === 0 && (
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '12px' }}>No payment data.</p>
          )}
        </div>

      </div>

      {/* 4. Today's Hourly Sales + Daily Sales Pie */}
      <div className="charts-row" style={{ gridTemplateColumns: '1fr 280px' }}>

        {/* Hourly Sales Bar Chart */}
        <div className="chart-card">
          <h4 style={{ fontFamily: 'Outfit', fontSize: '15px', marginBottom: '8px' }}>⏰ Today's Sales by Hour</h4>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '0 0 12px' }}>Revenue distribution throughout today</p>
          <HourlyBarChart data={hourlySales} />
        </div>

        {/* Daily Sales Donut */}
        <div className="chart-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <h4 style={{ fontFamily: 'Outfit', fontSize: '15px', marginBottom: '12px', alignSelf: 'flex-start' }}>📊 Today's Revenue Share</h4>
          <PieChart
            data={dailySalesPieData.length > 0 ? dailySalesPieData : []}
            size={180}
            donut={true}
            showLegend={true}
          />
          {dailySalesPieData.length === 0 && (
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '12px', textAlign: 'center' }}>
              No sales recorded today yet.
            </p>
          )}
        </div>

      </div>

      {/* 5. Category Breakdown + Recent Orders */}
      <div className="charts-row" style={{ gridTemplateColumns: '340px 1fr' }}>

        {/* Category Breakdown List */}
        <div className="chart-card">
          <h4 style={{ fontFamily: 'Outfit', fontSize: '15px', marginBottom: '12px' }}>📂 Category Revenue Breakdown</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {categoryBreakdown.map((cat, idx) => {
              const totalCatRevenue = categoryBreakdown.reduce((s, c) => s + toNum(c.value), 0);
              const pct = totalCatRevenue > 0 ? ((toNum(cat.value) / totalCatRevenue) * 100).toFixed(1) : '0';
              return (
                <div key={idx}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ fontSize: '13px', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{
                        width: 10, height: 10, borderRadius: '50%',
                        backgroundColor: cat.color || CHART_COLORS[idx % CHART_COLORS.length],
                        display: 'inline-block'
                      }} />
                      {cat.name}
                    </span>
                    <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--primary-coffee)' }}>₹{toNum(cat.value).toFixed(2)}</span>
                  </div>
                  <div style={{ height: '6px', backgroundColor: 'var(--border-light)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%',
                      width: `${pct}%`,
                      backgroundColor: cat.color || CHART_COLORS[idx % CHART_COLORS.length],
                      borderRadius: '3px',
                      transition: 'width 0.6s ease'
                    }} />
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{pct}% · {toNum(cat.count)} items</div>
                </div>
              );
            })}
            {categoryBreakdown.length === 0 && (
              <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)', fontSize: '13px' }}>
                No category sales recorded.
              </div>
            )}
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="chart-card">
          <h4 style={{ fontFamily: 'Outfit', fontSize: '15px', marginBottom: '12px' }}>🧾 Recent Order Logs</h4>
          <div className="table-responsive">
            <table className="data-table" style={{ fontSize: '13px' }}>
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Type</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {Array.isArray(orders) && orders.slice(0, 10).map(order => (
                  <tr key={order.id}>
                    <td style={{ fontWeight: '600', color: 'var(--primary-coffee)' }}>{order.order_number}</td>
                    <td>{order.customer_name || 'Walk-in'}</td>
                    <td style={{ textTransform: 'capitalize' }}>
                      {order.type === 'dine-in' ? `Dine-In (${order.table_number || '-'})` : 'Takeaway'}
                    </td>
                    <td style={{ fontWeight: '600' }}>₹{Number(order.total).toFixed(2)}</td>
                    <td style={{ textTransform: 'uppercase', fontSize: '11px' }}>{order.payment_method}</td>
                    <td>
                      <span className={`badge badge-${order.status}`}>{order.status}</span>
                    </td>
                    <td style={{ color: 'var(--text-muted)' }}>
                      {order.created_at ? new Date(order.created_at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '-'}
                    </td>
                  </tr>
                ))}
                {(!Array.isArray(orders) || orders.length === 0) && (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                      No transactions recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

    </div>
  );
}
