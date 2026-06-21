const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const connectionConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || ''
};

let pool = null;

async function initDB() {
  try {
    console.log(`Connecting to MySQL server at ${connectionConfig.host}:${connectionConfig.port}...`);
    const tempConnection = await mysql.createConnection(connectionConfig);
    
    const dbName = process.env.DB_NAME || 'aroma_pos';
    await tempConnection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
    await tempConnection.end();
    console.log(`Verified database '${dbName}' exists.`);

    pool = mysql.createPool({
      ...connectionConfig,
      database: dbName,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });

    console.log(`Database connection pool created for '${dbName}'.`);

    await createTables();
    await seedData();

  } catch (error) {
    console.error('Database initialization failed:', error);
    throw error;
  }
}

async function createTables() {
  console.log("Verifying tables exist...");

  // Users Table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(50) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL,
      profile_pic TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;
  `);
  
  // Categories Table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS categories (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      color VARCHAR(50) NOT NULL
    ) ENGINE=InnoDB;
  `);

  // Menu Items Table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS menu_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      category_id INT NOT NULL,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      price DECIMAL(10, 2) NOT NULL,
      image_url VARCHAR(500),
      is_available BOOLEAN DEFAULT TRUE,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
    ) ENGINE=InnoDB;
  `);

  // Customers Table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS customers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      phone VARCHAR(20) NOT NULL UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;
  `);

  // Orders Table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id INT AUTO_INCREMENT PRIMARY KEY,
      order_number VARCHAR(100) NOT NULL UNIQUE,
      type VARCHAR(50) NOT NULL,
      table_number VARCHAR(50),
      customer_name VARCHAR(255),
      customer_id INT NULL,
      status VARCHAR(50) DEFAULT 'pending',
      subtotal DECIMAL(10, 2) NOT NULL,
      tax DECIMAL(10, 2) NOT NULL,
      discount DECIMAL(10, 2) DEFAULT 0.00,
      total DECIMAL(10, 2) NOT NULL,
      payment_method VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_customer_id (customer_id),
      INDEX idx_created_at (created_at),
      INDEX idx_status (status)
    ) ENGINE=InnoDB;
  `);

  // Add customer_id column to orders if it doesn't exist (migration)
  try {
    await pool.query(`ALTER TABLE orders ADD COLUMN customer_id INT NULL AFTER customer_name`);
    console.log("Added customer_id column to orders table.");
  } catch (e) {}

  // Add email column to customers if it doesn't exist
  try {
    await pool.query(`ALTER TABLE customers ADD COLUMN email VARCHAR(255) NULL AFTER phone`);
    console.log("Added email column to customers table.");
  } catch (e) {}

  // Coupons Table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS coupons (
      id INT AUTO_INCREMENT PRIMARY KEY,
      code VARCHAR(50) UNIQUE NOT NULL,
      discount_percentage INT DEFAULT 10,
      customer_id INT,
      is_used BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      expires_at TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
    ) ENGINE=InnoDB;
  `);

  // Rely on Java backend to create floors and restaurant_tables
  // DB schema sync will happen via Java Hibernate.

  // Order Items Table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      order_id INT NOT NULL,
      menu_item_id INT NOT NULL,
      quantity INT NOT NULL,
      price DECIMAL(10, 2) NOT NULL,
      notes TEXT,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE RESTRICT
    ) ENGINE=InnoDB;
  `);

  console.log("Database tables verified/created.");
}

async function seedData() {
  // Check if users exist
  const [usersCount] = await pool.query('SELECT COUNT(*) as count FROM users');
  if (usersCount[0].count === 0) {
    console.log("Seeding test users...");
    const testUsers = [
      ['admin', await bcrypt.hash('admin123', 10), 'admin', ''],
      ['kitchen', await bcrypt.hash('kitchen123', 10), 'kitchen', ''],
      ['customer', await bcrypt.hash('customer123', 10), 'customer', '']
    ];
    for (const [username, password, role, profile_pic] of testUsers) {
      await pool.query('INSERT INTO users (username, password, role, profile_pic) VALUES (?, ?, ?, ?)', [username, password, role, profile_pic]);
    }
  }

  // Check if categories exist
  const [categories] = await pool.query('SELECT COUNT(*) as count FROM categories');
  if (categories[0].count === 0) {
    console.log("Seeding categories...");
    const defaultCategories = [
      ['Hot Coffee', '#8B5A2B'],
      ['Cold Drinks', '#1E90FF'],
      ['Bakery & Desserts', '#D2B48C'],
      ['Teas & Infusions', '#2E8B57']
    ];
    for (const [name, color] of defaultCategories) {
      await pool.query('INSERT INTO categories (name, color) VALUES (?, ?)', [name, color]);
    }
  }

  // Check if menu items exist
  const [menuItems] = await pool.query('SELECT COUNT(*) as count FROM menu_items');
  if (menuItems[0].count === 0) {
    console.log("Seeding menu items...");
    
    const [dbCats] = await pool.query('SELECT id, name FROM categories');
    const catMap = {};
    dbCats.forEach(c => {
      catMap[c.name] = c.id;
    });

    const defaultMenuItems = [
      [catMap['Hot Coffee'], 'Espresso', 'Rich and intense shot of pure espresso', 2.50, '', true],
      [catMap['Hot Coffee'], 'Cappuccino', 'Espresso with steamed milk and thick foam layer', 3.75, '', true],
      [catMap['Hot Coffee'], 'Caffe Latte', 'Mild espresso with silky smooth steamed milk', 4.00, '', true],
      [catMap['Hot Coffee'], 'Americano', 'Espresso shots topped with filtered hot water', 3.00, '', true],
      [catMap['Cold Drinks'], 'Iced Caramel Macchiato', 'Chilled milk, rich caramel drizzle, and fresh espresso', 4.50, '', true],
      [catMap['Cold Drinks'], 'Cold Brew Coffee', 'Slow-steeped signature coffee served over ice', 3.95, '', true],
      [catMap['Cold Drinks'], 'Strawberry Cream Shake', 'Creamy strawberry milkshake topped with whipped cream', 4.25, '', true],
      [catMap['Bakery & Desserts'], 'Butter Croissant', 'Flaky, golden-brown and buttery French pastry', 3.25, '', true],
      [catMap['Bakery & Desserts'], 'Chocolate Fudge Brownie', 'Decadent chocolate brownie topped with crunchy walnuts', 3.50, '', true],
      [catMap['Bakery & Desserts'], 'Blueberry Muffin', 'Soft, fluffy muffin packed with wild blueberries', 3.00, '', true],
      [catMap['Teas & Infusions'], 'Matcha Green Tea Latte', 'Premium Japanese matcha whisked with sweet steamed milk', 4.25, '', true],
      [catMap['Teas & Infusions'], 'Chamomile Citrus Tea', 'Soothing decaf herbal tea with subtle notes of orange', 3.00, '', true],
      [catMap['Teas & Infusions'], 'Iced Hibiscus Tea', 'Refreshing ruby-red hibiscus tea with a squeeze of fresh lime', 3.50, '', true]
    ];

    for (const item of defaultMenuItems) {
      await pool.query(
        'INSERT INTO menu_items (category_id, name, description, price, image_url, is_available) VALUES (?, ?, ?, ?, ?, ?)',
        item
      );
    }
  }

  // Seed a default floor with tables if none exist
  const [floorCount] = await pool.query('SELECT COUNT(*) as count FROM floors');
  if (floorCount[0].count === 0) {
    console.log("Seeding default floor and tables...");
    const [floorResult] = await pool.query(
      "INSERT INTO floors (name, level) VALUES (?, ?)",
      ['Main Hall', 1]
    );
    const floorId = floorResult.insertId;

    const defaultTables = [
      ['T1', 4, 50,  50,  'rectangle'],
      ['T2', 4, 220, 50,  'rectangle'],
      ['T3', 4, 390, 50,  'rectangle'],
      ['T4', 2, 50,  200, 'circle'],
      ['T5', 6, 220, 200, 'rectangle'],
      ['T6', 4, 390, 200, 'rectangle'],
      ['T7', 4, 50,  350, 'rectangle'],
      ['T8', 2, 220, 350, 'circle'],
      ['T9', 4, 390, 350, 'rectangle']
    ];
    for (const [table_number, capacity, x_pos, y_pos, shape] of defaultTables) {
      await pool.query(
        'INSERT INTO restaurant_tables (floor_id, table_number, capacity, status, x_pos, y_pos, shape) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [floorId, table_number, capacity, 'available', x_pos, y_pos, shape]
      );
    }
  }

  console.log("Database seeding verified.");
}

async function query(sql, params) {
  if (!pool) {
    throw new Error('Database pool not initialized. Call initDB first.');
  }
  const [results] = await pool.query(sql, params);
  return results;
}

module.exports = {
  initDB,
  query,
  getPool: () => pool
};
