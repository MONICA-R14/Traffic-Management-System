const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const path = require('path');
require('dotenv').config();

const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const officerRoutes = require('./routes/officerRoutes');
const userRoutes = require('./routes/userRoutes');
const disputeRoutes = require('./routes/disputeRoutes');
const publicRoutes = require('./routes/publicRoutes');
const searchRoutes = require('./routes/searchRoutes');
const { sendDueDateReminders } = require('./jobs/reminderJob');

const app = express();
const port = process.env.PORT || 5000;

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Traffic Management System API is running',
    data: {},
  });
});

app.use('/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/officer', officerRoutes);
app.use('/api/user', userRoutes);
app.use('/api/dispute', disputeRoutes);
app.use('/api/public', publicRoutes);
app.use('/api', searchRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    data: {},
  });
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);

  const cronSchedule = process.env.CRON_SCHEDULE || '0 8 * * *';
  cron.schedule(cronSchedule, async () => {
    console.log('[CRON] Running daily due-date reminder job...');
    try {
      const summary = await sendDueDateReminders();
      console.log('[CRON] Reminder job complete:', summary);
    } catch (err) {
      console.error('[CRON] Reminder job failed:', err.message);
    }
  });
  console.log(`[CRON] Due-date reminder scheduled: ${cronSchedule}`);
});