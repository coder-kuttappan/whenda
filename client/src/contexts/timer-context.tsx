import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { audioManager } from '@/lib/audio';
import { Task } from '@shared/schema';

// Simplified timer state interface
interface TimerState {
  timeRemaining: number;
  isRunning: boolean;
  isPaused: boolean;
  startTime: number | null; // Use timestamp instead of Date object
  currentTimerDuration: number;
  totalTimeSpent: number;
  isBreakTask: boolean; // Track if current task is a break
  overtimeStartTime: number | null; // When overtime mode began
  timerStartTime: number | null; // When timer first started (for total elapsed calculation)
  totalPauseTime: number; // Total time spent paused (in seconds)
  pauseStartTime: number | null; // When current pause started
}

// Timer context interface
interface TimerContextValue {
  state: TimerState;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: (newDuration?: number) => void;
  extend: (additionalMinutes: number) => void;
  initializeForTask: (task: Task, autoStart?: boolean) => void;
  updateTimeSpent: () => number;
  setOnComplete: (callback: (() => void) | undefined) => void;
  getOvertimeDuration: () => number; // Get overtime duration in seconds
}

const TimerContext = createContext<TimerContextValue | undefined>(undefined);

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<TimerState>({
    timeRemaining: 0,
    isRunning: false,
    isPaused: false,
    startTime: null,
    currentTimerDuration: 0,
    totalTimeSpent: 0,
    isBreakTask: false,
    overtimeStartTime: null,
    timerStartTime: null,
    totalPauseTime: 0,
    pauseStartTime: null,
  });

  // Refs for intervals and callbacks
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const onCompleteRef = useRef<(() => void) | undefined>(undefined);
  const hasCompletedRef = useRef(false);

  // Cleanup function
  const cleanup = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Timer actions - stable references
  const start = useCallback(() => {
    setState(prev => ({
      ...prev,
      isRunning: true,
      isPaused: false,
      startTime: prev.startTime || Date.now(),
      timerStartTime: prev.timerStartTime || Date.now(), // Track when timer first started
    }));
  }, []);

  const pause = useCallback(() => {
    setState(prev => ({
      ...prev,
      isRunning: false,
      isPaused: true,
      pauseStartTime: Date.now(), // Track when pause started
    }));
    cleanup();
  }, []);

  const resume = useCallback(() => {
    setState(prev => {
      // Add pause duration to total pause time
      const pauseDuration = prev.pauseStartTime ? 
        (Date.now() - prev.pauseStartTime) / 1000 : 0;
      
      return {
        ...prev,
        isRunning: true,
        isPaused: false,
        totalPauseTime: prev.totalPauseTime + pauseDuration,
        pauseStartTime: null, // Clear pause tracking
      };
    });
  }, []);

  const reset = useCallback((newDuration?: number) => {
    cleanup();
    setState(prev => ({
      ...prev,
      timeRemaining: newDuration || prev.currentTimerDuration,
      isRunning: false,
      isPaused: false,
      startTime: null,
      totalTimeSpent: 0, // Reset accumulated time to 0
      overtimeStartTime: null, // Reset overtime tracking
      timerStartTime: null, // Reset timer start tracking
      totalPauseTime: 0, // Reset pause tracking
      pauseStartTime: null, // Clear pause start
    }));
    hasCompletedRef.current = false;
  }, []);

  const extend = useCallback((additionalMinutes: number) => {
    setState(prev => {
      const newTimeRemaining = prev.timeRemaining + (additionalMinutes * 60);
      return {
        ...prev,
        timeRemaining: newTimeRemaining,
        currentTimerDuration: prev.currentTimerDuration + (additionalMinutes * 60),
        overtimeStartTime: null, // Clear overtime state - back to normal countdown
      };
    });
    hasCompletedRef.current = false; // Reset completion flag to allow future overtime triggers
  }, []);

  const initializeForTask = useCallback((task: Task, autoStart = false) => {
    cleanup();
    const durationInSeconds = task.duration * 60;
    setState({
      timeRemaining: durationInSeconds,
      isRunning: autoStart,
      isPaused: false,
      startTime: autoStart ? Date.now() : null,
      currentTimerDuration: durationInSeconds,
      totalTimeSpent: 0, // Always start with 0 accumulated time
      isBreakTask: task.isBreak || false,
      overtimeStartTime: null, // No overtime initially
      timerStartTime: autoStart ? Date.now() : null, // Track when timer starts
      totalPauseTime: 0, // Start with no pause time
      pauseStartTime: null, // No pause initially
    });
    hasCompletedRef.current = false;
  }, []);

  const updateTimeSpent = useCallback(() => {
    // Calculate total running time = elapsed time - pause time
    if (!state.timerStartTime) return 0;
    
    const elapsedTime = (Date.now() - state.timerStartTime) / 1000;
    let pauseTime = state.totalPauseTime;
    
    // Add current pause duration if currently paused
    if (state.pauseStartTime) {
      const currentPauseDuration = (Date.now() - state.pauseStartTime) / 1000;
      pauseTime += currentPauseDuration;
    }
    
    const runningTime = elapsedTime - pauseTime;
    
    // Return time in minutes, rounded to 2 decimal places
    return Math.round((runningTime / 60) * 100) / 100;
  }, [state.timerStartTime, state.totalPauseTime, state.pauseStartTime]);

  const setOnComplete = useCallback((callback: (() => void) | undefined) => {
    onCompleteRef.current = callback;
    hasCompletedRef.current = false;
  }, []);

  const getOvertimeDuration = useCallback(() => {
    if (!state.overtimeStartTime) return 0;
    return Math.floor((Date.now() - state.overtimeStartTime) / 1000);
  }, [state.overtimeStartTime]);

  // Main timer interval
  useEffect(() => {
    if (!state.isRunning || state.isPaused) {
      cleanup();
      return;
    }

    intervalRef.current = setInterval(() => {
      setState(prev => {
        if (prev.timeRemaining > 0) {
          const newTime = prev.timeRemaining - 1;
          if (newTime <= 0) {
            // Timer completed - stop timer and trigger completion
            audioManager.playCompletionSound();
            if (onCompleteRef.current && !hasCompletedRef.current) {
              hasCompletedRef.current = true;
              setTimeout(onCompleteRef.current, 0);
            }
            // Calculate running time up to this point for overtime window
            const elapsedTime = prev.timerStartTime ? (Date.now() - prev.timerStartTime) / 1000 : 0;
            const runningTime = elapsedTime - prev.totalPauseTime;
            
            return {
              ...prev,
              timeRemaining: 0,
              isRunning: true, // Keep running for overtime tracking
              overtimeStartTime: Date.now(), // Mark when overtime begins
              totalTimeSpent: runningTime, // Save accumulated time for overtime window
            };
          }
          return {
            ...prev,
            timeRemaining: newTime,
          };
        } else {
          // Overtime mode - just keep the timer running (visual only)
          return prev;
        }
      });
    }, 1000);

    return cleanup;
  }, [state.isRunning, state.isPaused]);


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
    getOvertimeDuration,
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