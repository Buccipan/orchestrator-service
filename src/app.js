const express = require("express");
const orchestratorRoutes = require("./routes/orchestrator.routes");

const app = express();

app.use(express.json());
app.use("/", orchestratorRoutes);

module.exports = app;