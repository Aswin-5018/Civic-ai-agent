process.env.JWT_SECRET = 'test_secret_key';
process.env.GROQ_API_KEY = 'dummy_groq_key';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/ai-civic-intelligence-test';
process.env.CLOUDINARY_CLOUD_NAME = 'dummy_cloud';
process.env.CLOUDINARY_API_KEY = 'dummy_key';
process.env.CLOUDINARY_API_SECRET = 'dummy_secret';

const mongoose = require('mongoose');
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const complaintRoutes = require('./routes/complaintRoutes');
const aiRoutes = require('./routes/aiRoutes');
const { errorHandler } = require('./middleware/errorMiddleware');
const { seedDepartments } = require('./services/seedService');
const llmService = require('./services/llmService');

// Mock centralized llmService for integration testing
llmService.getChatCompletion = async function({ messages, promptType }) {
  const userMsg = messages.map(m => m.content).join(' ');

  if (promptType === 'understanding') {
    if (userMsg.includes('Hospital') || userMsg.includes('hospital') || userMsg.includes('Water') || userMsg.includes('water')) {
      return JSON.stringify({
        category: 'Water Leakage',
        departmentSuggestion: 'Water Supply',
        summary: 'Huge water pipeline leak spraying water near St. Jude hospital gate.',
        prioritySuggestion: 'high',
        keywords: ['water', 'leak', 'hospital'],
        aiSuggestedResolution: 'Inspect pipeline valve controls.'
      });
    } else {
      return JSON.stringify({
        category: 'Garbage Overflow',
        departmentSuggestion: 'Sanitation',
        summary: 'General rubbish accumulation.',
        prioritySuggestion: 'medium',
        keywords: ['garbage', 'trash'],
        aiSuggestedResolution: 'Clear site.'
      });
    }
  } else if (promptType === 'summary') {
    return 'Huge water pipeline leak spraying water near St. Jude hospital gate.';
  } else if (promptType === 'chat') {
    return JSON.stringify({
      category: 'Water Leakage',
      department_hint: 'Water Supply',
      summary: 'Huge water pipeline leak spraying water near St. Jude hospital gate.',
      severity: 'high',
      keywords: ['water', 'leak', 'hospital'],
      aiSuggestedResolution: 'Inspect pipeline valve controls.'
    });
  }
  return 'Mock AI response';
};

// Create test server
const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/ai', aiRoutes);
app.use(errorHandler);

const PORT = 5556;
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
      // 1. Register & Login
      let token = await testRegisterAndLogin();
      
      // 2. Forgot Password Flow
      const resetToken = await testForgotPassword();

      // 3. Reset Password Flow
      await testResetPassword(resetToken);

      // 4. Verify login works with new password
      token = await testLoginWithNewPassword();

      // 5. Update and verify profile (name, phone, address)
      await testProfileManagement(token);

      // 6. Submit a Complaint (with wardNumber and gpsLocation)
      const complaintId = await testSubmitComplaint(token);

      // 7. Wait for async AI pipeline processing to complete
      console.log('Waiting 1.5 seconds for asynchronous AI Planner to execute...');
      await new Promise(resolve => setTimeout(resolve, 1500));

      // 8. Retrieve Complaints and verify AI pipeline results
      await testGetComplaintsAndVerifyAI(token, complaintId);

      // 9. Verify direct AI endpoints (chat & summary)
      await testAiEndpoints(token, complaintId);

      console.log('\n======================================');
      console.log('PHASE 2 WORKFLOW & AI PIPELINE PASS!');
      console.log('======================================');
      cleanup(0);
    } catch (err) {
      console.error('\n======================================');
      console.log('PHASE 2 WORKFLOW & AI PIPELINE FAILED:', err.message);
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

async function testRegisterAndLogin() {
  console.log('\nRegistering test citizen...');
  const res = await fetch(`http://localhost:${PORT}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Jane Citizen',
      email: 'jane@example.com',
      password: 'password123',
      role: 'citizen'
    })
  });
  const data = await res.json();
  if (res.status !== 201 || !data.token) {
    throw new Error(`Registration failed: ${JSON.stringify(data)}`);
  }
  console.log('Citizen registered successfully.');
  return data.token;
}

async function testForgotPassword() {
  console.log('\nTesting forgot password (POST /forgot-password)...');
  const res = await fetch(`http://localhost:${PORT}/api/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'jane@example.com'
    })
  });
  const data = await res.json();
  if (res.status !== 200 || !data.testToken) {
    throw new Error(`Forgot password failed: ${JSON.stringify(data)}`);
  }
  console.log('Forgot password successfully generated and logged reset link.');
  return data.testToken;
}

async function testResetPassword(token) {
  console.log('\nTesting reset password (POST /reset-password/:token)...');
  const res = await fetch(`http://localhost:${PORT}/api/auth/reset-password/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      password: 'newpassword123'
    })
  });
  const data = await res.json();
  if (res.status !== 200) {
    throw new Error(`Reset password failed: ${JSON.stringify(data)}`);
  }
  console.log('Password reset successfully.');
}

async function testLoginWithNewPassword() {
  console.log('\nTesting login with new password...');
  const res = await fetch(`http://localhost:${PORT}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'jane@example.com',
      password: 'newpassword123'
    })
  });
  const data = await res.json();
  if (res.status !== 200 || !data.token) {
    throw new Error(`Login with new password failed: ${JSON.stringify(data)}`);
  }
  console.log('Login with new password successful.');
  return data.token;
}

async function testProfileManagement(token) {
  console.log('\nTesting profile update (PUT /profile)...');
  const res = await fetch(`http://localhost:${PORT}/api/auth/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      name: 'Jane Q. Citizen',
      phone: '123-456-7890',
      address: '123 Civic Way, Ward 5'
    })
  });
  const data = await res.json();
  if (res.status !== 200 || data.name !== 'Jane Q. Citizen' || data.phone !== '123-456-7890') {
    throw new Error(`Profile update failed: ${JSON.stringify(data)}`);
  }
  console.log('Profile updated successfully.');
}

async function testSubmitComplaint(token) {
  console.log('\nSubmitting complaint with wardNumber and gpsLocation...');
  
  const res = await fetch(`http://localhost:${PORT}/api/complaints`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      title: 'Water valve broken near hospital',
      description: 'A major water pipeline is spraying water onto the road close to the St. Jude hospital gate.',
      latitude: '12.9716',
      longitude: '77.5946',
      address: 'Hospital Entrance Rd',
      wardNumber: '5',
      gpsLatitude: '12.9718',
      gpsLongitude: '77.5948'
    })
  });

  const data = await res.json();
  if (res.status !== 201 || data.title !== 'Water valve broken near hospital' || data.status !== 'submitted') {
    throw new Error(`Submit complaint failed: ${JSON.stringify(data)}`);
  }

  // Ensure fields are initially null on POST response
  if (data.category !== null || data.department !== null || data.priority !== null) {
    throw new Error(`AI fields were not initialized to null: ${JSON.stringify(data)}`);
  }

  console.log('Complaint submitted successfully. Response fields initialised to null.');
  return data._id;
}

async function testGetComplaintsAndVerifyAI(token, complaintId) {
  console.log('\nRetrieving citizen complaints list to verify AI processing...');
  const res = await fetch(`http://localhost:${PORT}/api/complaints`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await res.json();
  if (res.status !== 200 || !Array.isArray(data) || data.length === 0) {
    throw new Error(`Get complaints failed: ${JSON.stringify(data)}`);
  }

  const found = data.find(c => c._id === complaintId);
  if (!found) {
    throw new Error('Submitted complaint not found in retrieved history');
  }

  // Assert AI fields got populated asynchronously
  if (!found.category || !found.department || !found.priority || !found.summary || !found.expectedResolutionDate) {
    throw new Error(`AI processing failed: fields remain unpopulated. Complaint details: ${JSON.stringify(found)}`);
  }

  console.log('Asynchronous AI classification verified successfully:', {
    category: found.category,
    departmentName: found.department.name,
    priority: found.priority,
    severity: found.severity,
    expectedResolution: found.expectedResolutionDate,
    aiSuggestedResolution: found.aiSuggestedResolution
  });
}

async function testAiEndpoints(token, complaintId) {
  console.log('\nTesting direct AI endpoints...');

  // Test AI Chat route
  console.log('Testing AI Assistant Chat (POST /api/ai/chat)...');
  const resChat = await fetch(`http://localhost:${PORT}/api/ai/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      userMessage: 'How do I check my complaint status?',
      chatHistory: []
    })
  });
  const dataChat = await resChat.json();
  if (resChat.status !== 200 || !dataChat.response) {
    throw new Error(`AI chat failed: ${JSON.stringify(dataChat)}`);
  }
  console.log('AI Chat Response:', dataChat.response);

  // Test AI Summary route
  console.log('Testing AI Summary (POST /api/ai/summary)...');
  const resSum = await fetch(`http://localhost:${PORT}/api/ai/summary`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      complaintId
    })
  });
  const dataSum = await resSum.json();
  if (resSum.status !== 200 || !dataSum.summary) {
    throw new Error(`AI summary failed: ${JSON.stringify(dataSum)}`);
  }
  console.log('AI Summary Response:', dataSum.summary);
}

runTests();
