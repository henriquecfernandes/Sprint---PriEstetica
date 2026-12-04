require("dotenv").config();

const fs = require("node:fs/promises");
const path = require("node:path");
const mysql = require("mysql2/promise");
const { createMySqlOptions } = require("./mysql-config");

async function main() {
  const schema = await fs.readFile(path.join(__dirname, "mysql-schema.sql"), "utf8");
  const options = createMySqlOptions();
  const databaseName = options.database;
  if (!/^[A-Za-z0-9_]{1,64}$/.test(databaseName)) {
    throw new Error("MYSQL_DATABASE deve conter apenas letras, números e sublinhados (até 64 caracteres).");
  }
  delete options.database;
  const connection = await mysql.createConnection({
    ...options,
    multipleStatements: true
  });

  try {
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await connection.query(`USE \`${databaseName}\``);
    await connection.query(schema);
    console.log("Banco e schema MySQL aplicados com sucesso.");
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("Falha ao aplicar mysql-schema.sql:", error.code || error.message);
  process.exitCode = 1;
});
