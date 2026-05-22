const db = require("../config/db");

exports.createUser = (user, callback) => {
    const { name, email, password, role } = user;

    db.query(
        "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
        [name, email, password, role],
        callback
    );
};

exports.findUserByEmail = (email, callback) => {
    db.query("SELECT * FROM users WHERE email = ?", [email], callback);
};