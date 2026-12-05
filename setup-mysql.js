require("dotenv").config();

const fs = require("node:fs/promises");
const path = require("node:path");
const mysql = require("mysql2/promise");
const { createMySqlOptions } = require("./mysql-config");
let setupStage = "validating configuration";

async function main() {
  const schema = await fs.readFile(path.join(__dirname, "mysql-schema.sql"), "utf8");
  const options = createMySqlOptions();
  const databaseName = options.database;
  if (!/^[A-Za-z0-9_]{1,64}$/.test(databaseName)) {
    throw new Error("MYSQL_DATABASE deve conter apenas letras, números e sublinhados (até 64 caracteres).");
  }
  setupStage = "connecting to MySQL";
  let connection;
  try {
    connection = await mysql.createConnection({ ...options, multipleStatements: true });
  } catch (error) {
    if (error.code !== "ER_BAD_DB_ERROR") throw error;
    const optionsWithoutDatabase = { ...options };
    delete optionsWithoutDatabase.database;
    setupStage = "connecting to create missing database";
    connection = await mysql.createConnection({ ...optionsWithoutDatabase, multipleStatements: true });
  }

  try {
    if (!connection.config.database) {
      setupStage = "creating missing database";
      await connection.query(`CREATE DATABASE IF NOT EXISTS \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
      await connection.query(`USE \`${databaseName}\``);
    }
    setupStage = "checking existing service table";
    const [serviceTables] = await connection.query("SHOW TABLES LIKE 'SERVICE'");
    if (serviceTables.length > 0) {
      setupStage = "migrating service durations";
      const [durationColumns] = await connection.query("SHOW COLUMNS FROM SERVICE LIKE 'duration_min'");
      if (durationColumns.length === 0) {
        await connection.query("ALTER TABLE SERVICE ADD COLUMN duration_min SMALLINT UNSIGNED NULL");
      }
    }
    setupStage = "applying mysql-schema.sql";
    await connection.query(schema);
    console.log("Banco e schema MySQL aplicados com sucesso.");
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error(`Falha ao aplicar mysql-schema.sql durante ${setupStage}:`, error.code || error.message);
  process.exitCode = 1;
});
