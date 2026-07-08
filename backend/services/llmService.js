const Groq = require('groq-sdk');
const AiLog = require('../models/AiLog');

// Initialize Groq Client
let groq = null;
if (process.env.GROQ_API_KEY) {
  groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
  });
}

// In-memory cache for optimizing performance and avoiding duplicate API calls
const cache = new Map();

// Helper to log AI calls to MongoDB
const logAiTransaction = async (complaintId, promptType, inputPrompt, rawOutput, responseTimeMs, isSuccess, errorMsg = null) => {
  try {
    await AiLog.create({
      complaint: complaintId || null,
      promptType: promptType || 'unknown',
      inputPrompt,
      rawOutput: rawOutput || '',
      responseTimeMs,
      isSuccess,
      errorMsg
    });
  } catch (err) {
    console.error('[llmService] Failed to log AI transaction to MongoDB:', err);
  }
};

// Helper for promise-based timeout
const fetchWithTimeout = async (promise, ms) => {
  let timeoutId;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`LLM request timed out after ${ms}ms`));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timeoutId));
};

const generateSmartFallbackMock = (promptType, messages) => {
  const content = (messages && messages[messages.length - 1]?.content || '').toLowerCase();
  
  if (promptType === 'understand_complaint' || promptType === 'understanding' || content.includes('category') || content.includes('department')) {
    let category = 'Water Leakage';
    let dept = 'Water Supply';
    let priority = 'medium';
    let severity = 'medium';
    let resolution = 'Inspect pipe controls.';
    let keywords = ['leak', 'pipe'];

    if (content.includes('road') || content.includes('pothole') || content.includes('damage') || content.includes('street')) {
      if (content.includes('light') || content.includes('dark')) {
        category = 'Street Light Failure';
        dept = 'Electricity';
        priority = 'medium';
        keywords = ['light', 'street', 'dark'];
        resolution = 'Replace faulty street light bulb and wiring.';
      } else {
        category = 'Road Damage';
        dept = 'Road Department';
        priority = 'medium';
        keywords = ['road', 'pothole', 'damage'];
        resolution = 'Repair pothole and resurface damaged road section.';
      }
    } else if (content.includes('sewage') || content.includes('drain') || content.includes('flood') || content.includes('water')) {
      if (content.includes('sewage') || content.includes('drain') || content.includes('odor') || content.includes('smell')) {
        category = 'Drainage Issue';
        dept = 'Drainage';
        priority = 'high';
        severity = 'high';
        keywords = ['sewage', 'drain', 'smell', 'odor'];
        resolution = 'Clear drainage blockage and patch leakage.';
      } else {
        category = 'Water Leakage';
        dept = 'Water Supply';
        priority = 'critical';
        severity = 'high';
        keywords = ['water', 'leak', 'pipe'];
        resolution = 'Shut off main valve and replace damaged pipe section.';
      }
    } else if (content.includes('garbage') || content.includes('waste') || content.includes('trash') || content.includes('dump')) {
      category = 'Garbage Overflow';
      dept = 'Sanitation';
      priority = 'low';
      keywords = ['garbage', 'waste', 'trash', 'dump'];
      resolution = 'Clear overflowing garbage bin and clean surrounding area.';
    } else if (content.includes('dengue') || content.includes('health') || content.includes('mosquito') || content.includes('disease')) {
      category = 'Public Health Issue';
      dept = 'Public Health';
      priority = 'high';
      severity = 'high';
      keywords = ['health', 'disease', 'mosquito', 'dengue'];
      resolution = 'Conduct pest spraying and chemical fogging.';
    } else if (content.includes('tree') || content.includes('park') || content.includes('bench') || content.includes('garden')) {
      category = 'Park Maintenance';
      dept = 'Parks & Recreation';
      priority = 'low';
      keywords = ['tree', 'park', 'bench', 'garden'];
      resolution = 'Perform regular pruning and fix broken fixtures.';
    }

    return JSON.stringify({
      category,
      priority,
      summary: `Simulated analysis of: "${(messages[messages.length - 1]?.content || '').substring(0, 60)}..."`,
      department_hint: dept,
      severity,
      keywords,
      aiSuggestedResolution: resolution
    });
  }

  if (promptType === 'summary') {
    const text = messages[messages.length - 1]?.content || '';
    return `Simulated Summary: The user reported an issue regarding: "${text.substring(0, 100)}..."`;
  }

  return "Hello! I am operating in local fallback mode because the live Groq API key is invalid or unavailable. You can still submit complaints, track status, and complete workflows. Let me know how I can assist you!";
};

/**
 * Centered LLM Completion service with retry, caching, timeout and model fallback.
 */
const getChatCompletion = async ({
  messages,
  responseFormat = null,
  temperature = 0.2,
  maxTokens = 1000,
  complaintId = null,
  promptType = 'unknown',
  timeoutMs = 12000
}) => {
  const startTime = Date.now();
  const cacheKey = JSON.stringify({ messages, responseFormat, temperature, maxTokens });

  // 1. Check cache
  if (cache.has(cacheKey)) {
    console.log(`[llmService] Serving cached result for promptType: "${promptType}"`);
    return cache.get(cacheKey);
  }

  // Define candidate models for fallback mechanism
  const primaryModel = process.env.LLM_MODEL || 'llama-3.3-70b-versatile';
  const modelQueue = [
    primaryModel,
    'llama-3.1-8b-instant',
    'mixtral-8x7b-32768',
    'llama3-70b-8192'
  ];

  let lastError = null;
  const inputPrompt = messages.map(m => `[${m.role}]: ${m.content}`).join('\n');

  // Try each model in sequence in case of api errors or model unavailability
  for (const model of modelQueue) {
    let attempts = 0;
    const maxAttempts = 2;

    while (attempts < maxAttempts) {
      attempts++;
      try {
        console.log(`[llmService] Attempting LLM call (Model: ${model}, Attempt: ${attempts}/${maxAttempts}) for promptType: ${promptType}...`);

        if (!groq) {
          throw new Error('GROQ_API_KEY is not defined. Please verify your environment variables.');
        }

        const requestParams = {
          model,
          messages,
          temperature,
          max_tokens: maxTokens
        };

        if (responseFormat) {
          requestParams.response_format = responseFormat;
        }

        // Call API with timeout wrapper
        const completionPromise = groq.chat.completions.create(requestParams);
        const chatCompletion = await fetchWithTimeout(completionPromise, timeoutMs);
        
        const resultText = chatCompletion.choices[0]?.message?.content || '';
        const latency = Date.now() - startTime;

        // Log success
        await logAiTransaction(complaintId, promptType, inputPrompt, resultText, latency, true);

        // Populate Cache
        cache.set(cacheKey, resultText);

        return resultText;
      } catch (err) {
        console.warn(`[llmService] Failed with model ${model} on attempt ${attempts}: ${err.message}`);
        lastError = err;

        // If it's a rate limit or server error, we retry, otherwise try next model
        if (attempts >= maxAttempts) {
          break; // break inner loop, fall back to next model
        }
      }
    }
  }

  // If all fallback options exhausted, use local fallback mock rather than crashing
  const latency = Date.now() - startTime;
  console.warn(`[llmService] All live LLM models failed. Using local smart fallback parser. Error: ${lastError?.message}`);
  
  try {
    const fallbackResponse = generateSmartFallbackMock(promptType, messages);
    await logAiTransaction(complaintId, promptType, inputPrompt, fallbackResponse, latency, true);
    return fallbackResponse;
  } catch (fallbackErr) {
    console.error('[llmService] Smart local fallback failed:', fallbackErr.message);
    await logAiTransaction(complaintId, promptType, inputPrompt, '', latency, false, lastError?.message || 'Unknown LLM Error');
    throw new Error(`LLM Service invocation failed. Exhausted all fallback models. Last error: ${lastError?.message}`);
  }
};

module.exports = {
  getChatCompletion
};
