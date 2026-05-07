require("dotenv").config();
const express = require("express");
const path = require("path");
const authRoutes = require("./routes/auth.routes");
const roleRoutes = require("./routes/roles.routes");
const userRoutes = require("./routes/users.routes");
const productRoutes = require("./routes/products.routes");
const storeRoutes = require("./routes/stores.routes");
const reportRoutes = require("./routes/reports.routes");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "techstore-inventory-security" });
});

app.use("/api/auth", authRoutes);
app.use("/api/roles", roleRoutes);
app.use("/api/users", userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/stores", storeRoutes);
app.use("/api/reports", reportRoutes);

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ message: "Error interno del servidor" });
});

module.exports = app;
