export function parseTimeFromText(text: string): { taskTitle: string; duration: number } | null {
  // Regex patterns for different time formats
  const patterns = [
    /(.+?)\s+(\d+(?:\.\d+)?)\s*h(?:our(?:s)?|rs?)?$/i,    // "task 1h", "task 1 hour", "task 3 hours", "task 2.5 hrs"
    /(.+?)\s+(\d+(?:\.\d+)?)\s*m(?:in(?:utes?)?)?$/i,     // "task 45m", "task 45.5 min", "task 45 minutes"
    /(.+?)\s+(\d+(?:\.\d+)?)\s*minutes?$/i,               // "task 45 minutes", "task 45.5 minutes"
    /(.+?)\s+(\d+(?:\.\d+)?)\s*mins?$/i,                  // "task 45 mins", "task 45.5 mins"
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const taskTitle = match[1].trim();
      let duration = parseFloat(match[2]);
      
      // Convert hours to minutes if it's an hour pattern
      if (pattern.source.includes('h(?:our(?:s)?|rs?)?')) {
        duration = Math.round(duration * 60);
      } else {
        duration = Math.round(duration);
      }
      
      if (taskTitle && duration > 0) {
        return { taskTitle, duration };
      }
    }
  }
  
  return null;
}

export function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} minute${minutes === 1 ? '' : 's'}`;
  }
  
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  
  if (remainingMinutes === 0) {
    return `${hours} hour${hours === 1 ? '' : 's'}`;
  }
  
  return `${hours}h ${remainingMinutes}m`;
}

export function parseDuration(input: string): number {
  // Remove extra whitespace and convert to lowercase
  const text = input.trim().toLowerCase();
  
  // Patterns for parsing duration
  const patterns = [
    /^(\d+(?:\.\d+)?)\s*h(?:our(?:s)?|rs?)?$/,    // "1h", "1 hour", "2 hours", "1 hr", "2.5 hrs"
    /^(\d+(?:\.\d+)?)\s*m(?:in(?:utes?)?)?$/,     // "45m", "45 min", "45.5 minutes"
    /^(\d+(?:\.\d+)?)\s*minutes?$/,               // "45 minutes", "45.5 minutes"
    /^(\d+(?:\.\d+)?)\s*mins?$/,                  // "45 mins", "45.5 mins"
    /^(\d+(?:\.\d+)?)$/,                          // Just a number (assume minutes)
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      let value = parseFloat(match[1]);
      if (value > 0) {
        // If it's an hour pattern, convert to minutes
        if (pattern.source.includes('h(?:our(?:s)?|rs?)?')) {
          value = Math.round(value * 60);
        } else {
          value = Math.round(value);
        }
        return value;
      }
    }
  }
  
  return 0; // Return 0 if no valid duration found
}

export function formatTimeSpent(totalMinutes: number): string {
  if (totalMinutes < 1) {
    return `${Math.round(totalMinutes * 60)}s`;
  }
  
  const minutes = Math.floor(totalMinutes);
  const seconds = Math.round((totalMinutes - minutes) * 60);
  
  if (seconds === 0) {
    return `${minutes}m`;
  }
  
  return `${minutes}m ${seconds}s`;
}
