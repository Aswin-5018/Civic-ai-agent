const llmService = require('../../services/llmService');
const Complaint = require('../../models/Complaint');

/**
 * Parses and understands a citizen complaint.
 */
const understandComplaint = async (title, description, complaintId = null) => {
  const systemPrompt = `You are the AI parsing module for the CivicPulse Governance Platform. 
Analyze the citizen grievance and classify it.
You MUST respond with a STRICT JSON OBJECT ONLY.
The JSON object must contain exactly these keys:
1. "category": Must be exactly one of: "Road Damage", "Water Leakage", "Street Light Failure", "Garbage Overflow", "Drainage Issue", "Public Health Issue", "Tree Fall", "Park Maintenance".
2. "departmentSuggestion": A suggested department name matching the category (e.g. "Road Department", "Water Supply", "Electricity", "Sanitation", "Drainage", "Public Health", "Parks & Recreation").
3. "summary": A concise one-sentence summary of the problem.
4. "prioritySuggestion": One of: "low", "medium", "high".
5. "keywords": An array of 3-5 relevant lowercase search keywords.
6. "aiSuggestedResolution": A short, practical action-step recommendation for the officer (e.g. "Conduct visual inspection of asphalt integrity" or "Inspect water pipeline valve controls").

STRICT JSON ONLY.`;

  const userMessage = `Title: "${title}"\nDescription: "${description}"`;

  // Safe fallback values
  const fallbackResult = {
    category: 'Garbage Overflow',
    department_hint: 'Sanitation',
    summary: description ? (description.slice(0, 100) + '...') : 'A citizen grievance regarding municipal issues.',
    severity: 'medium',
    keywords: ['grievance', 'civic', 'municipal'],
    aiSuggestedResolution: 'Conduct initial site inspection.'
  };

  try {
    const rawResult = await llmService.getChatCompletion({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage }
      ],
      responseFormat: { type: "json_object" },
      temperature: 0.1,
      complaintId,
      promptType: 'understanding'
    });

    let cleanJson = rawResult.trim();
    if (cleanJson.startsWith('```')) {
      cleanJson = cleanJson.replace(/^```json\s*/, '').replace(/```\s*$/, '').trim();
    }

    try {
      const parsed = JSON.parse(cleanJson);
      return {
        category: parsed.category || fallbackResult.category,
        department_hint: parsed.departmentSuggestion || parsed.department_hint || fallbackResult.department_hint,
        summary: parsed.summary || fallbackResult.summary,
        severity: ['low', 'medium', 'high'].includes(parsed.prioritySuggestion) 
          ? parsed.prioritySuggestion 
          : (['low', 'medium', 'high'].includes(parsed.severity) ? parsed.severity : fallbackResult.severity),
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords : fallbackResult.keywords,
        aiSuggestedResolution: parsed.aiSuggestedResolution || fallbackResult.aiSuggestedResolution
      };
    } catch (parseErr) {
      console.error('[complaintAgent] Failed to parse JSON output:', cleanJson, parseErr);
      return fallbackResult;
    }
  } catch (err) {
    console.error('[complaintAgent] Call failed for complaint understanding:', err);
    return fallbackResult;
  }
};

/**
 * Summarizes a complaint's details.
 */
const summarizeComplaint = async (description, complaintId = null) => {
  const prompt = `Summarize the following civic grievance in exactly one clear, professional sentence under 15 words:
"${description}"`;

  try {
    const summary = await llmService.getChatCompletion({
      messages: [
        { role: 'user', content: prompt }
      ],
      temperature: 0.2,
      maxTokens: 100,
      complaintId,
      promptType: 'summary'
    });

    return summary.trim();
  } catch (err) {
    console.error('[complaintAgent] Summary failed:', err);
    return description ? (description.slice(0, 80) + '...') : 'Civic grievance.';
  }
};

/**
 * Scoped conversational chat assistant for citizen guidance.
 */
const chatWithAssistant = async (chatHistory, userMessage, citizenId = null) => {
  // 1. Query the citizen's real MongoDB complaints
  let complaintsContext = '';
  if (citizenId) {
    try {
      const complaints = await Complaint.find({ citizen: citizenId })
        .populate('department', 'name')
        .sort({ createdAt: -1 });

      complaintsContext = "Below is the real-time status of this Citizen's registered grievances:\n";
      if (complaints.length === 0) {
        complaintsContext += "- No grievances registered on the platform yet.\n";
      } else {
        complaints.forEach((c, idx) => {
          complaintsContext += `- Grievance #${idx + 1}: ID="${c._id}", Title="${c.title}", Status="${c.status}", Department="${c.department ? c.department.name : 'Unassigned'}", Category="${c.category || 'Unassigned'}", Target SLA="${c.expectedResolutionDate ? c.expectedResolutionDate.toLocaleDateString() : 'Awaiting SLA'}"\n`;
        });
      }
    } catch (dbErr) {
      console.error('Failed to load complaints for chat context:', dbErr);
      complaintsContext = 'Grievance list could not be retrieved from database.\n';
    }
  } else {
    complaintsContext = 'No citizen identifier available. Acknowledge that you cannot look up their complaints.\n';
  }

  // 2. Format history for context
  const formattedHistory = chatHistory
    .map((msg) => `${msg.sender === 'user' ? 'Citizen' : 'Assistant'}: ${msg.text}`)
    .join('\n');

  const systemInstructions = `You are CivicPulse Assistant, a helpful AI concierge for the smart governance platform.
You answer citizen questions regarding complaint status, municipal rules, ward updates, and FAQs about civic services.

CRITICAL SCOPE CONSTRAINTS:
- You are ONLY permitted to help with:
  1. Civic FAQ and municipal rules.
  2. Helping file a complaint (explain form fields: title, description, location on map, ward number, GPS capture, image upload).
  3. Complaint status lookup: reference the "Real-time status of this Citizen's registered grievances" list below. DO NOT invent or hallucinate complaints or statuses. If the list is empty or they ask about a grievance not listed, ask for their grievance details.
  4. General civic guidance.
- If the user asks about ANYTHING outside this scope (e.g. general science, personal life, programming, philosophy, writing creative fiction, etc.), you MUST politely decline to answer, explaining that your system is scoped only to smart governance and municipal services.
- Keep your answers professional, helpful, polite, and under 3 sentences.`;

  const messages = [
    { role: 'system', content: systemInstructions },
    { role: 'system', content: complaintsContext }
  ];

  // Map history to standard chat role format
  chatHistory.forEach(msg => {
    messages.push({
      role: msg.sender === 'user' ? 'user' : 'assistant',
      content: msg.text
    });
  });

  messages.push({ role: 'user', content: userMessage });

  try {
    const answer = await llmService.getChatCompletion({
      messages,
      temperature: 0.5,
      maxTokens: 300,
      promptType: 'chat'
    });

    return answer.trim();
  } catch (err) {
    console.error('[complaintAgent] AI assistant chat failed:', err);
    return "I apologize, but I am unable to connect to the smart assistant network at this moment. Please check back shortly.";
  }
};

module.exports = {
  understandComplaint,
  summarizeComplaint,
  chatWithAssistant
};
