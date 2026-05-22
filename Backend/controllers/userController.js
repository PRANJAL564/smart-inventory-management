const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const userModel = require("../models/userModel");

exports.register = async (req, res) => {
    const { name, email, password, role } = req.body;

    const hashedPassword = await bcrypt.hash(password, 10);

    userModel.createUser(
        { name, email, password: hashedPassword, role },
        (err, result) => {
            if (err) return res.status(500).json(err);
            res.json({ message: "User Registered" });
        }
    );
};

exports.login = (req, res) => {
    const { email, password } = req.body;

    userModel.findUserByEmail(email, async (err, result) => {
        if (err) return res.status(500).json(err);
        if (result.length === 0) return res.status(404).json({ msg: "User not found" });

        const user = result[0];

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ msg: "Wrong password" });

        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        res.json({ token });
    });
};