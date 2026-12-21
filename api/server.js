const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const client = require("prom-client");

const PORT = Number(process.env.PORT || 5000);
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27018/campushub";
const JWT_SECRET = process.env.JWT_SECRET || "dev-campushub-secret";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@campushub.local";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Admin@123";

const register = new client.Registry();
client.collectDefaultMetrics({ register });

const requestsTotal = new client.Counter({
  name: "campushub_requests_total",
  help: "Total HTTP requests",
  labelNames: ["method", "route", "status"],
  registers: [register],
});
const errorsTotal = new client.Counter({
  name: "campushub_errors_total",
  help: "Total HTTP 4xx/5xx responses",
  labelNames: ["method", "route", "status"],
  registers: [register],
});
const registrationsTotal = new client.Counter({
  name: "campushub_registrations_total",
  help: "Total event registrations created",
  registers: [register],
});

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["student", "admin"], default: "student" },
}, { timestamps: true });

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true },
  venue: { type: String, required: true },
  date: { type: String, required: true },
  capacity: { type: Number, default: 50 },
}, { timestamps: true });

const registrationSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  studentName: { type: String, required: true },
  attendance: { type: String, enum: ["Absent", "Present"], default: "Absent" },
}, { timestamps: true });

const User = mongoose.model("User", userSchema);
const Event = mongoose.model("Event", eventSchema);
const Registration = mongoose.model("Registration", registrationSchema);

const app = express();
app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  res.on("finish", () => {
    const route = req.route ? req.route.path : req.path;
    const status = String(res.statusCode);
    requestsTotal.inc({ method: req.method, route, status });
    if (res.statusCode >= 400) errorsTotal.inc({ method: req.method, route, status });
  });
  next();
});

function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Missing token" });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

function adminOnly(req, res, next) {
  if (req.user?.role !== "admin") return res.status(403).json({ error: "Admin only" });
  next();
}

app.get("/health", (_req, res) => res.json({ status: "ok", service: "campushub-api" }));
app.get("/metrics", async (_req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
});

app.post("/api/auth/register", async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password || password.length < 6) {
    return res.status(400).json({ error: "Name, email, and password (min 6 chars) required" });
  }
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash, role: "student" });
    const token = jwt.sign({ id: user._id, name: user.name, role: user.role }, JWT_SECRET, { expiresIn: "12h" });
    res.status(201).json({ token, user: { id: user._id, name: user.name, role: user.role } });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "Email already exists" });
    res.status(500).json({ error: "Registration failed" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body || {};
  const user = await User.findOne({ email: String(email || "").toLowerCase() });
  if (!user || !(await bcrypt.compare(password || "", user.passwordHash))) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  const token = jwt.sign({ id: user._id, name: user.name, role: user.role }, JWT_SECRET, { expiresIn: "12h" });
  res.json({ token, user: { id: user._id, name: user.name, role: user.role } });
});

app.get("/api/events", auth, async (_req, res) => {
  res.json(await Event.find().sort({ createdAt: -1 }));
});

app.post("/api/events", auth, adminOnly, async (req, res) => {
  const { title, venue, date, capacity } = req.body || {};
  if (!title || !venue || !date) return res.status(400).json({ error: "Title, venue, and date required" });
  const ev = await Event.create({ title, venue, date, capacity: Number(capacity) || 50 });
  res.status(201).json(ev);
});

app.post("/api/events/:id/register", auth, async (req, res) => {
  const ev = await Event.findById(req.params.id);
  if (!ev) return res.status(404).json({ error: "Event not found" });
  const existing = await Registration.findOne({ eventId: ev._id, userId: req.user.id });
  if (existing) return res.status(409).json({ error: "Already registered" });
  const count = await Registration.countDocuments({ eventId: ev._id });
  if (count >= ev.capacity) return res.status(400).json({ error: "Event full" });
  const reg = await Registration.create({ eventId: ev._id, userId: req.user.id, studentName: req.user.name });
  registrationsTotal.inc();
  res.status(201).json(reg);
});

app.get("/api/registrations", auth, async (req, res) => {
  const filter = req.user.role === "admin" ? {} : { userId: req.user.id };
  res.json(await Registration.find(filter).populate("eventId", "title date venue").sort({ createdAt: -1 }));
});

app.patch("/api/registrations/:id/attendance", auth, adminOnly, async (req, res) => {
  const { attendance } = req.body || {};
  if (!["Present", "Absent"].includes(attendance)) return res.status(400).json({ error: "Invalid attendance" });
  const updated = await Registration.findByIdAndUpdate(req.params.id, { attendance }, { new: true });
  if (!updated) return res.status(404).json({ error: "Registration not found" });
  res.json(updated);
});

async function seedAdmin() {
  const exists = await User.findOne({ email: ADMIN_EMAIL });
  if (!exists) {
    await User.create({
      name: "Event Admin",
      email: ADMIN_EMAIL,
      passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 10),
      role: "admin",
    });
  }
}

async function start() {
  await mongoose.connect(MONGO_URI);
  await seedAdmin();
  app.listen(PORT, "0.0.0.0", () => console.log(`campushub-api listening on ${PORT}`));
}

if (require.main === module) {
  start().catch((err) => { console.error(err); process.exit(1); });
}

module.exports = app;