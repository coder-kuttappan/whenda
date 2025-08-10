export function parseTimeFromText(text: string): { taskTitle: string; duration: number } | null {
  // Regex patterns for different time formats
  const patterns = [
    /(.+?)\s+(\d+)\s*m(?:in(?:utes?)?)?$/i,     // "task 45m", "task 45 min", "task 45 minutes"
    /(.+?)\s+(\d+)\s*minutes?$/i,               // "task 45 minutes"
    /(.+?)\s+(\d+)\s*mins?$/i,                  // "task 45 mins"
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const taskTitle = match[1].trim();
      const duration = parseInt(match[2], 10);
      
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
