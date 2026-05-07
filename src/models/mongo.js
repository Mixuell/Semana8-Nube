const mongoose = require("mongoose");

async function connectMongo() {
  await mongoose.connect(process.env.DATABASE_URL);
}

module.exports = { connectMongo };
