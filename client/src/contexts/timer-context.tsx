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
  accumulatedTime: number; // Total time accumulated across all sessions
  sessionStartTime: number | null; // When current session started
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
    accumulatedTime: 0,
    sessionStartTime: null,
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
      sessionStartTime: Date.now(), // Start new session
    }));
  }, []);

  const pause = useCallback(() => {
    setState(prev => {
      // Add current session time to accumulator when pausing
      const sessionTime = prev.sessionStartTime ? 
        (Date.now() - prev.sessionStartTime) / 1000 : 0;
      
      return {
        ...prev,
        isRunning: false,
        isPaused: true,
        accumulatedTime: prev.accumulatedTime + sessionTime,
        sessionStartTime: null, // Clear session
      };
    });
    cleanup();
  }, []);

  const resume = useCallback(() => {
    setState(prev => ({
      ...prev,
      isRunning: true,
      isPaused: false,
      sessionStartTime: Date.now(), // Start new session
    }));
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
      accumulatedTime: 0, // Reset session accumulator
      sessionStartTime: null, // Clear session start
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
      accumulatedTime: 0, // Start fresh
      sessionStartTime: autoStart ? Date.now() : null, // Track session start
    });
    hasCompletedRef.current = false;
  }, []);

  const updateTimeSpent = useCallback(() => {
    // Calculate total time using session-based accumulation
    let totalTime = state.accumulatedTime;
    
    // Add current session time if timer is running
    if (state.sessionStartTime) {
      const currentSessionTime = (Date.now() - state.sessionStartTime) / 1000;
      totalTime += currentSessionTime;
    }
    
    // Add overtime duration if in overtime mode
    if (state.overtimeStartTime) {
      const overtimeDuration = Math.floor((Date.now() - state.overtimeStartTime) / 1000);
      totalTime += overtimeDuration;
    }
    
    // Return time in minutes, rounded to 2 decimal places
    return Math.round((totalTime / 60) * 100) / 100;
  }, [state.accumulatedTime, state.sessionStartTime, state.overtimeStartTime]);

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
            // Add current session to accumulator when timer completes
            const sessionTime = prev.sessionStartTime ? 
              (Date.now() - prev.sessionStartTime) / 1000 : 0;
            
            return {
              ...prev,
              timeRemaining: 0,
              isRunning: false,
              overtimeStartTime: Date.now(), // Mark when overtime begins
              accumulatedTime: prev.accumulatedTime + sessionTime,
              sessionStartTime: null, // Clear session since timer stopped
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