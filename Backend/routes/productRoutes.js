const express = require("express");
const router = express.Router();
const controller = require("../controllers/productController");

const auth = require("../middlewares/authMiddleware");
const role = require("../middlewares/roleMiddleware");

router.post("/", auth, role(["admin"]), controller.addProduct);
router.get("/", auth, controller.getProducts);
router.put("/:id", auth, role(["admin"]), controller.updateProduct);
router.delete("/:id", auth, role(["admin"]), controller.deleteProduct);

module.exports = router;