const express = require("express");
const orchestratorController = require("../controllers/orchestrator.controller");

const router = express.Router();

router.get("/health", orchestratorController.health);
router.post("/executions", orchestratorController.createExecution);

module.exports = router;