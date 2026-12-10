const orchestratorService = require("../services/orchestrator.service");

function health(req, res) {
  res.status(200).json({
    status: "ok",
    service: "orchestrator-service"
  });
}

async function createExecution(req, res) {
  try {
    const result = await orchestratorService.runExecution();
    return res.status(200).json(result);
  } catch (error) {
    if (error instanceof orchestratorService.GatewayError) {
      console.error(`Error de pasarela (${error.statusCode}):`, error.message);
      return res.status(error.statusCode).json({
        error: error.message,
        ...(error.details && { details: error.details })
      });
    }

    console.error("Error inesperado en orchestrator-service:", error);
    return res.status(500).json({
      error: "Error interno en orchestrator-service"
    });
  }
}

module.exports = {
  health,
  createExecution
};