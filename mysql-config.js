const fs = require("node:fs");
const path = require("node:path");

function createMySqlOptions() {
  const requiredVariables = ["MYSQL_HOST", "MYSQL_USER", "MYSQL_DATABASE"];
  const missingVariables = requiredVariables.filter((name) => !process.env[name]);
  if (missingVariables.length > 0) {
    throw new Error(`Configure no .env: ${missingVariables.join(", ")}`);
  }

  const port = Number(process.env.MYSQL_PORT || 3306);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("MYSQL_PORT precisa ser uma porta válida.");
  }

  const host = process.env.MYSQL_HOST.toLowerCase();
  const isLoopback = ["localhost", "127.0.0.1", "::1"].includes(host);
  const sslSetting = (process.env.MYSQL_SSL || "").toLowerCase();
  const sslCaPath = process.env.MYSQL_SSL_CA;
  if (sslSetting && !["true", "false"].includes(sslSetting)) {
    throw new Error("MYSQL_SSL deve ser true ou false.");
  }
  if (!isLoopback && sslSetting === "false" && !sslCaPath) {
    throw new Error("Conexões MySQL remotas exigem TLS; configure MYSQL_SSL=true e, se necessário, MYSQL_SSL_CA.");
  }

  const useTls = Boolean(sslCaPath) || sslSetting === "true" || !isLoopback;
  const options = {
    host: process.env.MYSQL_HOST,
    port,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD || "",
    database: process.env.MYSQL_DATABASE
  };

  if (useTls) {
    options.ssl = sslCaPath ? { ca: fs.readFileSync(path.resolve(__dirname, sslCaPath)) } : {};
  } else {
    options.allowPublicKeyRetrieval = true;
  }

  return options;
}

module.exports = { createMySqlOptions };
