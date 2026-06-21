require('dotenv').config();
const mysql = require('mysql2/promise');
const { faker } = require('@faker-js/faker');

const BATCH_SIZE = 300;

async function seedMassive() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    database: process.env.DB_NAME || 'odoo'
  });

  try {
    console.log(`Starting massive seed of ${BATCH_SIZE} records per model...`);

    // 1. Users
    const users = [];
    for (let i = 0; i < BATCH_SIZE; i++) {
      users.push([
        faker.internet.username() + faker.string.alphanumeric(4), // using username() in v8+
        '$2a$10$XbO31fE6k4E93qZ1j65s.exM05Mh/rEZZh.tB0Pq0/5lV59751ZMC', // Dummy hash for 'password'
        faker.person.fullName(),
        faker.helpers.arrayElement(['ADMIN', 'CASHIER', 'KITCHEN'])
      ]);
    }
    await connection.query('INSERT IGNORE INTO users (username, password, full_name, role) VALUES ?', [users]);
    console.log(`✅ Seeded ${BATCH_SIZE} users`);

    // 2. Customers
    const customers = [];
    for (let i = 0; i < BATCH_SIZE; i++) {
      customers.push([
        faker.person.fullName(),
        faker.internet.email(),
        faker.phone.number(),
        faker.date.past()
      ]);
    }
    await connection.query('INSERT IGNORE INTO customers (name, email, phone, created_at) VALUES ?', [customers]);
    console.log(`✅ Seeded ${BATCH_SIZE} customers`);

    // 3. Categories
    const categories = [];
    for (let i = 0; i < BATCH_SIZE; i++) {
      categories.push([
        faker.commerce.department() + ' ' + faker.string.alphanumeric(5),
        faker.color.rgb()
      ]);
    }
    await connection.query('INSERT IGNORE INTO categories (name, color) VALUES ?', [categories]);
    const [catIds] = await connection.query('SELECT id FROM categories ORDER BY id DESC LIMIT ?', [BATCH_SIZE]);
    console.log(`✅ Seeded ${BATCH_SIZE} categories`);

    // 4. Menu Items
    const menuItems = [];
    for (let i = 0; i < BATCH_SIZE; i++) {
      menuItems.push([
        faker.helpers.arrayElement(catIds).id,
        faker.commerce.productName() + ' ' + faker.string.alphanumeric(5),
        faker.commerce.productDescription(),
        parseFloat(faker.commerce.price({ min: 50, max: 1000 })),
        faker.image.urlFood(),
        faker.datatype.boolean()
      ]);
    }
    await connection.query('INSERT IGNORE INTO menu_items (category_id, name, description, price, image_url, is_available) VALUES ?', [menuItems]);
    const [menuItemIds] = await connection.query('SELECT id, price FROM menu_items ORDER BY id DESC LIMIT ?', [BATCH_SIZE]);
    console.log(`✅ Seeded ${BATCH_SIZE} menu items`);

    // 5. Floors
    const floors = [];
    for (let i = 0; i < BATCH_SIZE; i++) {
      floors.push([
        'Floor ' + faker.string.alphanumeric(6),
        faker.number.int({ min: 1, max: 10 })
      ]);
    }
    await connection.query('INSERT IGNORE INTO floors (name, level) VALUES ?', [floors]);
    const [floorIds] = await connection.query('SELECT id FROM floors ORDER BY id DESC LIMIT ?', [BATCH_SIZE]);
    console.log(`✅ Seeded ${BATCH_SIZE} floors`);

    // 6. Restaurant Tables
    const tables = [];
    for (let i = 0; i < BATCH_SIZE; i++) {
      tables.push([
        faker.helpers.arrayElement(floorIds).id,
        'T-' + faker.string.alphanumeric(8).toUpperCase(),
        faker.number.int({ min: 2, max: 12 }),
        faker.helpers.arrayElement(['available', 'occupied', 'reserved']),
        faker.number.int({ min: 0, max: 1000 }),
        faker.number.int({ min: 0, max: 1000 }),
        faker.helpers.arrayElement(['round', 'square', 'rectangle'])
      ]);
    }
    await connection.query('INSERT IGNORE INTO restaurant_tables (floor_id, table_number, capacity, status, x_pos, y_pos, shape) VALUES ?', [tables]);
    console.log(`✅ Seeded ${BATCH_SIZE} restaurant tables`);

    // 7. Coupons
    const coupons = [];
    for (let i = 0; i < BATCH_SIZE; i++) {
      coupons.push([
        faker.string.alphanumeric({ length: 8, casing: 'upper' }),
        parseFloat(faker.commerce.price({ min: 5, max: 50 })), // reusing price for random decimal
        faker.date.future(),
        faker.datatype.boolean(),
        faker.date.past()
      ]);
    }
    await connection.query('INSERT IGNORE INTO coupons (code, discount_percentage, valid_until, is_active, created_at) VALUES ?', [coupons]);
    console.log(`✅ Seeded ${BATCH_SIZE} coupons`);

    // 8. Orders
    const [customerRecords] = await connection.query('SELECT id, name FROM customers LIMIT ?', [BATCH_SIZE]);
    const orders = [];
    for (let i = 0; i < BATCH_SIZE; i++) {
      const cust = faker.helpers.arrayElement(customerRecords);
      const subtotal = parseFloat(faker.commerce.price({ min: 100, max: 5000 }));
      const tax = parseFloat((subtotal * 0.05).toFixed(2));
      const total = parseFloat((subtotal + tax).toFixed(2));
      
      orders.push([
        'ORD-' + faker.string.alphanumeric(10).toUpperCase(),
        faker.helpers.arrayElement(['dine-in', 'takeaway', 'delivery']),
        faker.number.int({ min: 1, max: 50 }).toString(),
        cust.id,
        cust.name,
        faker.helpers.arrayElement(['pending', 'preparing', 'ready', 'completed', 'cancelled']),
        subtotal,
        tax,
        0, // discount
        total,
        faker.helpers.arrayElement(['cash', 'card', 'upi']),
        faker.date.recent({ days: 30 })
      ]);
    }
    const [orderInsertResult] = await connection.query(`
      INSERT IGNORE INTO orders (order_number, type, table_number, customer_id, customer_name, status, subtotal, tax, discount, total, payment_method, created_at) 
      VALUES ?
    `, [orders]);
    console.log(`✅ Seeded ${BATCH_SIZE} orders`);

    // We must query newly added orders to get IDs for order_items.
    const [orderRecords] = await connection.query('SELECT id FROM orders ORDER BY id DESC LIMIT ?', [BATCH_SIZE]);

    // 9. Order Items
    const orderItems = [];
    // Just inject 300 order items randomly attached to our new orders
    for (let i = 0; i < BATCH_SIZE; i++) {
      const order = faker.helpers.arrayElement(orderRecords);
      const item = faker.helpers.arrayElement(menuItemIds);
      orderItems.push([
        order.id,
        item.id,
        faker.number.int({ min: 1, max: 5 }),
        item.price,
        faker.helpers.maybe(() => faker.lorem.words(3), { probability: 0.3 }) || ''
      ]);
    }
    await connection.query('INSERT IGNORE INTO order_items (order_id, menu_item_id, quantity, price, notes) VALUES ?', [orderItems]);
    console.log(`✅ Seeded ${BATCH_SIZE} order items`);

    console.log('🎉 Successfully injected 300 records into all 9 data models!');

  } catch (error) {
    console.error('Error seeding data:', error);
  } finally {
    await connection.end();
  }
}

seedMassive();
