require("dotenv").config();

const bcrypt = require("bcryptjs");
const crypto = require("node:crypto");
const express = require("express");
const path = require("node:path");
const database = require("./database");

const app = express();
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";
const sessionCookie = "pri_session";
const sessionMaxAge = 30 * 24 * 60 * 60;
const publicFiles = new Set([
  "agendamento.html", "duvidas-frequentes.html", "index.html", "login.html",
  "quem-sou-eu.html", "script.js", "servico-inducao.html",
  "servico-intradermoterapia.html", "servico-peeling.html",
  "servico-terapia-capilar.html", "servico-terapia-combinada.html",
  "servico-toxina.html", "servicos.html", "style.css", "logo.png", "imagem.png"
]);

app.use(express.json({ limit: "16kb" }));
app.use("/assets", express.static(path.join(__dirname, "assets"), { dotfiles: "deny", index: false }));

function asyncRoute(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

function readSessionToken(request) {
  const cookie = request.headers.cookie
    ?.split(";")
    .map((value) => value.trim())
    .find((value) => value.startsWith(`${sessionCookie}=`));
  return cookie ? cookie.slice(sessionCookie.length + 1) : "";
}

function sessionCookieHeader(value, maxAge) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${sessionCookie}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

async function createSession(accountId, response) {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  await database.execute("DELETE FROM USER_SESSION WHERE expires_at <= CURRENT_TIMESTAMP");
  await database.execute(
    "INSERT INTO USER_SESSION (session_id, account_id, expires_at) VALUES (?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 30 DAY))",
    [tokenHash, accountId]
  );
  response.setHeader("Set-Cookie", sessionCookieHeader(token, sessionMaxAge));
}

function validCredentials(email, password) {
  const passwordBytes = typeof password === "string" ? Buffer.byteLength(password, "utf8") : 0;
  return typeof email === "string" && email.length <= 254 && passwordBytes >= 8 && passwordBytes <= 72;
}

async function getPatientFromSession(connection, request) {
  const token = readSessionToken(request);
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const [accounts] = await connection.execute(
    "SELECT ua.patient_id FROM USER_SESSION s JOIN USER_ACCOUNT ua ON ua.account_id = s.account_id WHERE s.session_id = ? AND s.expires_at > CURRENT_TIMESTAMP AND ua.account_status = 'ativo' LIMIT 1",
    [tokenHash]
  );
  return accounts[0]?.patient_id || null;
}

app.get("/", (_request, response) => {
  response.sendFile(path.join(__dirname, "index.html"));
});

app.get("/:file", (request, response, next) => {
  if (!publicFiles.has(request.params.file)) return next();
  response.sendFile(path.join(__dirname, request.params.file));
});

app.get("/api/health", asyncRoute(async (_request, response) => {
  try {
    await database.query("SELECT 1");
    response.json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Falha ao conectar ao MySQL:", error.message);
    response.status(503).json({ status: "error", database: "unavailable" });
  }
}));

app.get("/api/availability", asyncRoute(async (request, response) => {
  const { date } = request.query;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return response.status(400).json({ error: "Informe uma data válida." });
  }

  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    return response.status(400).json({ error: "Informe uma data válida." });
  }
  const weekday = parsedDate.getUTCDay();
  if (weekday === 0) return response.json({ slots: [] });

  const [rules] = await database.execute(
    "SELECT TIME_FORMAT(slot_time, '%H:%i') AS time FROM SCHEDULE_RULE WHERE weekday = ? AND is_active = 1 AND TIMESTAMP(CONCAT(?, ' ', slot_time)) > CURRENT_TIMESTAMP ORDER BY slot_time",
    [weekday, date]
  );
  const [booked] = await database.execute(
    "SELECT TIME_FORMAT(starts_at, '%H:%i') AS time FROM BOOKING_REQUEST WHERE starts_at >= CONCAT(?, ' 00:00:00') AND starts_at < DATE_ADD(CONCAT(?, ' 00:00:00'), INTERVAL 1 DAY) AND status IN ('solicitado', 'confirmado')",
    [date, date]
  );
  const bookedTimes = new Set(booked.map((slot) => slot.time));
  response.json({ slots: rules.map((slot) => ({ time: slot.time, booked: bookedTimes.has(slot.time) })) });
}));

app.post("/api/auth/register", asyncRoute(async (request, response) => {
  const name = typeof request.body.name === "string" ? request.body.name.trim() : "";
  const phone = typeof request.body.phone === "string" ? request.body.phone.replace(/\D/g, "") : "";
  const email = typeof request.body.email === "string" ? request.body.email.trim().toLowerCase() : "";
  const { password } = request.body;
  if (!name || name.length > 120 || phone.length < 8 || phone.length > 20 ||
      !validCredentials(email, password) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return response.status(400).json({ error: "Confira nome, telefone, e-mail e senha (mínimo 8 caracteres)." });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const connection = await database.getConnection();
  try {
    await connection.beginTransaction();
    const [patientResult] = await connection.execute(
      "INSERT INTO PATIENT (full_name, phone, email) VALUES (?, ?, ?)", [name, phone, email]
    );
    const [accountResult] = await connection.execute(
      "INSERT INTO USER_ACCOUNT (patient_id, login_email, password_hash) VALUES (?, ?, ?)",
      [patientResult.insertId, email, passwordHash]
    );
    await connection.commit();
    await createSession(accountResult.insertId, response);
    response.status(201).json({ user: { name, email } });
  } catch (error) {
    await connection.rollback();
    if (error.code === "ER_DUP_ENTRY") {
      return response.status(409).json({ error: "Já existe uma conta com este e-mail." });
    }
    throw error;
  } finally {
    connection.release();
  }
}));

app.post("/api/auth/login", asyncRoute(async (request, response) => {
  const email = typeof request.body.email === "string" ? request.body.email.trim().toLowerCase() : "";
  const { password } = request.body;
  if (!validCredentials(email, password)) {
    return response.status(400).json({ error: "Informe e-mail e senha válidos." });
  }

  const [accounts] = await database.execute(
    "SELECT ua.account_id, ua.password_hash, p.full_name FROM USER_ACCOUNT ua JOIN PATIENT p ON p.patient_id = ua.patient_id WHERE ua.login_email = ? AND ua.account_status = 'ativo' AND p.is_active = 1 LIMIT 1",
    [email]
  );
  const account = accounts[0];
  if (!account || !(await bcrypt.compare(password, account.password_hash))) {
    return response.status(401).json({ error: "E-mail ou senha incorretos." });
  }
  await createSession(account.account_id, response);
  response.json({ user: { name: account.full_name, email } });
}));

app.get("/api/auth/me", asyncRoute(async (request, response) => {
  const token = readSessionToken(request);
  if (!/^[a-f0-9]{64}$/.test(token)) return response.status(401).json({ error: "Sessão não encontrada." });

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const [accounts] = await database.execute(
    "SELECT p.full_name AS name, ua.login_email AS email FROM USER_SESSION s JOIN USER_ACCOUNT ua ON ua.account_id = s.account_id JOIN PATIENT p ON p.patient_id = ua.patient_id WHERE s.session_id = ? AND s.expires_at > CURRENT_TIMESTAMP AND ua.account_status = 'ativo' AND p.is_active = 1 LIMIT 1",
    [tokenHash]
  );
  if (!accounts[0]) return response.status(401).json({ error: "Sessão expirada." });
  response.json({ user: accounts[0] });
}));

app.get("/api/bookings/mine", asyncRoute(async (request, response) => {
  const patientId = await getPatientFromSession(database, request);
  if (!patientId) return response.status(401).json({ error: "Entre na sua conta para consultar os agendamentos." });
  const [bookings] = await database.execute(
    "SELECT br.request_id AS requestId, s.name AS service, DATE_FORMAT(br.starts_at, '%d/%m/%Y às %H:%i') AS dateTime, br.status FROM BOOKING_REQUEST br JOIN SERVICE s ON s.service_id = br.service_id WHERE br.patient_id = ? ORDER BY br.starts_at DESC LIMIT 50",
    [patientId]
  );
  response.json({ bookings });
}));

app.post("/api/auth/logout", asyncRoute(async (request, response) => {
  const token = readSessionToken(request);
  if (/^[a-f0-9]{64}$/.test(token)) {
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    await database.execute("DELETE FROM USER_SESSION WHERE session_id = ?", [tokenHash]);
  }
  response.setHeader("Set-Cookie", sessionCookieHeader("", 0));
  response.status(204).end();
}));

app.post("/api/bookings", asyncRoute(async (request, response) => {
  const name = typeof request.body.name === "string" ? request.body.name.trim() : "";
  const phone = typeof request.body.phone === "string" ? request.body.phone.replace(/\D/g, "") : "";
  const { service, date, time } = request.body;
  if (!name || name.length > 120 || phone.length < 8 || phone.length > 20 ||
      typeof service !== "string" || service.length > 200 ||
      typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      typeof time !== "string" || !/^\d{2}:\d{2}$/.test(time)) {
    return response.status(400).json({ error: "Confira seus dados, serviço, data e horário." });
  }

  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    return response.status(400).json({ error: "Data inválida." });
  }

  const connection = await database.getConnection();
  try {
    await connection.beginTransaction();
    const [services] = await connection.execute(
      "SELECT service_id FROM SERVICE WHERE name = ? AND is_active = 1 AND is_bookable = 1 LIMIT 1", [service]
    );
    if (!services[0]) {
      await connection.rollback();
      return response.status(400).json({ error: "O serviço selecionado não está disponível." });
    }

    const weekday = parsedDate.getUTCDay();
    const [slots] = await connection.execute(
      "SELECT 1 FROM SCHEDULE_RULE WHERE weekday = ? AND slot_time = ? AND is_active = 1 AND TIMESTAMP(CONCAT(?, ' ', slot_time)) > CURRENT_TIMESTAMP LIMIT 1",
      [weekday, time, date]
    );
    if (!slots[0]) {
      await connection.rollback();
      return response.status(400).json({ error: "Esse horário não está disponível na agenda." });
    }

    let patientId = await getPatientFromSession(connection, request);
    if (!patientId) {
      const [patientResult] = await connection.execute(
        "INSERT INTO PATIENT (full_name, phone) VALUES (?, ?)", [name, phone]
      );
      patientId = patientResult.insertId;
    }
    const [bookingResult] = await connection.execute(
      "INSERT INTO BOOKING_REQUEST (patient_id, service_id, starts_at) VALUES (?, ?, ?)",
      [patientId, services[0].service_id, `${date} ${time}:00`]
    );
    await connection.commit();
    response.status(201).json({ requestId: bookingResult.insertId, status: "solicitado" });
  } catch (error) {
    await connection.rollback();
    if (error.code === "ER_DUP_ENTRY") {
      return response.status(409).json({ error: "Esse horário acabou de ser solicitado. Escolha outro." });
    }
    throw error;
  } finally {
    connection.release();
  }
}));

app.use("/api", (_request, response) => {
  response.status(404).json({ error: "Rota da API não encontrada." });
});

app.use((error, _request, response, _next) => {
  console.error("Erro na API:", error.message);
  if (response.headersSent) return;
  response.status(500).json({ error: "Não foi possível concluir a solicitação." });
});

app.listen(port, host, () => {
  console.log(`Site e API disponíveis em http://${host}:${port}`);
});