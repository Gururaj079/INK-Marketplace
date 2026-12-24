"use strict";
require("dotenv").config();
const express = require("express");
const path = require("path");
const crypto = require("crypto");
const pool = require("./backend/lib/mysql");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const FRONTEND_DIR = path.resolve(__dirname, "public");
const CONDITIONS = ["New", "Like New", "Good", "Fair"];
const DELIVERY = { packed: "Packed and ready", shipped: "Shipped", delivered: "Delivered" };
app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));
app.use((req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });

function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}
function orderNumber(ref) {
  const match = /^ord-(\d+)$/.exec(String(ref || ""));
  return match ? Number(match[1]) : null;
}
function orderReference(id) { return "ord-" + String(id); }
function isAdmin(req) {
  const expected = process.env.ADMIN_TOKEN || "";
  const supplied = req.get("X-Admin-Token") || "";
  if (expected.length < 32 || supplied.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(supplied));
}
function requireAdmin(req, res) {
  if (isAdmin(req)) return true;
  fail(res, 401, "Admin authentication required. Check your admin token.");
  return false;
}

async function productsQuery(connection = pool) {
  const [rows] = await connection.execute(
    `SELECT
      p.product_id AS productId,
      p.product_id AS _id,
      p.website_id AS id,
      p.product_name AS name,
      c.category_name AS category,
      p.category_id AS categoryId,
      p.seller_id AS sellerId,
      s.seller_name AS sellerName,
      s.mobile AS sellerMobile,
      p.product_condition AS productCondition,
      p.price,
      p.stock,
      p.description,
      p.image
    FROM product p
    JOIN category c
      ON c.category_id = p.category_id
    LEFT JOIN seller s
      ON s.seller_id = p.seller_id
    ORDER BY p.product_id DESC`
  );

  for (const row of rows) {
    row.price = Number(row.price);
    row.condition = row.productCondition;
    delete row.productCondition;
  }

  return rows;
}

async function orderDetails(ids) {
  if (!ids.length) return { items: new Map(), messages: new Map() };
  const marks = ids.map(() => "?").join(",");
  const [itemRows] = await pool.execute(
    "SELECT i.order_id AS orderId, p.website_id AS id, p.product_name AS name, i.unit_price AS price, i.quantity AS qty FROM order_items i JOIN product p ON p.product_id = i.product_id WHERE i.order_id IN (" + marks + ") ORDER BY i.order_id, p.product_id",
    ids,
  );
  const [messageRows] = await pool.execute(
    "SELECT message_id AS id, order_id AS dbOrderId, sender, message_text AS text, created_at AS createdAt FROM messages WHERE order_id IN (" + marks + ") ORDER BY created_at, message_id",
    ids,
  );
  const items = new Map();
  const messages = new Map();
  for (const item of itemRows) {
    const key = Number(item.orderId);
    item.price = Number(item.price);
    item.qty = Number(item.qty);
    if (!items.has(key)) items.set(key, []);
    items.get(key).push(item);
  }
  for (const message of messageRows) {
    const key = Number(message.dbOrderId);
    message.from = message.sender;
    message.orderId = orderReference(key);
    delete message.sender;
    delete message.dbOrderId;
    if (!messages.has(key)) messages.set(key, []);
    messages.get(key).push(message);
  }
  return { items, messages };
}

app.get("/api", async (req, res) => {
  try {
    await pool.execute("SELECT 1");
    res.json({ success: true, name: "INK Marketplace API", status: "online", database: { engine: "MySQL-compatible", name: process.env.DB_NAME || "rassam_market" } });
  } catch (error) {
    console.error("Database health check:", error.message);
    res.status(503).json({ success: false, status: "database-disconnected", message: "Check the database connection settings." });
  }
});
app.get("/api/health", async (req, res) => {
  try {
    await pool.execute("SELECT 1");
    res.json({ success: true, name: "INK", status: "online", database: "connected", timestamp: new Date().toISOString() });
  } catch (error) {
    console.error("Health check failed:", error.message);
    fail(res, 503, "The database is not reachable. Check the database connection settings.");
  }
});
app.get("/api/products", async (req, res) => {
  try { res.json({ success: true, products: await productsQuery() }); }
  catch (error) {
    console.error("Products API error:", error.message);
    fail(res, 500, "Could not load products. Check the WAMP tables.");
  }
});

app.post("/api/listings", async (req, res) => {
  const body = req.body || {};
  const trim = (value) => (typeof value === "string" ? value.trim() : "");
  const sellerName = trim(body.sellerName);
  const sellerMobile = trim(body.sellerMobile);
  const name = trim(body.title);
  const categoryName = trim(body.category);
  const condition = trim(body.condition);
  const description = trim(body.description);
  const price = Number(body.price);
  const stock = Number(body.stock);
  const image = trim(body.image);
  if (sellerName.length < 2 || sellerName.length > 80) return fail(res, 400, "Seller name must be between 2 and 80 characters.");
  if (!/^[0-9]{10}$/.test(sellerMobile)) return fail(res, 400, "Enter a valid 10-digit mobile number.");
  if (name.length < 2 || name.length > 100) return fail(res, 400, "Component name must be between 2 and 100 characters.");
  if (!Number.isInteger(price) || price < 1 || price > 1000000) return fail(res, 400, "Price must be between ₹1 and ₹10,00,000.");
  if (!Number.isInteger(stock) || stock < 1 || stock > 999) return fail(res, 400, "Quantity must be between 1 and 999.");
  if (description.length > 1000) return fail(res, 400, "Description cannot exceed 1000 characters.");
  const validImage = !image || (/^https:\/\//i.test(image) && image.length <= 2000) ||
    (image.length <= 600000 && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image));
  if (!validImage) return fail(res, 400, "Use an HTTPS image link or a supported image under 600 KB.");

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [categories] = await connection.execute("SELECT category_id FROM category WHERE category_name = ?", [categoryName]);
    if (!categories.length) {
      await connection.rollback();
      return fail(res, 400, "Choose a category that exists in the category table.");
    }
    await connection.execute(
      "INSERT INTO seller (seller_name, mobile) VALUES (?, ?) ON DUPLICATE KEY UPDATE seller_name = VALUES(seller_name)",
      [sellerName, sellerMobile],
    );
    const [sellers] = await connection.execute("SELECT seller_id FROM seller WHERE mobile = ?", [sellerMobile]);
   const websiteId = "student-" + crypto.randomUUID();

await connection.execute(
    `INSERT INTO product
    (website_id, product_name,
     category_id, seller_id, product_condition,
     price, stock, description, image)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
        websiteId,
        name,
        categories[0].category_id,
        sellers[0].seller_id,
        condition,
        price,
        stock,
        description,
        image
    ]
);
    await connection.commit();
    res.status(201).json({ success: true, listing: { id: websiteId, name } });
  } catch (error) {
    await connection.rollback();
    console.error("Sell listing error:", error.message);
    fail(res, 500, "Could not save listing. Please try again.");
  } finally { connection.release(); }
});

app.route("/api/orders")
  .get(async (req, res) => {
    try {
      const requested = String(req.query.orderId || "").trim();
      if (requested) {
        const id = orderNumber(requested);
        if (!id) return fail(res, 400, "Enter an order reference such as ord-1.");
        const [orders] = await pool.execute(
          "SELECT o.order_id AS orderId, o.status, o.delivery, o.order_date AS orderDate, o.created_at AS createdAt FROM orders o WHERE o.order_id = ?",
          [id],
        );
        if (!orders.length) return fail(res, 404, "We couldn't find an order with that code. Please check it and try again.");
        const [items] = await pool.execute(
          "SELECT p.product_name AS name, oi.quantity AS qty FROM order_items oi JOIN product p ON p.product_id = oi.product_id WHERE oi.order_id = ? ORDER BY p.product_id",
          [id],
        );
        return res.json({ success: true, order: { id: orderReference(id), status: orders[0].status, delivery: orders[0].delivery, createdAt: orders[0].createdAt || orders[0].orderDate, updatedAt: orders[0].createdAt || orders[0].orderDate, items: items.map((item) => ({ name: item.name, qty: Number(item.qty) })) } });
      }
      const [rows] = await pool.execute("SELECT COUNT(*) AS count FROM orders");
      res.json({ success: true, count: Number(rows[0].count) });
    } catch (error) {
      console.error("Order lookup error:", error.message);
      fail(res, 500, "Unable to load the order right now.");
    }
  })
  .post(async (req, res) => {
    const body = req.body || {};
    const name = String(body.name || "").trim();
    const phone = String(body.phone || "").replace(/\s+/g, "");
    const address = String(body.address || "").trim();
    const pincode = String(body.pincode || "").trim();
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (name.length < 2 || name.length > 80 || !/^[0-9]{10}$/.test(phone) || address.length < 3 || address.length > 250 || !/^[0-9]{6}$/.test(pincode) || rawItems.length < 1 || rawItems.length > 30) {
      return fail(res, 400, "Please provide valid delivery details and cart items.");
    }
    const quantityByProduct = new Map();
    for (const item of rawItems) {
      const websiteId = String(item.id || "");
      const qty = Number(item.qty);
      if (!websiteId || !Number.isInteger(qty) || qty < 1 || qty > 100) return fail(res, 400, "Invalid product or quantity.");
      quantityByProduct.set(websiteId, (quantityByProduct.get(websiteId) || 0) + qty);
    }
    const connection = await pool.getConnection();
    let transactionStarted = false;
    try {
      const websiteIds = [...quantityByProduct.keys()];
      const [products] = await connection.query(
        "SELECT product_id, website_id, product_name, price, stock FROM product WHERE website_id IN (?)",
        [websiteIds],
      );
      const productByWebsiteId = new Map(products.map((product) => [product.website_id, product]));
      const items = [];
      for (const [websiteId, qty] of quantityByProduct) {
        const product = productByWebsiteId.get(websiteId);
        if (!product) return fail(res, 400, "Product not found: " + websiteId);
        items.push({ productId: product.product_id, id: product.website_id, name: product.product_name, price: Number(product.price), qty });
      }
      const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
      await connection.beginTransaction();
      transactionStarted = true;
      await connection.execute(
        "INSERT INTO customer (customer_name, phone) VALUES (?, ?) ON DUPLICATE KEY UPDATE customer_name = VALUES(customer_name)",
        [name, phone],
      );
      const [customers] = await connection.execute("SELECT customer_id FROM customer WHERE phone = ?", [phone]);
      const [orderResult] = await connection.execute(
        "INSERT INTO orders (customer_id, address, pincode, order_date, status, delivery) VALUES (?, ?, ?, CURDATE(), 'awaiting-payment', 'packed')",
        [customers[0].customer_id, address, pincode],
      );
      const orderId = Number(orderResult.insertId);
      for (const item of items) {
        await connection.execute(
          "INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)",
          [orderId, item.productId, item.qty, item.price],
        );
      }
      await connection.commit();
      res.status(201).json({
        success: true,
        message: "Order saved successfully!",
        order: { id: orderReference(orderId), items: items.map(({ id, name, price, qty }) => ({ id, name, price, qty })), amountRupees: total, status: "awaiting-payment" },
      });
    } catch (error) {
      if (transactionStarted) await connection.rollback();
      console.error("Order save error:", error.message);
      fail(res, 500, "Unable to process the order right now.");
    } finally { connection.release(); }
  });

app.route("/api/messages")
  .get(async (req, res) => {
    const id = orderNumber(req.query.orderId);
    if (!id) return fail(res, 400, "Enter an order reference such as ord-1.");
    try {
      const [orders] = await pool.execute("SELECT order_id, status, delivery FROM orders WHERE order_id = ?", [id]);
      if (!orders.length) return fail(res, 404, "Order not found.");
      const [rows] = await pool.execute("SELECT message_id AS id, sender, message_text AS text, created_at AS createdAt FROM messages WHERE order_id = ? ORDER BY created_at, message_id", [id]);
      res.json({ success: true, order: { id: orderReference(id), status: orders[0].status, delivery: orders[0].delivery }, messages: rows.map((message) => ({ id: message.id, from: message.sender, text: message.text, createdAt: message.createdAt })) });
    } catch (error) {
      console.error("Messages API error:", error.message);
      fail(res, 500, "Unable to load messages right now.");
    }
  })
  .post(async (req, res) => {
    const body = req.body || {};
    const id = orderNumber(body.orderId);
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!id) return fail(res, 400, "Enter an order reference such as ord-1.");
    if (!text || text.length > 500) return fail(res, 400, "Message must contain 1–500 characters.");
    try {
      const [orders] = await pool.execute("SELECT order_id FROM orders WHERE order_id = ?", [id]);
      if (!orders.length) return fail(res, 404, "Order not found.");
      await pool.execute("INSERT INTO messages (order_id, sender, message_text, created_at) VALUES (?, 'customer', ?, NOW())", [id, text]);
      res.status(201).json({ success: true, message: "Your message has been saved." });
    } catch (error) {
      console.error("Messages API error:", error.message);
      fail(res, 500, "Unable to process your message right now.");
    }
  });

app.get("/api/admin/data", async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const products = await productsQuery();
    const [sellers] = await pool.execute("SELECT s.seller_id AS sellerId, s.seller_id AS _id, s.seller_name AS sellerName, s.mobile AS sellerMobile, p.website_id AS listingId FROM seller s LEFT JOIN product p ON p.seller_id = s.seller_id ORDER BY s.seller_id DESC");
    const [orders] = await pool.execute(
      "SELECT o.order_id AS dbOrderId, o.customer_id AS customerId, c.customer_name AS name, c.phone, o.address, o.pincode, o.status, o.delivery, o.order_date AS orderDate, o.created_at AS createdAt, (SELECT COALESCE(SUM(i.quantity * i.unit_price), 0) FROM order_items i WHERE i.order_id = o.order_id) AS amountRupees FROM orders o JOIN customer c ON c.customer_id = o.customer_id ORDER BY o.order_id DESC LIMIT 500",
    );
    const details = await orderDetails(orders.map((order) => Number(order.dbOrderId)));
    const buyerMap = new Map();
    const outputOrders = orders.map((order) => {
      const dbOrderId = Number(order.dbOrderId);
      const key = String(order.phone || order.name || dbOrderId);
      if (!buyerMap.has(key)) buyerMap.set(key, { name: order.name || "Buyer", phone: order.phone || "", orderCount: 0 });
      buyerMap.get(key).orderCount += 1;
      return { ...order, id: orderReference(dbOrderId), _id: orderReference(dbOrderId), amountRupees: Number(order.amountRupees), items: details.items.get(dbOrderId) || [], messages: details.messages.get(dbOrderId) || [] };
    });
    res.json({ success: true, products, sellers, orders: outputOrders, buyers: [...buyerMap.values()], stats: { productCount: products.length, sellerCount: sellers.length, buyerCount: buyerMap.size, orderCount: orders.length } });
  } catch (error) {
    console.error("Admin data error:", error.message);
    fail(res, 500, "Could not load admin data.");
  }
});

app.get("/api/admin/inbox", async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const [orders] = await pool.execute(
      "SELECT o.order_id AS dbOrderId, c.customer_name AS name, c.phone, o.address, o.pincode, o.status, o.delivery, o.order_date AS orderDate, o.created_at AS createdAt, (SELECT COALESCE(SUM(i.quantity * i.unit_price), 0) FROM order_items i WHERE i.order_id = o.order_id) AS amountRupees FROM orders o JOIN customer c ON c.customer_id = o.customer_id ORDER BY o.order_id DESC LIMIT 200",
    );
    const details = await orderDetails(orders.map((order) => Number(order.dbOrderId)));
    res.json({ success: true, orders: orders.map((order) => {
      const id = Number(order.dbOrderId);
      return { ...order, id: orderReference(id), amountRupees: Number(order.amountRupees), items: details.items.get(id) || [], messages: (details.messages.get(id) || []).slice(-100) };
    }) });
  } catch (error) {
    console.error("Admin inbox error:", error.message);
    fail(res, 500, "Unable to load the admin inbox.");
  }
});

app.post("/api/admin/update", async (req, res) => {
    if (!requireAdmin(req, res)) return;

    const id = orderNumber((req.body || {}).orderId);
    const delivery = String((req.body || {}).delivery || "");

    if (!id || !Object.prototype.hasOwnProperty.call(DELIVERY, delivery))
        return fail(res, 400, "Provide a valid order and delivery status.");

    try {
        const [result] = await pool.execute(
            `UPDATE orders
             SET delivery = ?,
                 status = CASE
                     WHEN ? = 'delivered'
                     AND status = 'awaiting-payment'
                     THEN 'paid'
                     ELSE status
                 END
             WHERE order_id = ?`,
            [delivery, delivery, id]
        );

        if (!result.affectedRows)
            return fail(res, 404, "Order not found.");

        res.json({
            success: true,
            message: "Delivery status saved.",
            orderId: orderReference(id),
            delivery
        });

    } catch (error) {
        console.error("Admin order update error:", error.message);
        fail(res, 500, "Unable to save the delivery status.");
    }
});

app.post("/api/admin/reply", async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const body = req.body || {};
  const id = orderNumber(body.orderId);
  const text = String(body.text || "").trim();
  if (!id || !text || text.length > 500) return fail(res, 400, "Provide an order reference and a message up to 500 characters.");
  try {
    const [orders] = await pool.execute("SELECT order_id FROM orders WHERE order_id = ?", [id]);
    if (!orders.length) return fail(res, 404, "Order not found.");
    await pool.execute("INSERT INTO messages (order_id, sender, message_text, created_at) VALUES (?, 'admin', ?, NOW())", [id, text]);
    res.json({ success: true, message: "Reply saved." });
  } catch (error) {
    console.error("Admin reply error:", error.message);
    fail(res, 500, "Could not save reply.");
  }
});

app.post("/api/admin/update-product", async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const body = req.body || {};
  const websiteId = String(body.id || "").trim();
  const name = String(body.name || "").trim();
  const description = String(body.description || "").trim();
  const condition = String(body.condition || "");
  const image = String(body.image || "").trim();
  const price = Number(body.price);
  const stock = Number(body.stock);
  if (!websiteId) return fail(res, 400, "Listing ID is required.");
  if (name.length < 3 || name.length > 100) return fail(res, 400, "Title must be 3–100 characters.");
  if (!Number.isInteger(price) || price < 1 || price > 1000000) return fail(res, 400, "Price must be ₹1–₹10,00,000.");
  if (!Number.isInteger(stock) || stock < 0 || stock > 999) return fail(res, 400, "Stock must be 0–999.");
  if (!CONDITIONS.includes(condition)) return fail(res, 400, "Invalid condition.");
  if (description.length > 1000) return fail(res, 400, "Description is too long.");
  const validImage = !image || (/^https:\/\//i.test(image) && image.length <= 2000) ||
    (image.length <= 600000 && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image));
  if (!validImage) return fail(res, 400, "Use a valid HTTPS image or supported image.");
  try {
    const [result] = await pool.execute(
     "UPDATE product SET product_name = ?, price = ?, stock = ?, product_condition = ?, description = ? WHERE website_id = ?",
      [name, price, stock, condition, description, websiteId],
    );
    if (!result.affectedRows) return fail(res, 404, "Listing not found.");
    res.json({ success: true, message: "Listing updated." });
  } catch (error) {
    console.error("Admin product update error:", error.message);
    fail(res, 500, "Could not update listing.");
  }
});

// Buyers and sellers can submit feedback without an admin token.
app.post("/api/feedback", async (req, res) => {
  const body = req.body || {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const role = body.role;
  const rating = body.rating;
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (name.length < 2 || name.length > 80)
    return fail(res, 400, "Enter a name between 2 and 80 characters.");
  if (!["buyer", "seller"].includes(role))
    return fail(res, 400, "Select Buyer or Seller.");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return fail(res, 400, "Select a rating from 1 to 5.");
  if (!message || message.length > 1000)
    return fail(res, 400, "Enter feedback between 1 and 1000 characters.");

  try {
    await pool.execute(
      "INSERT INTO feedback (name, `role`, rating, message) VALUES (?, ?, ?, ?)",
      [name, role, rating, message],
    );
    res.status(201).json({ success: true, message: "Thank you! Your feedback has been submitted." });
  } catch (error) {
    console.error("Feedback save error:", error.message);
    fail(res, 500, "Could not save feedback. Please try again.");
  }
});

// Feedback is private: only an authenticated administrator may read it.
app.get("/api/admin/feedback", async (req, res) => {
  if (!requireAdmin(req, res)) return;

  const role = req.query.role === undefined ? "all" : req.query.role;
  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  if (!["all", "buyer", "seller"].includes(role) ||
      !Number.isSafeInteger(page) || page < 1 || page > 1000000)
    return fail(res, 400, "Invalid feedback filter or page.");

  const pageSize = 50;
  const where = role === "all" ? "" : " WHERE `role` = ?";
  const params = role === "all" ? [] : [role];
  try {
    const [rows] = await pool.execute(
      "SELECT feedback_id, name, `role` AS `role`, rating, message, created_at FROM feedback" +
      where + " ORDER BY feedback_id DESC LIMIT ? OFFSET ?",
      [...params, pageSize + 1, (page - 1) * pageSize],
    );
    res.json({
      success: true,
      feedback: rows.slice(0, pageSize),
      page,
      hasMore: rows.length > pageSize,
    });
  } catch (error) {
    console.error("Admin feedback error:", error.message);
    fail(res, 500, "Could not load feedback. Check the feedback table.");
  }
});

app.use(express.static(FRONTEND_DIR));
app.use((error, req, res, next) => {
  console.error("Server error:", error.message);
  if (res.headersSent) return next(error);
  fail(res, 500, "The server could not complete that request.");
});
// Vercel imports this app; local development can still use npm start.
module.exports = app;
if (require.main === module && !process.env.VERCEL) {
  app.listen(PORT, () => console.log("INK Marketplace is ready at http://localhost:" + PORT));
}
