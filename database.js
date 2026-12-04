require("dotenv").config();

const mysql = require("mysql2/promise");
const { createMySqlOptions } = require("./mysql-config");

const pool = mysql.createPool({
  ...createMySqlOptions(),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = pool;