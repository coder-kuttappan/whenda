// Audio utility functions for timer notifications

export const playBeep = (frequency = 800, duration = 0.5, volume = 0.3) => {
  try {
    const context = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    
    oscillator.connect(gain);
    gain.connect(context.destination);
    
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, context.currentTime + duration);
    
    oscillator.start(context.currentTime);
    oscillator.stop(context.currentTime + duration);
  } catch (error) {
    console.warn('Could not play beep:', error);
  }
};

export const getBeepInterval = (timerDurationMinutes: number): number => {
  // Return interval in seconds based on timer duration
  if (timerDurationMinutes <= 5) {
    return 60; // Every minute for timers 5 minutes or less
  } else if (timerDurationMinutes <= 10) {
    return 120; // Every 2 minutes for timers up to 10 minutes
  } else {
    return 300; // Every 5 minutes for longer timers
  }
};