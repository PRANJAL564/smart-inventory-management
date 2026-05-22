const db = require("../config/db");

exports.createProduct = (data, callback) => {
    const { name, category, price, quantity, reorder_level } = data;

    db.query(
        "INSERT INTO products (name, category, price, quantity, reorder_level) VALUES (?, ?, ?, ?, ?)",
        [name, category, price, quantity, reorder_level],
        callback
    );
};

exports.getAllProducts = (callback) => {
    db.query("SELECT * FROM products", callback);
};

exports.updateProduct = (id, data, callback) => {
    const { name, category, price, quantity, reorder_level } = data;

    db.query(
        "UPDATE products SET name=?, category=?, price=?, quantity=?, reorder_level=? WHERE id=?",
        [name, category, price, quantity, reorder_level, id],
        callback
    );
};

exports.deleteProduct = (id, callback) => {
    db.query("DELETE FROM products WHERE id=?", [id], callback);
};