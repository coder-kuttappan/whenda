class AudioManager {
  private audioContext: AudioContext | null = null;
  private isUserActivated: boolean = false;
  private isMuted: boolean = false;
  private gestureListeners: Array<{ event: string; handler: () => void }> = [];

  constructor() {
    // Load mute preference from localStorage
    const stored = localStorage.getItem('timer-muted');
    this.isMuted = stored === 'true';

    // Set up global user gesture detection
    this.setupUserGestureDetection();
  }

  private setupUserGestureDetection(): void {
    const activateOnGesture = () => {
      if (!this.isUserActivated) {
        this.activateOnUserGesture();
        // Clean up listeners after activation
        this.cleanupGestureListeners();
      }
    };

    // Listen for any user interaction that can activate audio
    ['click', 'touchstart', 'keydown'].forEach(event => {
      document.addEventListener(event, activateOnGesture, { once: false });
      this.gestureListeners.push({ event, handler: activateOnGesture });
    });
  }

  private cleanupGestureListeners(): void {
    this.gestureListeners.forEach(({ event, handler }) => {
      document.removeEventListener(event, handler);
    });
    this.gestureListeners = [];
  }

  private async activateOnUserGesture(): Promise<void> {
    if (this.isUserActivated) return;
    
    try {
      await this.getAudioContext();
      this.isUserActivated = true;
      console.log('Audio activated on user gesture');
    } catch (error) {
      console.warn('Failed to activate audio:', error);
    }
  }

  private async getAudioContext(): Promise<AudioContext> {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
    
    return this.audioContext;
  }

  async playCompletionSound(): Promise<void> {
    try {
      const audioContext = await this.getAudioContext();
      
      // Create a simple pleasant completion sound
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      // Create a pleasant two-tone chime
      oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
      oscillator.frequency.setValueAtTime(600, audioContext.currentTime + 0.3);
      
      gainNode.gain.setValueAtTime(0, audioContext.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.1);
      gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.6);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.6);
    } catch (error) {
      console.warn('Could not play completion sound:', error);
    }
  }

  async playTickSound(): Promise<void> {
    try {
      const audioContext = await this.getAudioContext();
      
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.setValueAtTime(400, audioContext.currentTime);
      gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.1);
    } catch (error) {
      console.warn('Could not play tick sound:', error);
    }
  }

  async beep(type: 'tick' | 'done' | 'progress'): Promise<void> {
    if (this.isMuted) return;
    
    if (!this.isUserActivated) {
      console.warn('Audio not activated - user gesture required');
      return;
    }

    try {
      const audioContext = await this.getAudioContext();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      // Configure sound based on type
      switch (type) {
        case 'tick':
          // Regular timer progress beeps (subtle)
          oscillator.frequency.setValueAtTime(600, audioContext.currentTime);
          gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
          oscillator.start(audioContext.currentTime);
          oscillator.stop(audioContext.currentTime + 0.2);
          break;
          
        case 'done':
          // Task completion (like existing completion sound but simpler)
          oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
          oscillator.frequency.setValueAtTime(600, audioContext.currentTime + 0.3);
          gainNode.gain.setValueAtTime(0, audioContext.currentTime);
          gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.1);
          gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.6);
          oscillator.start(audioContext.currentTime);
          oscillator.stop(audioContext.currentTime + 0.6);
          break;
          
        case 'progress':
          // Transition modal beeps (medium prominence)
          oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
          gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
          oscillator.start(audioContext.currentTime);
          oscillator.stop(audioContext.currentTime + 0.5);
          break;
      }
    } catch (error) {
      console.warn(`Could not play ${type} beep:`, error);
    }
  }

  toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    localStorage.setItem('timer-muted', String(this.isMuted));
    return this.isMuted;
  }

  get muted(): boolean {
    return this.isMuted;
  }

  get activated(): boolean {
    return this.isUserActivated;
  }
}

export const audioManager = new AudioManager();
