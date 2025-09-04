import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { audioManager } from '@/lib/audio';
import { Task } from '@shared/schema';

// Unified timer state interface
interface TimerState {
  timeRemaining: number;
  isRunning: boolean;
  isPaused: boolean;
  isCountingUp: boolean;
  startTime: Date | null;
  currentTimerDuration: number;
  totalTimeSpent: number;
  lastBeepTime: number;
  currentTime: Date;
}

// Timer context interface
interface TimerContextValue {
  // State
  state: TimerState;
  
  // Core timer actions
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: (newDuration?: number) => void;
  extend: (additionalMinutes: number) => void;
  
  // Task management
  initializeForTask: (task: Task, autoStart?: boolean) => void;
  updateTimeSpent: () => number;
  
  // Completion handling
  setOnComplete: (callback: (() => void) | undefined) => void;
}

const TimerContext = createContext<TimerContextValue | undefined>(undefined);

export function TimerProvider({ children }: { children: React.ReactNode }) {
  // Core timer state - single source of truth
  const [state, setState] = useState<TimerState>({
    timeRemaining: 0,
    isRunning: false,
    isPaused: false,
    isCountingUp: false,
    startTime: null,
    currentTimerDuration: 0,
    totalTimeSpent: 0,
    lastBeepTime: 0,
    currentTime: new Date(),
  });

  // Refs for cleanup and completion callback
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const currentTimeIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const beepCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const onCompleteRef = useRef<(() => void) | undefined>(undefined);
  const hasCompletedRef = useRef(false); // Prevent multiple completions

  // Helper function for beep intervals based on timer duration
  const getBeepInterval = useCallback((timerDurationMinutes: number): number => {
    if (timerDurationMinutes <= 5) {
      return 60; // Every minute for timers 5 minutes or less
    } else if (timerDurationMinutes <= 10) {
      return 120; // Every 2 minutes for timers up to 10 minutes
    } else {
      return 300; // Every 5 minutes for longer timers
    }
  }, []);

  // Core timer actions
  const start = useCallback(() => {
    const now = new Date();
    setState(prev => ({
      ...prev,
      isRunning: true,
      isPaused: false,
      startTime: prev.startTime || now,
      lastBeepTime: now.getTime(),
    }));
  }, []);

  const pause = useCallback(() => {
    setState(prev => ({
      ...prev,
      isPaused: true,
    }));
    
    // Clear intervals when paused
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (beepCheckIntervalRef.current) {
      clearInterval(beepCheckIntervalRef.current);
      beepCheckIntervalRef.current = null;
    }
  }, []);

  const resume = useCallback(() => {
    setState(prev => ({
      ...prev,
      isPaused: false,
    }));
  }, []);

  const reset = useCallback((newDuration?: number) => {
    setState(prev => ({
      ...prev,
      timeRemaining: newDuration || prev.currentTimerDuration,
      isRunning: false,
      isPaused: false,
      isCountingUp: false,
      startTime: null,
      totalTimeSpent: 0,
      lastBeepTime: 0,
    }));
    
    // Clear all intervals
    [intervalRef, currentTimeIntervalRef, beepCheckIntervalRef].forEach(ref => {
      if (ref.current) {
        clearInterval(ref.current);
        ref.current = null;
      }
    });
  }, []);

  const extend = useCallback((additionalMinutes: number) => {
    const additionalSeconds = additionalMinutes * 60;
    setState(prev => {
      const newTimeRemaining = prev.timeRemaining + additionalSeconds;
      const newCurrentTimerDuration = prev.currentTimerDuration + additionalSeconds;
      
      // If we were counting up (overtime) and adding time makes it positive, stop counting up
      const newIsCountingUp = prev.isCountingUp && newTimeRemaining > 0 ? false : prev.isCountingUp;
      
      return {
        ...prev,
        timeRemaining: newTimeRemaining,
        currentTimerDuration: newCurrentTimerDuration,
        isCountingUp: newIsCountingUp,
      };
    });
  }, []);

  const initializeForTask = useCallback((task: Task, autoStart = false) => {
    hasCompletedRef.current = false; // Reset completion flag
    const initialDuration = task.duration * 60;
    setState(prev => ({
      ...prev,
      timeRemaining: initialDuration,
      currentTimerDuration: initialDuration,
      isRunning: autoStart,
      isPaused: false,
      isCountingUp: false,
      startTime: autoStart ? new Date() : null,
      totalTimeSpent: 0,
      lastBeepTime: autoStart ? new Date().getTime() : 0,
    }));
  }, []);

  const updateTimeSpent = useCallback((): number => {
    let spent = 0;
    setState(prev => {
      if (prev.startTime) {
        spent = Math.floor((Date.now() - prev.startTime.getTime()) / 1000);
        return {
          ...prev,
          totalTimeSpent: spent,
        };
      }
      return prev;
    });
    return spent;
  }, []);

  // Set completion callback using ref
  const setOnComplete = useCallback((callback: (() => void) | undefined) => {
    onCompleteRef.current = callback;
    hasCompletedRef.current = false; // Reset completion flag when setting new callback
  }, []);

  // Main timer interval effect
  useEffect(() => {
    if (state.isRunning && !state.isPaused) {
      intervalRef.current = setInterval(() => {
        setState(prev => {
          if (!prev.isCountingUp && prev.timeRemaining > 0) {
            // Normal countdown
            const newTime = prev.timeRemaining - 1;
            if (newTime <= 0) {
              audioManager.playCompletionSound();
              // Call completion callback if set (prevent multiple calls)
              if (onCompleteRef.current && !hasCompletedRef.current) {
                hasCompletedRef.current = true;
                setTimeout(onCompleteRef.current, 0); // Avoid setState during render
              }
              return {
                ...prev,
                timeRemaining: 0,
                isCountingUp: true, // Start counting up after completion
              };
            }
            
            // Play tick sound every minute for the last 5 minutes
            if (newTime <= 300 && newTime % 60 === 0) {
              audioManager.playTickSound();
            }
            
            return {
              ...prev,
              timeRemaining: newTime,
            };
          } else if (prev.isCountingUp) {
            // Overtime counting
            return {
              ...prev,
              timeRemaining: prev.timeRemaining - 1, // Continue decrementing (going more negative)
            };
          }
          return prev;
        });
      }, 1000);

      return () => {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
      };
    }
  }, [state.isRunning, state.isPaused]);

  // Current time update effect (for displaying dynamic end times)
  useEffect(() => {
    if (!state.startTime) {
      currentTimeIntervalRef.current = setInterval(() => {
        setState(prev => ({
          ...prev,
          currentTime: new Date(),
        }));
      }, 1000);

      return () => {
        if (currentTimeIntervalRef.current) {
          clearInterval(currentTimeIntervalRef.current);
          currentTimeIntervalRef.current = null;
        }
      };
    }
  }, [state.startTime]);

  // Smart beeping effect - centralized beeping logic
  useEffect(() => {
    if (!state.isRunning || state.isPaused || !state.startTime) return;
    
    if (state.isCountingUp) {
      // Continuous beeping during overtime
      const overtimeBeepInterval = setInterval(() => {
        audioManager.playTickSound();
      }, 1000); // Every second during overtime

      return () => clearInterval(overtimeBeepInterval);
    } else if (state.timeRemaining > 0) {
      // Periodic beeping during countdown
      const timerDurationMinutes = Math.ceil(state.currentTimerDuration / 60);
      const beepInterval = getBeepInterval(timerDurationMinutes);
      
      beepCheckIntervalRef.current = setInterval(() => {
        setState(prev => {
          const now = Date.now();
          const timeSinceLastBeep = (now - prev.lastBeepTime) / 1000;
          
          if (timeSinceLastBeep >= beepInterval) {
            audioManager.playTickSound();
            return {
              ...prev,
              lastBeepTime: now,
            };
          }
          return prev;
        });
      }, 1000);

      return () => {
        if (beepCheckIntervalRef.current) {
          clearInterval(beepCheckIntervalRef.current);
          beepCheckIntervalRef.current = null;
        }
      };
    }
  }, [state.isRunning, state.isPaused, state.startTime, state.isCountingUp]);

  const value: TimerContextValue = {
    state,
    start,
    pause,
    resume,
    reset,
    extend,
    initializeForTask,
    updateTimeSpent,
    setOnComplete,
  };

  return (
    <TimerContext.Provider value={value}>
      {children}
    </TimerContext.Provider>
  );
}

export function useTimerContext() {
  const context = useContext(TimerContext);
  if (context === undefined) {
    throw new Error('useTimerContext must be used within a TimerProvider');
  }
  return context;
}