const calculatePriority = (category, severity, title, description) => {
  const textContext = (title + ' ' + description).toLowerCase();
  
  // Critical location/emergency keywords
  const emergencyKeywords = [
    'hospital', 'school', 'medical', 'clinic', 'college', 'student', 
    'kid', 'child', 'children', 'emergency', 'hazard', 'danger', 
    'accident', 'ambulance', 'disabled', 'elderly'
  ];

  const hasLocationContext = emergencyKeywords.some(keyword => textContext.includes(keyword));

  // Default fallback if severity is null or unknown
  const sev = ['low', 'medium', 'high'].includes(severity) ? severity : 'medium';

  // Rule table mapping
  if (sev === 'high') {
    return hasLocationContext ? 'critical' : 'high';
  } else if (sev === 'medium') {
    return hasLocationContext ? 'high' : 'medium';
  } else {
    // low severity
    return hasLocationContext ? 'medium' : 'low';
  }
};

module.exports = { calculatePriority };
