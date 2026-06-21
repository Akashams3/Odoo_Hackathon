const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const http = require('http');
const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const cron = require('node-cron');
const nodemailer = require('nodemailer');
const bcrypt = require('bcryptjs');
const db = require('./db');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Setup Nodemailer transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER || 'your_email@gmail.com',
    pass: process.env.EMAIL_PASS || 'your_app_password'
  }
});

// Marketing / Retention Endpoints

// Get inactive customers (no orders in 7+ days)
app.get('/api/customers/inactive', async (req, res) => {
  try {
    const sql = `
      SELECT c.id, c.name, c.email, DATEDIFF(NOW(), o.last_order_date) as days_inactive
      FROM customers c
      JOIN (
        SELECT customer_id, MAX(created_at) as last_order_date 
        FROM orders 
        GROUP BY customer_id
      ) o ON c.id = o.customer_id
      WHERE c.email IS NOT NULL AND c.email != ''
      AND DATEDIFF(NOW(), o.last_order_date) >= 7
    `;
    const customers = await db.query(sql);
    res.json(customers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Send Manual Promo Email
app.post('/api/customers/send-promo', async (req, res) => {
  const { customerId, customMessage } = req.body;
  if (!customerId) return res.status(400).json({ error: 'Customer ID required' });

  try {
    const customers = await db.query('SELECT * FROM customers WHERE id = ?', [customerId]);
    if (customers.length === 0) return res.status(404).json({ error: 'Customer not found' });
    const customer = customers[0];

    if (!customer.email) return res.status(400).json({ error: 'Customer has no email' });

    // Generate Coupon
    const code = 'PROMO-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    await db.query(`INSERT INTO coupons (code, discount_percentage, customer_id, expires_at) VALUES (?, 10, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))`, [code, customer.id]);

    let messageHtml = '';
    if (customMessage) {
      messageHtml = `<p style="font-size: 16px; color: #D2691E; font-style: italic; background: #fff3e0; padding: 10px; border-radius: 8px;">"${customMessage}"</p>`;
    }

    const mailOptions = {
      from: process.env.EMAIL_USER || 'your_email@gmail.com',
      to: customer.email,
      subject: 'Special Offer for You! ☕',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; text-align: center; border: 1px solid #eee; border-radius: 10px;">
          <h1 style="color: #D2691E;">We Miss You, ${customer.name || 'Friend'}!</h1>
          ${messageHtml}
          <p style="font-size: 16px; color: #555;">It's been a while since your last visit. We'd love to see you again!</p>
          <p style="font-size: 16px; color: #555;">Use the coupon code below to get <strong>10% OFF</strong> your next order!</p>
          <div style="margin: 30px 0; padding: 15px; background-color: #f8f9fa; border: 2px dashed #D2691E; font-size: 24px; font-weight: bold; color: #D2691E; letter-spacing: 2px;">
            ${code}
          </div>
          <p style="font-size: 14px; color: #999;">Valid for 7 days. Show this code at the counter.</p>
        </div>
      `
    };

    if (process.env.EMAIL_USER === 'your_email@gmail.com') {
      console.log(`[PROMO SIMULATION] Emulated sending 10% coupon ${code} to ${customer.email} (dummy credentials)`);
    } else {
      await transporter.sendMail(mailOptions);
      console.log(`[PROMO] Sent 10% coupon ${code} to ${customer.email}`);
    }

    res.json({ message: 'Promo email sent successfully', code });
  } catch (err) {
    console.error('[PROMO] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Middleware
app.use(cors());
app.use(express.json());

// Create HTTP server for WebSocket upgrade
const server = http.createServer(app);

// WebSocket Server
const wss = new WebSocket.Server({ server, path: '/ws' });

// Track connected clients with their subscriptions
const clients = new Set();

wss.on('connection', (ws, req) => {
  console.log('[WS] New client connected from', req.socket.remoteAddress);
  clients.add(ws);

  ws.on('close', () => {
    clients.delete(ws);
    console.log('[WS] Client disconnected');
  });

  ws.on('error', (err) => {
    console.error('[WS] Client error:', err.message);
    clients.delete(ws);
  });

  // Send current tables status on connect
  db.query('SELECT id, table_number as tableNumber, capacity, status, x_pos as xPos, y_pos as yPos, shape, floor_id as floorId FROM restaurant_tables ORDER BY table_number ASC')
    .then(tables => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'tables:all', data: tables }));
      }
    })
    .catch(err => console.error('[WS] Error sending tables on connect:', err));
});

// Broadcast helper
function broadcast(type, data) {
  const message = JSON.stringify({ type, data });
  clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

// ─── Auth ──────────────────────────────────────────────────────────────────

const JWT_SECRET = process.env.JWT_SECRET || 'aromapos-secret-key-2024';

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    const users = await db.query('SELECT * FROM users WHERE username = ?', [username]);
    if (users.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = users[0];
    const passwordMatch = await bcrypt.compare(password, user.password);

    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Convert role to uppercase to match frontend expectations if necessary
    const upperRole = user.role.toUpperCase();

    const token = jwt.sign(
      { sub: user.username, role: upperRole },
      JWT_SECRET,
      { expiresIn: '8h' }
    );
    res.json({ token, role: upperRole, username: user.username, profilePic: user.profile_pic });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/api/auth/profile', async (req, res) => {
  const { username, profilePic } = req.body;
  if (!username) return res.status(400).json({ error: 'Username required' });
  
  try {
    await db.query('UPDATE users SET profile_pic = ? WHERE username = ?', [profilePic || '', username]);
    res.json({ success: true, profilePic: profilePic || '' });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Routes ────────────────────────────────────────────────────────────────

// 1. Categories Routes
app.get('/api/categories', async (req, res) => {
  try {
    const categories = await db.query('SELECT * FROM categories ORDER BY name ASC');
    res.json(categories);
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

app.post('/api/categories', async (req, res) => {
  const { name, color } = req.body;
  if (!name || !color) {
    return res.status(400).json({ error: 'Category name and color are required' });
  }
  try {
    const result = await db.query('INSERT INTO categories (name, color) VALUES (?, ?)', [name, color]);
    res.status(201).json({ id: result.insertId, name, color });
  } catch (error) {
    console.error('Error creating category:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Category name already exists' });
    }
    res.status(500).json({ error: 'Failed to create category' });
  }
});

// 2. Menu Items Routes
app.get('/api/menu', async (req, res) => {
  try {
    const menuItems = await db.query(`
      SELECT mi.*, c.name as category_name, c.color as category_color 
      FROM menu_items mi
      JOIN categories c ON mi.category_id = c.id
      ORDER BY mi.name ASC
    `);
    res.json(menuItems);
  } catch (error) {
    console.error('Error fetching menu items:', error);
    res.status(500).json({ error: 'Failed to fetch menu items' });
  }
});

app.post('/api/menu', async (req, res) => {
  const { category_id, name, description, price, image_url, is_available } = req.body;
  if (!category_id || !name || price === undefined) {
    return res.status(400).json({ error: 'Category ID, name, and price are required' });
  }
  try {
    const result = await db.query(
      'INSERT INTO menu_items (category_id, name, description, price, image_url, is_available) VALUES (?, ?, ?, ?, ?, ?)',
      [category_id, name, description, price, image_url || '', is_available !== false]
    );
    res.status(201).json({ id: result.insertId, category_id, name, description, price, image_url: image_url || '', is_available: is_available !== false });
  } catch (error) {
    console.error('Error creating menu item:', error);
    res.status(500).json({ error: 'Failed to create menu item' });
  }
});

app.put('/api/menu/:id', async (req, res) => {
  const { id } = req.params;
  const { category_id, name, description, price, image_url, is_available } = req.body;
  if (!category_id || !name || price === undefined) {
    return res.status(400).json({ error: 'Category ID, name, and price are required' });
  }
  try {
    await db.query(
      'UPDATE menu_items SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?, is_available = ? WHERE id = ?',
      [category_id, name, description, price, image_url || '', is_available, id]
    );
    res.json({ id, category_id, name, description, price, image_url, is_available });
  } catch (error) {
    console.error('Error updating menu item:', error);
    res.status(500).json({ error: 'Failed to update menu item' });
  }
});

app.delete('/api/menu/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const inOrders = await db.query('SELECT COUNT(*) as count FROM order_items WHERE menu_item_id = ?', [id]);
    if (inOrders[0].count > 0) {
      await db.query('UPDATE menu_items SET is_available = FALSE WHERE id = ?', [id]);
      return res.json({ message: 'Menu item is referenced in existing orders; disabled its availability instead of deleting.' });
    }
    await db.query('DELETE FROM menu_items WHERE id = ?', [id]);
    res.json({ message: 'Menu item deleted successfully' });
  } catch (error) {
    console.error('Error deleting menu item:', error);
    res.status(500).json({ error: 'Failed to delete menu item' });
  }
});

// 3. Customer Routes (new)
app.get('/api/customers', async (req, res) => {
  const { phone, email } = req.query;
  try {
    if (phone || email) {
      // Lookup by phone or email
      const identifier = (phone || email).trim();
      const customers = await db.query(
        'SELECT * FROM customers WHERE phone = ? OR email = ? LIMIT 1',
        [identifier, identifier]
      );
      if (customers.length === 0) {
        return res.status(404).json({ error: 'Customer not found' });
      }
      const customer = customers[0];
      // Get order history
      const orders = await db.query(`
        SELECT o.*, GROUP_CONCAT(CONCAT(oi.quantity, 'x ', mi.name) SEPARATOR ', ') as items_summary
        FROM orders o
        LEFT JOIN order_items oi ON oi.order_id = o.id
        LEFT JOIN menu_items mi ON mi.id = oi.menu_item_id
        WHERE o.customer_id = ?
        GROUP BY o.id
        ORDER BY o.created_at DESC
        LIMIT 20
      `, [customer.id]);
      return res.json({ ...customer, orders });
    }
    // Return all customers (paginated basic + total orders)
    const sql = `
      SELECT c.id, c.name, c.email, c.phone, c.created_at, COUNT(o.id) as total_orders
      FROM customers c
      LEFT JOIN orders o ON c.id = o.customer_id
      GROUP BY c.id
      ORDER BY c.created_at DESC
    `;
    const customers = await db.query(sql);
    res.json(customers);
  } catch (error) {
    console.error('Error fetching customers:', error);
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

app.post('/api/customers', async (req, res) => {
  const { name, phone } = req.body;
  if (!name || !phone) {
    return res.status(400).json({ error: 'Customer name and phone are required' });
  }
  try {
    const result = await db.query(
      'INSERT INTO customers (name, phone) VALUES (?, ?)',
      [name.trim(), phone.trim()]
    );
    res.status(201).json({ id: result.insertId, name, phone });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Customer with this phone number already exists' });
    }
    console.error('Error creating customer:', error);
    res.status(500).json({ error: 'Failed to create customer' });
  }
});

// 4. Floors & Tables Routes
app.get('/api/floors', async (req, res) => {
  try {
    const floors = await db.query('SELECT * FROM floors ORDER BY level ASC, name ASC');
    res.json(floors);
  } catch (error) {
    console.error('Error fetching floors:', error);
    res.status(500).json({ error: 'Failed to fetch floors' });
  }
});

app.post('/api/floors', async (req, res) => {
  const { name, level } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Floor name is required' });
  }
  try {
    const result = await db.query(
      'INSERT INTO floors (name, level) VALUES (?, ?)',
      [name, level || 1]
    );
    res.status(201).json({ id: result.insertId, name, level: level || 1 });
  } catch (error) {
    console.error('Error creating floor:', error);
    res.status(500).json({ error: 'Failed to create floor' });
  }
});

app.get('/api/floors/:floorId/tables', async (req, res) => {
  const { floorId } = req.params;
  try {
    const tables = await db.query(
      'SELECT id, table_number as tableNumber, capacity, status, x_pos as xPos, y_pos as yPos, shape, floor_id as floorId FROM restaurant_tables WHERE floor_id = ? ORDER BY table_number ASC',
      [floorId]
    );
    res.json(tables);
  } catch (error) {
    console.error('Error fetching tables for floor:', error);
    res.status(500).json({ error: 'Failed to fetch tables' });
  }
});

app.post('/api/floors/:floorId/tables/batch', async (req, res) => {
  const { floorId } = req.params;
  const tables = req.body;
  
  if (!Array.isArray(tables)) {
    return res.status(400).json({ error: 'Expected an array of tables' });
  }

  const pool = db.getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Remove old tables not in the new layout
    const newTableIds = tables.filter(t => t.id).map(t => t.id);
    if (newTableIds.length > 0) {
      await connection.query(
        `DELETE FROM restaurant_tables WHERE floor_id = ? AND id NOT IN (?)`,
        [floorId, newTableIds]
      );
    } else {
      await connection.query(`DELETE FROM restaurant_tables WHERE floor_id = ?`, [floorId]);
    }

    // Insert or update tables
    for (const t of tables) {
      if (t.id) {
        await connection.query(
          `UPDATE restaurant_tables 
           SET table_number = ?, capacity = ?, status = ?, x_pos = ?, y_pos = ?, shape = ? 
           WHERE id = ? AND floor_id = ?`,
          [t.tableNumber, t.capacity, t.status, t.xPos, t.yPos, t.shape, t.id, floorId]
        );
      } else {
        await connection.query(
          `INSERT INTO restaurant_tables (floor_id, table_number, capacity, status, x_pos, y_pos, shape) 
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [floorId, t.tableNumber, t.capacity, t.status, t.xPos, t.yPos, t.shape]
        );
      }
    }

    await connection.commit();
    
    // Broadcast all tables
    const allTables = await db.query('SELECT id, table_number as tableNumber, capacity, status, x_pos as xPos, y_pos as yPos, shape, floor_id as floorId FROM restaurant_tables ORDER BY table_number ASC');
    broadcast('tables:all', allTables);

    res.json({ message: 'Layout saved successfully' });
  } catch (error) {
    await connection.rollback();
    console.error('Error saving floor layout:', error);
    res.status(500).json({ error: 'Failed to save layout' });
  } finally {
    connection.release();
  }
});

// Get table by table_number
app.get('/api/tables/number/:tableNumber', async (req, res) => {
  const { tableNumber } = req.params;
  try {
    const tables = await db.query('SELECT id, table_number as tableNumber, capacity, status, x_pos as xPos, y_pos as yPos, shape, floor_id as floorId FROM restaurant_tables WHERE table_number = ?', [tableNumber]);
    if (tables.length > 0) {
      res.json(tables[0]);
    } else {
      res.status(404).json({ error: 'Table not found' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update table status
app.patch('/api/tables/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    await db.query('UPDATE restaurant_tables SET status = ? WHERE id = ?', [status, id]);
    const updatedTable = await db.query('SELECT id, table_number as tableNumber, capacity, status, x_pos as xPos, y_pos as yPos, shape, floor_id as floorId FROM restaurant_tables WHERE id = ?', [id]);
    if (updatedTable.length > 0) {
      broadcast('table:updated', updatedTable[0]);
    }
    res.json({ message: 'Table status updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Validate Coupon
app.post('/api/coupons/validate', async (req, res) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ error: 'Code is required' });

  try {
    const coupons = await db.query('SELECT * FROM coupons WHERE code = ?', [code]);
    if (coupons.length === 0) {
      return res.status(404).json({ error: 'Invalid coupon code' });
    }
    const coupon = coupons[0];
    if (coupon.is_used) {
      return res.status(400).json({ error: 'Coupon has already been used' });
    }
    if (new Date(coupon.expires_at) < new Date()) {
      return res.status(400).json({ error: 'Coupon has expired' });
    }
    
    res.json({ valid: true, discount_percentage: coupon.discount_percentage, coupon_id: coupon.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Orders Routes
app.get('/api/orders', async (req, res) => {
  try {
    const orders = await db.query('SELECT * FROM orders ORDER BY created_at DESC');
    if (orders.length === 0) return res.json([]);

    const orderItems = await db.query(`
      SELECT oi.*, mi.name as item_name 
      FROM order_items oi
      JOIN menu_items mi ON oi.menu_item_id = mi.id
    `);

    const itemsMap = {};
    orderItems.forEach(item => {
      if (!itemsMap[item.order_id]) itemsMap[item.order_id] = [];
      itemsMap[item.order_id].push(item);
    });

    const detailedOrders = orders.map(order => ({
      ...order,
      items: itemsMap[order.id] || []
    }));

    res.json(detailedOrders);
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

app.post('/api/orders', async (req, res) => {
  const { type, table_number, customer_name, customer_id, customer_email, items, subtotal, tax, discount, total, payment_method } = req.body;
  
  if (!items || !items.length || subtotal === undefined || total === undefined || !payment_method) {
    return res.status(400).json({ error: 'Missing required order details' });
  }

  const orderNumber = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

  const pool = db.getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    let finalCustomerId = customer_id || null;
    
    // Auto-create or link customer if email is provided
    if (customer_email && !finalCustomerId) {
      const [existing] = await connection.query('SELECT id FROM customers WHERE email = ?', [customer_email]);
      if (existing.length > 0) {
        finalCustomerId = existing[0].id;
      } else {
        const [insertRes] = await connection.query('INSERT INTO customers (name, phone, email) VALUES (?, ?, ?)', [customer_name || 'Guest', 'temp-' + Date.now(), customer_email]);
        finalCustomerId = insertRes.insertId;
      }
    }

    const [orderResult] = await connection.query(
      `INSERT INTO orders (order_number, type, table_number, customer_name, customer_id, subtotal, tax, discount, total, payment_method) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [orderNumber, type, table_number || null, customer_name || null, finalCustomerId, subtotal, tax, discount || 0.00, total, payment_method]
    );

    const orderId = orderResult.insertId;

    for (const item of items) {
      await connection.query(
        `INSERT INTO order_items (order_id, menu_item_id, quantity, price, notes) VALUES (?, ?, ?, ?, ?)`,
        [orderId, item.id, item.quantity, item.price, item.notes || '']
      );
    }

    await connection.commit();
    
    // If dine-in, mark table as occupied
    if (type === 'dine-in' && table_number) {
      try {
        await connection.query('UPDATE restaurant_tables SET status = ? WHERE table_number = ?', ['occupied', table_number]);
        const updatedTable = await connection.query('SELECT id, table_number as tableNumber, capacity, status, x_pos as xPos, y_pos as yPos, shape, floor_id as floorId FROM restaurant_tables WHERE table_number = ?', [table_number]);
        if (updatedTable[0].length > 0) broadcast('table:updated', updatedTable[0][0]);
      } catch (tableErr) {
        console.error('Error updating table status:', tableErr);
      }
    }

    const [newOrderRow] = await connection.query('SELECT * FROM orders WHERE id = ?', [orderId]);
    const [newOrderItems] = await connection.query(`
      SELECT oi.*, mi.name as item_name 
      FROM order_items oi
      JOIN menu_items mi ON oi.menu_item_id = mi.id
      WHERE oi.order_id = ?
    `, [orderId]);

    const fullOrder = { ...newOrderRow[0], items: newOrderItems };

    // Broadcast new order to all WebSocket clients (kitchen + customer displays)
    broadcast('order:new', fullOrder);

    res.status(201).json(fullOrder);
  } catch (error) {
    await connection.rollback();
    console.error('Error creating order in transaction:', error);
    res.status(500).json({ error: 'Failed to process order' });
  } finally {
    connection.release();
  }
});

app.patch('/api/orders/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  
  if (!status) {
    return res.status(400).json({ error: 'Status is required' });
  }

  try {
    await db.query('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
    
    // Get updated order
    const updatedOrders = await db.query('SELECT * FROM orders WHERE id = ?', [id]);
    const updatedOrder = updatedOrders[0];
    
    // If completed, free up the table
    if ((status === 'completed' || status === 'cancelled') && updatedOrder && updatedOrder.table_number) {
      try {
        await db.query('UPDATE restaurant_tables SET status = ? WHERE table_number = ?', ['available', updatedOrder.table_number]);
        const updatedTable = await db.query('SELECT id, table_number as tableNumber, capacity, status, x_pos as xPos, y_pos as yPos, shape, floor_id as floorId FROM restaurant_tables WHERE table_number = ?', [updatedOrder.table_number]);
        if (updatedTable.length > 0) broadcast('table:updated', updatedTable[0]);
      } catch (tableErr) {
        console.error('Error freeing table:', tableErr);
      }
    }

    // Broadcast order status update
    broadcast('order:status', { orderId: id, status, tableNumber: updatedOrder?.table_number, customerName: updatedOrder?.customer_name });

    res.json({ id, status, message: 'Order status updated successfully' });
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// 6. Analytics / Dashboard Routes
app.get('/api/dashboard/stats', async (req, res) => {
  try {
    const statsQuery = `
      SELECT 
        COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total ELSE 0 END), 0) as totalRevenue,
        COUNT(CASE WHEN status != 'cancelled' THEN 1 END) as totalOrders,
        COALESCE(AVG(CASE WHEN status = 'completed' THEN total END), 0) as avgOrderValue,
        COUNT(CASE WHEN status IN ('pending', 'preparing', 'ready') THEN 1 END) as activeOrders
      FROM orders
    `;
    const [stats] = await db.query(statsQuery);

    // Sales by day (last 7 days)
    const salesByDayQuery = `
      SELECT 
        DATE_FORMAT(created_at, '%Y-%m-%d') as date, 
        SUM(total) as revenue, 
        COUNT(*) as count 
      FROM orders 
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) AND status != 'cancelled'
      GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
      ORDER BY date ASC
    `;
    const salesByDay = await db.query(salesByDayQuery);

    // Top 5 items sold
    const topItemsQuery = `
      SELECT 
        mi.name, 
        SUM(oi.quantity) as quantity, 
        SUM(oi.quantity * oi.price) as revenue 
      FROM order_items oi
      JOIN menu_items mi ON oi.menu_item_id = mi.id
      JOIN orders o ON oi.order_id = o.id
      WHERE o.status != 'cancelled'
      GROUP BY mi.id, mi.name
      ORDER BY quantity DESC
      LIMIT 5
    `;
    const topItems = await db.query(topItemsQuery);

    // Category breakdown
    const categoryBreakdownQuery = `
      SELECT 
        c.name as name,
        c.color as color,
        COUNT(oi.id) as count, 
        COALESCE(SUM(oi.quantity * oi.price), 0) as value
      FROM order_items oi
      JOIN menu_items mi ON oi.menu_item_id = mi.id
      JOIN categories c ON mi.category_id = c.id
      JOIN orders o ON oi.order_id = o.id
      WHERE o.status != 'cancelled'
      GROUP BY c.id, c.name, c.color
      ORDER BY value DESC
    `;
    const categoryBreakdown = await db.query(categoryBreakdownQuery);

    // Daily sales by hour (for today's pie/bar chart)
    const hourlySalesQuery = `
      SELECT 
        HOUR(created_at) as hour,
        COUNT(*) as orders,
        COALESCE(SUM(total), 0) as revenue
      FROM orders
      WHERE DATE(created_at) = CURDATE() AND status != 'cancelled'
      GROUP BY HOUR(created_at)
      ORDER BY hour ASC
    `;
    const hourlySales = await db.query(hourlySalesQuery);

    // Order type breakdown (dine-in vs takeaway)
    const orderTypeQuery = `
      SELECT 
        type,
        COUNT(*) as count,
        COALESCE(SUM(total), 0) as revenue
      FROM orders
      WHERE status != 'cancelled'
      GROUP BY type
    `;
    const orderTypes = await db.query(orderTypeQuery);

    // Payment method breakdown
    const paymentMethodQuery = `
      SELECT 
        payment_method,
        COUNT(*) as count,
        COALESCE(SUM(total), 0) as revenue
      FROM orders
      WHERE status != 'cancelled'
      GROUP BY payment_method
    `;
    const paymentMethods = await db.query(paymentMethodQuery);

    res.json({
      summary: {
        totalRevenue: parseFloat(stats.totalRevenue),
        totalOrders: parseInt(stats.totalOrders),
        avgOrderValue: parseFloat(stats.avgOrderValue),
        activeOrders: parseInt(stats.activeOrders)
      },
      salesByDay: salesByDay.map(row => ({
        ...row,
        revenue: parseFloat(row.revenue),
        count: parseInt(row.count)
      })),
      topItems: topItems.map(row => ({
        ...row,
        quantity: parseInt(row.quantity),
        revenue: parseFloat(row.revenue)
      })),
      categoryBreakdown: categoryBreakdown.map(row => ({
        ...row,
        count: parseInt(row.count),
        value: parseFloat(row.value)
      })),
      hourlySales: hourlySales.map(row => ({
        hour: parseInt(row.hour),
        orders: parseInt(row.orders),
        revenue: parseFloat(row.revenue)
      })),
      orderTypes: orderTypes.map(row => ({
        type: row.type,
        count: parseInt(row.count),
        revenue: parseFloat(row.revenue)
      })),
      paymentMethods: paymentMethods.map(row => ({
        method: row.payment_method,
        count: parseInt(row.count),
        revenue: parseFloat(row.revenue)
      }))
    });
  } catch (error) {
    console.error('Error fetching analytics stats:', error);
    res.status(500).json({ error: 'Failed to fetch analytics statistics' });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', wsClients: clients.size, timestamp: new Date().toISOString() });
});

// Start Server
db.initDB()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
      console.log(`WebSocket server available at ws://localhost:${PORT}/ws`);
    });
  })
  .catch(err => {
    console.error('Failed to start server because of database error:', err);
  });
