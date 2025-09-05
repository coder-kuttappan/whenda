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
  });

  // Refs for intervals and callbacks
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const beepIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const onCompleteRef = useRef<(() => void) | undefined>(undefined);
  const hasCompletedRef = useRef(false);
  const lastBeepTimeRef = useRef(0);

  // Cleanup function
  const cleanup = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (beepIntervalRef.current) {
      clearInterval(beepIntervalRef.current);
      beepIntervalRef.current = null;
    }
  }, []);

  // Timer actions - stable references
  const start = useCallback(() => {
    setState(prev => ({
      ...prev,
      isRunning: true,
      isPaused: false,
      startTime: prev.startTime || Date.now(),
    }));
    lastBeepTimeRef.current = Date.now();
  }, []);

  const pause = useCallback(() => {
    setState(prev => ({
      ...prev,
      isRunning: false,
      isPaused: true,
    }));
    cleanup();
  }, []);

  const resume = useCallback(() => {
    setState(prev => ({
      ...prev,
      isRunning: true,
      isPaused: false,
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
    });
    hasCompletedRef.current = false;
    if (autoStart) {
      lastBeepTimeRef.current = Date.now();
    }
  }, []);

  const updateTimeSpent = useCallback(() => {
    // Return the accumulated time (no wall clock calculation)
    return state.totalTimeSpent;
  }, [state.totalTimeSpent]);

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
        // Always increment totalTimeSpent when timer is running
        const newTimeSpent = prev.totalTimeSpent + 1;
        
        if (prev.timeRemaining > 0) {
          const newTime = prev.timeRemaining - 1;
          if (newTime <= 0) {
            // Timer completed - stop timer and trigger completion
            audioManager.playCompletionSound();
            if (onCompleteRef.current && !hasCompletedRef.current) {
              hasCompletedRef.current = true;
              setTimeout(onCompleteRef.current, 0);
            }
            return {
              ...prev,
              timeRemaining: 0,
              isRunning: false,
              totalTimeSpent: newTimeSpent,
              overtimeStartTime: Date.now(), // Mark when overtime begins
            };
          }
          return {
            ...prev,
            timeRemaining: newTime,
            totalTimeSpent: newTimeSpent,
          };
        } else {
          // Overtime mode - keep incrementing time spent, time remaining stays at 0
          return {
            ...prev,
            totalTimeSpent: newTimeSpent,
          };
        }
      });
    }, 1000);

    return cleanup;
  }, [state.isRunning, state.isPaused]);

  // Beeping logic - stable intervals without timeRemaining dependency
  useEffect(() => {
    if (!state.isRunning || state.isPaused) {
      if (beepIntervalRef.current) {
        clearInterval(beepIntervalRef.current);
        beepIntervalRef.current = null;
      }
      return;
    }

    // Single beeping interval that checks state dynamically
    beepIntervalRef.current = setInterval(() => {
      if (state.timeRemaining > 0) {
        // Beep based on task duration: every minute for ≤5min, every 5min for longer
        const totalDuration = state.currentTimerDuration;
        const isLongTask = totalDuration > 300; // More than 5 minutes
        const beepInterval = isLongTask ? 300 : 60; // 5 min for long tasks, 1 min for short
        
        const timeIntoTask = totalDuration - state.timeRemaining;
        if (timeIntoTask > 0 && timeIntoTask % beepInterval === 0) {
          const now = Date.now();
          const timeSinceLastBeep = (now - lastBeepTimeRef.current) / 1000;
          
          if (timeSinceLastBeep >= beepInterval - 1) { // -1 for timing tolerance
            audioManager.playTickSound();
            lastBeepTimeRef.current = now;
          }
        }
      }
    }, 1000);

    return () => {
      if (beepIntervalRef.current) {
        clearInterval(beepIntervalRef.current);
        beepIntervalRef.current = null;
      }
    };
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