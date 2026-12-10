const crypto = require("crypto");

const ACQUISITION_URL = process.env.ACQUISITION_URL || "http://localhost:3001/samples";
const PREDICTION_URL = process.env.PREDICTION_URL || "http://localhost:3002/predictions";
const REQUEST_TIMEOUT_MS = Number(process.env.REQUEST_TIMEOUT_MS) || 10000;

class GatewayError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

async function postJson(url, payload, serviceName, correlationId) {
  let response;

  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-correlation-id": correlationId
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new GatewayError(504, `Timeout al comunicarse con ${serviceName}`);
    }
    throw new GatewayError(502, `No se pudo conectar con ${serviceName}`, error.message);
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new GatewayError(
      502,
      `${serviceName} respondió con error (${response.status})`,
      data
    );
  }

  return data;
}

async function runExecution() {
  const correlationId = crypto.randomUUID();
  console.log(`[${correlationId}] Iniciando flujo de ejecución`);

  // 1. Obtener muestras y vector de 7 features desde acquisition-service
  const sampleData = await postJson(
    ACQUISITION_URL,
    {},
    "acquisition-service",
    correlationId
  );

  const { dataId, features } = sampleData;
  if (!dataId || !Array.isArray(features)) {
    throw new GatewayError(
      502,
      "Respuesta inválida de acquisition-service: faltan dataId o features",
      sampleData
    );
  }

  console.log(`[${correlationId}] Muestra adquirida -> dataId=${dataId}`);

  // 2. Solicitar inferencia a prediction-service
  const predictionData = await postJson(
    PREDICTION_URL,
    {
      features,
      meta: {
        dataId,
        source: "orchestrator",
        correlationId
      }
    },
    "prediction-service",
    correlationId
  );

  const { predictionId, prediction, timestamp } = predictionData;
  if (!predictionId || prediction === undefined) {
    throw new GatewayError(
      502,
      "Respuesta inválida de prediction-service: faltan predictionId o prediction",
      predictionData
    );
  }

  console.log(`[${correlationId}] Predicción completada -> predictionId=${predictionId}`);

  // 3. Devolver respuesta compacta al cliente
  return {
    dataId,
    predictionId,
    prediction,
    timestamp: timestamp || new Date().toISOString()
  };
}

module.exports = {
  runExecution,
  GatewayError
};