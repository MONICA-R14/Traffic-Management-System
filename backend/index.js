const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const officerRoutes = require('./routes/officerRoutes');
const userRoutes = require('./routes/userRoutes');
const disputeRoutes = require('./routes/disputeRoutes');
const publicRoutes = require('./routes/publicRoutes');

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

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
app.use('/public', publicRoutes);


app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    data: {},
  });
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});