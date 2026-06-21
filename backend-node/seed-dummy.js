require('dotenv').config();
const mysql = require('mysql2/promise');

const TAX_RATE = 0.05;

function calcTotals(items) {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const tax = parseFloat((subtotal * TAX_RATE).toFixed(2));
  const total = parseFloat((subtotal + tax).toFixed(2));
  return { subtotal: parseFloat(subtotal.toFixed(2)), tax, discount: 0, total };
}

const forceReseed = process.argv.includes('--force');

async function seedDummyData() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'aroma_pos'
  });

  try {
    const [existingDemo] = await connection.query(
      "SELECT COUNT(*) as count FROM orders WHERE order_number LIKE 'DEMO-%'"
    );
    if (existingDemo[0].count > 0 && !forceReseed) {
      console.log('Dummy cafe data already exists. Run with --force to re-seed.');
      await updateInrPrices(connection);
      return;
    }

    if (forceReseed && existingDemo[0].count > 0) {
      console.log('Removing existing demo orders...');
      await connection.query("DELETE FROM orders WHERE order_number LIKE 'DEMO-%'");
    }

    console.log('Seeding dummy cafe data...');

    const extraCategories = [
      ['Sandwiches & Wraps', '#CD853F'],
      ['Breakfast', '#FF6347']
    ];
    for (const [name, color] of extraCategories) {
      await connection.query(
        'INSERT IGNORE INTO categories (name, color) VALUES (?, ?)',
        [name, color]
      );
    }

    const [categories] = await connection.query('SELECT id, name FROM categories');
    const catMap = Object.fromEntries(categories.map(c => [c.name, c.id]));

    const extraMenuItems = [
      [catMap['Hot Coffee'], 'Mocha', 'Espresso with rich chocolate and steamed milk', 4.50, '', true],
      [catMap['Hot Coffee'], 'Flat White', 'Double ristretto with velvety microfoam', 4.25, '', true],
      [catMap['Cold Drinks'], 'Mango Smoothie', 'Fresh Alphonso mango blended with yogurt', 4.75, '', true],
      [catMap['Cold Drinks'], 'Lemon Iced Tea', 'House-brewed black tea with fresh lemon', 3.25, '', true],
      [catMap['Bakery & Desserts'], 'Cinnamon Roll', 'Warm roll with cream cheese frosting', 3.75, '', true],
      [catMap['Bakery & Desserts'], 'Almond Danish', 'Buttery pastry with almond cream filling', 3.95, '', true],
      [catMap['Teas & Infusions'], 'Masala Chai', 'Spiced Indian tea with ginger and cardamom', 3.50, '', true],
      [catMap['Sandwiches & Wraps'], 'Grilled Cheese', 'Three-cheese sandwich on sourdough', 5.50, '', true],
      [catMap['Sandwiches & Wraps'], 'Veggie Wrap', 'Grilled vegetables with hummus in whole wheat wrap', 5.25, '', true],
      [catMap['Breakfast'], 'Avocado Toast', 'Smashed avocado on multigrain with poached egg', 6.50, '', true],
      [catMap['Breakfast'], 'Pancake Stack', 'Fluffy pancakes with maple syrup and berries', 5.95, '', true]
    ];

    for (const item of extraMenuItems) {
      if (!item[0]) continue;
      await connection.query(
        `INSERT INTO menu_items (category_id, name, description, price, image_url, is_available)
         SELECT ?, ?, ?, ?, ?, ?
         WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE name = ?)`,
        [...item, item[1]]
      );
    }

    const [menuItems] = await connection.query('SELECT id, name, price FROM menu_items');
    let menuMap = Object.fromEntries(menuItems.map(m => [m.name, m]));

    await updateInrPrices(connection);

    const [updatedMenuItems] = await connection.query('SELECT id, name, price FROM menu_items');
    menuMap = Object.fromEntries(updatedMenuItems.map(m => [m.name, m]));

    const dummyOrders = [
      {
        order_number: 'DEMO-001',
        type: 'dine-in',
        table_number: '3',
        customer_name: 'Priya Sharma',
        status: 'completed',
        payment_method: 'upi',
        created_at: '2026-06-18 09:15:00',
        items: [
          { name: 'Cappuccino', quantity: 2 },
          { name: 'Butter Croissant', quantity: 1 }
        ]
      },
      {
        order_number: 'DEMO-002',
        type: 'takeaway',
        table_number: null,
        customer_name: 'Arun Kumar',
        status: 'completed',
        payment_method: 'card',
        created_at: '2026-06-18 12:30:00',
        items: [
          { name: 'Iced Caramel Macchiato', quantity: 1 },
          { name: 'Blueberry Muffin', quantity: 2 }
        ]
      },
      {
        order_number: 'DEMO-003',
        type: 'delivery',
        table_number: null,
        customer_name: 'Meera Patel',
        status: 'completed',
        payment_method: 'upi',
        created_at: '2026-06-19 08:45:00',
        items: [
          { name: 'Avocado Toast', quantity: 1 },
          { name: 'Masala Chai', quantity: 2 }
        ]
      },
      {
        order_number: 'DEMO-004',
        type: 'dine-in',
        table_number: '7',
        customer_name: 'Rajesh Nair',
        status: 'completed',
        payment_method: 'cash',
        created_at: '2026-06-19 14:20:00',
        items: [
          { name: 'Grilled Cheese', quantity: 1 },
          { name: 'Cold Brew Coffee', quantity: 1 },
          { name: 'Chocolate Fudge Brownie', quantity: 1 }
        ]
      },
      {
        order_number: 'DEMO-005',
        type: 'takeaway',
        table_number: null,
        customer_name: 'Sneha Reddy',
        status: 'completed',
        payment_method: 'card',
        created_at: '2026-06-19 17:00:00',
        items: [
          { name: 'Matcha Green Tea Latte', quantity: 1 },
          { name: 'Cinnamon Roll', quantity: 1 }
        ]
      },
      {
        order_number: 'DEMO-006',
        type: 'dine-in',
        table_number: '2',
        customer_name: 'Vikram Singh',
        status: 'completed',
        payment_method: 'upi',
        created_at: '2026-06-17 11:10:00',
        items: [
          { name: 'Espresso', quantity: 2 },
          { name: 'Pancake Stack', quantity: 1 }
        ]
      },
      {
        order_number: 'DEMO-007',
        type: 'dine-in',
        table_number: '5',
        customer_name: 'Ananya Iyer',
        status: 'preparing',
        payment_method: 'card',
        created_at: '2026-06-20 10:05:00',
        items: [
          { name: 'Mocha', quantity: 1 },
          { name: 'Veggie Wrap', quantity: 1 },
          { name: 'Mango Smoothie', quantity: 1, notes: 'Less ice' }
        ]
      },
      {
        order_number: 'DEMO-008',
        type: 'takeaway',
        table_number: null,
        customer_name: 'Karthik Menon',
        status: 'ready',
        payment_method: 'cash',
        created_at: '2026-06-20 10:22:00',
        items: [
          { name: 'Flat White', quantity: 2 },
          { name: 'Almond Danish', quantity: 2 }
        ]
      },
      {
        order_number: 'DEMO-009',
        type: 'delivery',
        table_number: null,
        customer_name: 'Divya Joshi',
        status: 'pending',
        payment_method: 'upi',
        created_at: '2026-06-20 10:35:00',
        items: [
          { name: 'Caffe Latte', quantity: 1 },
          { name: 'Strawberry Cream Shake', quantity: 1 },
          { name: 'Grilled Cheese', quantity: 1, notes: 'Extra cheese' }
        ]
      },
      {
        order_number: 'DEMO-010',
        type: 'dine-in',
        table_number: '1',
        customer_name: 'Guest',
        status: 'cancelled',
        payment_method: 'cash',
        created_at: '2026-06-20 09:50:00',
        items: [
          { name: 'Americano', quantity: 1 }
        ]
      }
    ];

    for (const order of dummyOrders) {
      const lineItems = order.items.map(({ name, quantity, notes = '' }) => {
        const menuItem = menuMap[name];
        return {
          menu_item_id: menuItem.id,
          quantity,
          price: parseFloat(menuItem.price),
          notes
        };
      });

      const totals = calcTotals(lineItems);

      const [orderResult] = await connection.query(
        `INSERT INTO orders (order_number, type, table_number, customer_name, status, subtotal, tax, discount, total, payment_method, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          order.order_number,
          order.type,
          order.table_number,
          order.customer_name,
          order.status,
          totals.subtotal,
          totals.tax,
          totals.discount,
          totals.total,
          order.payment_method,
          order.created_at
        ]
      );

      for (const item of lineItems) {
        await connection.query(
          `INSERT INTO order_items (order_id, menu_item_id, quantity, price, notes) VALUES (?, ?, ?, ?, ?)`,
          [orderResult.insertId, item.menu_item_id, item.quantity, item.price, item.notes]
        );
      }
    }

    console.log(`Added ${extraCategories.length} categories, ${extraMenuItems.length} menu items, and ${dummyOrders.length} sample orders.`);
  } finally {
    await connection.end();
  }
}

async function updateInrPrices(connection) {
  const inrPrices = {
    'Espresso': 120,
    'Cappuccino': 180,
    'Caffe Latte': 200,
    'Americano': 150,
    'Mocha': 220,
    'Flat White': 210,
    'Iced Caramel Macchiato': 250,
    'Cold Brew Coffee': 190,
    'Strawberry Cream Shake': 220,
    'Mango Smoothie': 240,
    'Lemon Iced Tea': 160,
    'Butter Croissant': 130,
    'Chocolate Fudge Brownie': 140,
    'Blueberry Muffin': 120,
    'Cinnamon Roll': 150,
    'Almond Danish': 160,
    'Matcha Green Tea Latte': 230,
    'Chamomile Citrus Tea': 140,
    'Iced Hibiscus Tea': 160,
    'Masala Chai': 100,
    'Grilled Cheese': 280,
    'Veggie Wrap': 260,
    'Avocado Toast': 320,
    'Pancake Stack': 290
  };

  for (const [name, price] of Object.entries(inrPrices)) {
    await connection.query('UPDATE menu_items SET price = ? WHERE name = ?', [price, name]);
  }
  console.log('Menu prices updated to INR (₹).');
}

seedDummyData()
  .then(() => {
    console.log('Dummy cafe data seed complete.');
    process.exit(0);
  })
  .catch(err => {
    console.error('Dummy seed failed:', err.message);
    process.exit(1);
  });
