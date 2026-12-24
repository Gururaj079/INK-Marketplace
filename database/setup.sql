-- Fresh demo database. No personal customer or seller records.
CREATE DATABASE IF NOT EXISTS ink_market;
USE ink_market;

CREATE TABLE IF NOT EXISTS category (category_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, category_name VARCHAR(100) NOT NULL UNIQUE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS seller (seller_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, seller_name VARCHAR(80) NOT NULL, mobile VARCHAR(10) NOT NULL UNIQUE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS product (product_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, website_id VARCHAR(100) NOT NULL UNIQUE, product_name VARCHAR(100) NOT NULL, category_id INT NOT NULL, seller_id INT NULL, product_condition VARCHAR(20) NULL, price DECIMAL(10,2) NOT NULL, stock INT NOT NULL, description VARCHAR(1000) NULL, image MEDIUMTEXT NULL, FOREIGN KEY (category_id) REFERENCES category(category_id), FOREIGN KEY (seller_id) REFERENCES seller(seller_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS customer (customer_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, customer_name VARCHAR(80) NOT NULL, phone VARCHAR(10) NOT NULL UNIQUE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS orders (order_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, customer_id INT NOT NULL, address VARCHAR(250) NOT NULL, pincode VARCHAR(6) NOT NULL, order_date DATE NOT NULL, status VARCHAR(30) NOT NULL, delivery VARCHAR(30) NOT NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX idx_orders_customer (customer_id), CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customer(customer_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS order_items (order_id INT NOT NULL, product_id INT NOT NULL, quantity INT NOT NULL, unit_price DECIMAL(10,2) NOT NULL, PRIMARY KEY (order_id, product_id), CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE, CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES product(product_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS messages (message_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, order_id INT NOT NULL, sender VARCHAR(20) NOT NULL, message_text VARCHAR(500) NOT NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX idx_messages_order (order_id), CONSTRAINT fk_messages_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS feedback (
    feedback_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    `role` ENUM('buyer', 'seller') NOT NULL,
    rating TINYINT UNSIGNED NOT NULL,
    message VARCHAR(1000) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO category (category_id, category_name) VALUES
(1, 'Microcontrollers & Development Boards'),
(2, 'Sensors & Electronic Components'),
(3, 'Motors, Drivers & Robotics'),
(4, 'Batteries, Power & Project Kits'),
(5, 'Tools, Lab Equipment & Accessories');

INSERT IGNORE INTO product (product_id, website_id, product_name, category_id, price, stock, description) VALUES
(1, 'esp32-devkit', 'ESP32 Development Board', 1, 249, 10, 'Wi-Fi and Bluetooth for your next connected build.'),
(2, 'arduino-nano', 'Arduino Nano Compatible', 1, 180, 10, 'A small board for compact prototypes.'),
(3, 'jumper-wires', 'Jumper Wire Set', 2, 55, 10, 'A handy set for breadboard connections.'),
(4, 'ir-sensor', 'IR Obstacle Sensor', 2, 45, 10, 'Help a robot detect nearby objects.'),
(5, 'temperature-sensor', 'Temperature Sensor Module', 2, 65, 10, 'For simple temperature-monitoring experiments.'),
(6, 'breadboard', '830-Point Breadboard', 2, 90, 10, 'Prototype circuits without soldering.'),
(7, 'ic-741', 'IC 741 Op-Amp', 2, 18, 10, 'A classic IC for analogue electronics practice.'),
(8, 'dc-motor-30', 'DC Gear Motor · 30 RPM', 3, 110, 10, 'Low-speed geared movement for student robots.'),
(9, 'dc-motor-60', 'DC Gear Motor · 60 RPM', 3, 125, 10, 'A versatile geared motor for moving builds.'),
(10, 'servo-motor', 'SG90 Micro Servo', 3, 95, 10, 'Small-angle movement for arms, gates and models.'),
(11, 'stepper-driver', 'Stepper Motor Driver Board', 3, 120, 10, 'Pair with a stepper motor for controlled movement.'),
(12, 'l298n', 'L298N Motor Driver', 3, 135, 10, 'Drive DC motors in your next moving project.'),
(13, 'battery-9v', '9V Battery + Clip', 4, 40, 10, 'A simple power source for small experiments.'),
(14, 'relay-module', '5V Relay Module', 4, 75, 10, 'Control a separate circuit from your board.'),
(15, 'led-pack', 'Assorted LED Pack', 4, 35, 10, 'Bright indicators for prototypes and demos.'),
(16, 'wire-cutter', 'Precision Wire Cutter', 5, 160, 10, 'A useful bench tool for neat wire work.'),
(17, 'water-pump', '9V Mini Water Pump', 4, 150, 10, 'A compact pump for small water-project prototypes.'),
(18, 'stepper-motor', 'Stepper Motor', 3, 175, 10, 'Repeatable rotation for precise project movement.');
