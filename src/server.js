const app = require("./app");
const { connectMongo } = require("./models/mongo");

const PORT = Number(process.env.PORT || 3000);

connectMongo()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`TechStore API escuchando en puerto ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("No se pudo conectar a MongoDB:", error.message);
    process.exit(1);
  });
