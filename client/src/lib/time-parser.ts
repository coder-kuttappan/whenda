export function parseTimeFromText(text: string): { taskTitle: string; duration: number } | null {
  // Regex patterns for different time formats
  const patterns = [
    /(.+?)\s+(\d+)\s*h(?:our(?:s)?|rs?)?$/i,    // "task 1h", "task 1 hour", "task 3 hours", "task 2 hr", "task 2 hrs"
    /(.+?)\s+(\d+)\s*m(?:in(?:utes?)?)?$/i,     // "task 45m", "task 45 min", "task 45 minutes"
    /(.+?)\s+(\d+)\s*minutes?$/i,               // "task 45 minutes"
    /(.+?)\s+(\d+)\s*mins?$/i,                  // "task 45 mins"
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const taskTitle = match[1].trim();
      let duration = parseInt(match[2], 10);
      
      // Convert hours to minutes if it's an hour pattern
      if (pattern.source.includes('h(?:our(?:s)?|rs?)?')) {
        duration = duration * 60;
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
    /^(\d+)\s*h(?:our(?:s)?|rs?)?$/,    // "1h", "1 hour", "2 hours", "1 hr", "2 hrs"
    /^(\d+)\s*m(?:in(?:utes?)?)?$/,     // "45m", "45 min", "45 minutes"
    /^(\d+)\s*minutes?$/,               // "45 minutes"
    /^(\d+)\s*mins?$/,                  // "45 mins"
    /^(\d+)$/,                          // Just a number (assume minutes)
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const value = parseInt(match[1], 10);
      if (value > 0) {
        // If it's an hour pattern, convert to minutes
        if (pattern.source.includes('h(?:our(?:s)?|rs?)?')) {
          return value * 60;
        }
        return value;
      }
    }
  }
  
  return 0; // Return 0 if no valid duration found
}
