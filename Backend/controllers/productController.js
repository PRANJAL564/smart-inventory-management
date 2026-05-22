const productModel = require("../models/productModel");

exports.addProduct = (req, res) => {
    productModel.createProduct(req.body, (err, result) => {
        if (err) return res.status(500).json(err);
        res.json({ message: "Product added" });
    });
};

exports.getProducts = (req, res) => {
    productModel.getAllProducts((err, result) => {
        if (err) return res.status(500).json(err);
        res.json(result);
    });
};

exports.updateProduct = (req, res) => {
    productModel.updateProduct(req.params.id, req.body, (err) => {
        if (err) return res.status(500).json(err);
        res.json({ message: "Updated" });
    });
};

exports.deleteProduct = (req, res) => {
    productModel.deleteProduct(req.params.id, (err) => {
        if (err) return res.status(500).json(err);
        res.json({ message: "Deleted" });
    });
};