process.env.JWT_SECRET = 'test_secret_key';
process.env.GEMINI_API_KEY = 'dummy_gemini_key';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/ai-civic-intelligence-test';
process.env.CLOUDINARY_CLOUD_NAME = 'dummy_cloud';
process.env.CLOUDINARY_API_KEY = 'dummy_key';
process.env.CLOUDINARY_API_SECRET = 'dummy_secret';

const http = require('http');
const mongoose = require('mongoose');
const { errorHandler } = require('./middleware/errorMiddleware');
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const { seedDepartments } = require('./services/seedService');

// Create test server
const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/departments', departmentRoutes);
app.use(errorHandler);

const PORT = 5555;
const MONGO_URI = 'mongodb://127.0.0.1:27017/ai-civic-intelligence-test';

let server;

async function runTests() {
  console.log('Connecting to database...');
  await mongoose.connect(MONGO_URI);
  await mongoose.connection.db.dropDatabase(); // Clean start
  await seedDepartments();

  server = app.listen(PORT, async () => {
    console.log(`Test server running on port ${PORT}`);
    try {
      await testHealthCheck();
      const token = await testRegister();
      await testLogin();
      await testGetMe(token);
      console.log('\n======================================');
      console.log('PHASE 1 CORE VERIFICATION SUCCESSFUL!');
      console.log('======================================');
      cleanup(0);
    } catch (err) {
      console.error('\n======================================');
      console.log('PHASE 1 VERIFICATION FAILED:', err.message);
      console.log('======================================');
      cleanup(1);
    }
  });
}

function cleanup(code) {
  if (server) server.close();
  mongoose.connection.close();
  process.exit(code);
}

async function testHealthCheck() {
  console.log('\nRunning health check test...');
  const res = await fetch(`http://localhost:${PORT}/health`);
  const data = await res.json();
  if (res.status !== 200 || data.status !== 'healthy' || data.mongodb !== 'connected') {
    throw new Error('Health check verification failed');
  }
  console.log('Health check pass:', data);
}

async function testRegister() {
  console.log('\nRunning user registration test...');
  const res = await fetch(`http://localhost:${PORT}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'John Citizen',
      email: 'john@example.com',
      password: 'password123',
      role: 'citizen'
    })
  });
  const data = await res.json();
  if (res.status !== 201 || !data.token || data.role !== 'citizen') {
    throw new Error(`Registration failed: ${JSON.stringify(data)}`);
  }
  console.log('User registration pass:', data);
  return data.token;
}

async function testLogin() {
  console.log('\nRunning user login test...');
  const res = await fetch(`http://localhost:${PORT}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'john@example.com',
      password: 'password123'
    })
  });
  const data = await res.json();
  if (res.status !== 200 || !data.token || data.name !== 'John Citizen') {
    throw new Error(`Login failed: ${JSON.stringify(data)}`);
  }
  console.log('User login pass:', data);
}

async function testGetMe(token) {
  console.log('\nRunning profile fetch (GET /me) test...');
  const res = await fetch(`http://localhost:${PORT}/api/auth/me`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });
  const data = await res.json();
  if (res.status !== 200 || data.email !== 'john@example.com') {
    throw new Error(`GET /me failed: ${JSON.stringify(data)}`);
  }
  console.log('Get profile pass:', data);
}

runTests();
