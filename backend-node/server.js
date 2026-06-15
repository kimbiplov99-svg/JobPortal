const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config({ path: '../.env' });

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/job_board';
mongoose.connect(MONGODB_URI)
  .then(() => console.log('Node.js: Connected to MongoDB Atlas/Local'))
  .catch(err => console.error('Node.js: MongoDB Connection Error:', err));

// Log Schema & Model
const LogSchema = new mongoose.Schema({
  event_type: { type: String, required: true },
  job_id: { type: SchemaType = mongoose.Schema.Types.Mixed, default: null },
  applicant_id: { type: SchemaType = mongoose.Schema.Types.Mixed, default: null },
  timestamp: { type: Date, default: Date.now },
  details: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { collection: 'application_logs' });

const ApplicationLog = mongoose.model('ApplicationLog', LogSchema);

// Base route
app.get('/', (req, res) => {
  res.json({ message: "Audit Log Service is active!" });
});

// Create Log Entry
app.post('/api/node/logs', async (req, res) => {
  try {
    const { event_type, job_id, applicant_id, details } = req.body;
    if (!event_type) {
      return res.status(400).json({ error: "event_type is required" });
    }
    const newLog = new ApplicationLog({
      event_type,
      job_id,
      applicant_id,
      details: details || {}
    });
    const savedLog = await newLog.save();
    res.status(201).json(savedLog);
  } catch (error) {
    console.error("Error creating log:", error);
    res.status(500).json({ error: "Failed to create audit log" });
  }
});

// Fetch all logs
app.get('/api/node/logs', async (req, res) => {
  try {
    const logs = await ApplicationLog.find().sort({ timestamp: -1 }).limit(100);
    res.json(logs);
  } catch (error) {
    console.error("Error fetching logs:", error);
    res.status(500).json({ error: "Failed to fetch audit logs" });
  }
});

app.listen(PORT, () => {
  console.log(`Node.js service running on port ${PORT}`);
});
