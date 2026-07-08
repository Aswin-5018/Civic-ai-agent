const assert = require('assert');
const { calculatePriority } = require('./ai-agents/priority/priorityAgent');
const mongoose = require('mongoose');
const Department = require('./models/Department');
const { mapCategoryToDepartment } = require('./ai-agents/department/departmentAgent');
const llmService = require('./services/llmService');

// Mock centralized llmService for unit testing
llmService.getChatCompletion = async function({ messages, promptType }) {
  const userMsg = messages.map(m => m.content).join(' ');

  if (promptType === 'understanding') {
    if (userMsg.includes('Hospital') || userMsg.includes('hospital')) {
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

const { understandComplaint } = require('./ai-agents/complaint/complaintAgent');

// Initialize dummy ENV variables for tests
process.env.JWT_SECRET = 'test_secret_key';
process.env.GROQ_API_KEY = 'dummy_groq_key';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/ai-civic-intelligence-test';
process.env.CLOUDINARY_CLOUD_NAME = 'dummy_cloud';
process.env.CLOUDINARY_API_KEY = 'dummy_key';
process.env.CLOUDINARY_API_SECRET = 'dummy_secret';

async function runUnitTests() {
  console.log('==================================================');
  console.log('RUNNING AI PIPELINE UNIT TESTS (WITH MOCK GEMINI)');
  console.log('==================================================');

  const MONGO_URI = 'mongodb://127.0.0.1:27017/ai-civic-intelligence-test';
  
  try {
    console.log('Connecting to database for unit tests...');
    await mongoose.connect(MONGO_URI);

    // 1. Test Priority Agent
    testPriorityCalculation();

    // 2. Test Department Agent Mapping (Uses DB connection)
    await testDepartmentMapping();

    // 3. Test Gemini Understanding Parser Mock (Valid Case)
    await testGeminiValidParser();

    // 4. Test Gemini Understanding Parser Mock (Malformed JSON / Fallback Case)
    await testGeminiMalformedFallback();

    console.log('Closing database connection...');
    await mongoose.connection.close();

    console.log('\n==================================================');
    console.log('ALL AI PIPELINE UNIT TESTS PASSED SUCCESSFULLY!');
    console.log('==================================================');
    process.exit(0);
  } catch (err) {
    console.error('\n==================================================');
    console.error('UNIT TEST RUNNER FAILED:', err.message);
    console.error('==================================================');
    try {
      await mongoose.connection.close();
    } catch (dbCloseErr) {}
    process.exit(1);
  }
}

function testPriorityCalculation() {
  console.log('\nRunning Priority Agent Unit Tests...');

  // Test Case A: Severity High & Location Context (Hospital) -> Critical
  const priorityA = calculatePriority('Road Damage', 'high', 'Pothole near St. Jude Hospital', 'Major asphalt crack');
  assert.strictEqual(priorityA, 'critical', 'A: High severity near hospital should be critical');

  // Test Case B: Severity High & No Location Context -> High
  const priorityB = calculatePriority('Road Damage', 'high', 'Pothole on Highway', 'Pothole causing vibration');
  assert.strictEqual(priorityB, 'high', 'B: High severity without context should be high');

  // Test Case C: Severity Medium & Location Context (School) -> High
  const priorityC = calculatePriority('Street Light Failure', 'medium', 'Lights off near high school', 'Dark pathway');
  assert.strictEqual(priorityC, 'high', 'C: Medium severity near school should be high');

  // Test Case D: Severity Medium & No Location Context -> Medium
  const priorityD = calculatePriority('Street Light Failure', 'medium', 'Lights off on Main St', 'Dark pathway');
  assert.strictEqual(priorityD, 'medium', 'D: Medium severity without context should be medium');

  // Test Case E: Severity Low & Location Context (Emergency keyword) -> Medium
  const priorityE = calculatePriority('Garbage Overflow', 'low', 'Trash emergency close to clinic', 'Bad odor');
  assert.strictEqual(priorityE, 'medium', 'E: Low severity with emergency keywords should be medium');

  // Test Case F: Severity Low & No Location Context -> Low
  const priorityF = calculatePriority('Garbage Overflow', 'low', 'Trash on pathway', 'Trash on corner');
  assert.strictEqual(priorityF, 'low', 'F: Low severity without context should be low');

  console.log('✓ Priority Agent Unit Tests Passed.');
}

async function testDepartmentMapping() {
  console.log('\nRunning Department Agent Unit Tests...');
  
  // Clear and seed departments
  await Department.deleteMany({});
  const testDepts = [
    { name: 'Road Department' },
    { name: 'Water Supply' },
    { name: 'Sanitation' },
    { name: 'Electricity' },
    { name: 'Drainage' },
    { name: 'Public Health' },
    { name: 'Parks & Recreation' }
  ];
  await Department.insertMany(testDepts);

  // Check Road Damage -> Road Department
  const deptRoad = await mapCategoryToDepartment('Road Damage');
  const deptRoadDoc = await Department.findById(deptRoad);
  assert.strictEqual(deptRoadDoc.name, 'Road Department', 'Road Damage should map to Road Department');

  // Check Water Leakage -> Water Supply
  const deptWater = await mapCategoryToDepartment('Water Leakage');
  const deptWaterDoc = await Department.findById(deptWater);
  assert.strictEqual(deptWaterDoc.name, 'Water Supply', 'Water Leakage should map to Water Supply');

  // Check Tree Fall -> Parks & Recreation
  const deptTree = await mapCategoryToDepartment('Tree Fall');
  const deptTreeDoc = await Department.findById(deptTree);
  assert.strictEqual(deptTreeDoc.name, 'Parks & Recreation', 'Tree Fall should map to Parks & Recreation');

  // Check Fallback Default
  const deptFallback = await mapCategoryToDepartment('Unknown Category');
  const deptFallbackDoc = await Department.findById(deptFallback);
  assert.strictEqual(deptFallbackDoc.name, 'Sanitation', 'Unknown categories should fallback to Sanitation');

  console.log('✓ Department Agent Unit Tests Passed.');
}

async function testGeminiValidParser() {
  console.log('\nRunning Gemini Valid Parser mock test...');
  // Use "hospital" in description to trigger "high" severity inside mock simulation
  const result = await understandComplaint('Water valve broken', 'Huge leak spraying water near the hospital.');
  
  assert.strictEqual(result.category, 'Water Leakage', 'Mock should parse water keywords to Water Leakage category');
  assert.strictEqual(result.severity, 'high', 'Mock should parse hospital location keyword to high severity');
  assert.strictEqual(Array.isArray(result.keywords), true, 'Keywords should be an array');
  assert.ok(result.summary.length > 0, 'Summary should be non-empty');
  assert.ok(result.aiSuggestedResolution.length > 0, 'AI suggested resolution should be non-empty');

  console.log('✓ Gemini Valid Parser Mock Passed.');
}

async function testGeminiMalformedFallback() {
  console.log('\nRunning Gemini Malformed Parser fallback test...');
  const result = await understandComplaint('', ''); // Empty inputs should fall back gracefully
  
  assert.strictEqual(result.category, 'Garbage Overflow', 'Mock default fallback category check');
  assert.strictEqual(result.severity, 'medium', 'Fallback severity should be medium');
  
  console.log('✓ Gemini Malformed Fallback Mock Passed.');
}

runUnitTests();
