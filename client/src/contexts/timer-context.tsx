import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { audioManager } from '@/lib/audio';
import { Task } from '@shared/schema';

// Simplified timer state interface
interface TimerState {
  timeRemaining: number;
  isRunning: boolean;
  isPaused: boolean;
  isCountingUp: boolean;
  startTime: number | null; // Use timestamp instead of Date object
  currentTimerDuration: number;
  totalTimeSpent: number;
  isBreakTask: boolean; // Track if current task is a break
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
}

const TimerContext = createContext<TimerContextValue | undefined>(undefined);

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<TimerState>({
    timeRemaining: 0,
    isRunning: false,
    isPaused: false,
    isCountingUp: false,
    startTime: null,
    currentTimerDuration: 0,
    totalTimeSpent: 0,
    isBreakTask: false,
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
      isCountingUp: false,
      startTime: null,
      totalTimeSpent: 0,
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
        // Exit overtime mode if extending gives us positive time
        isCountingUp: newTimeRemaining <= 0 ? prev.isCountingUp : false,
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
      isCountingUp: false,
      startTime: autoStart ? Date.now() : null,
      currentTimerDuration: durationInSeconds,
      totalTimeSpent: 0,
      isBreakTask: task.isBreak || false,
    });
    hasCompletedRef.current = false;
    if (autoStart) {
      lastBeepTimeRef.current = Date.now();
    }
  }, []);

  const updateTimeSpent = useCallback(() => {
    if (!state.startTime) return 0;
    const now = Date.now();
    const spent = Math.floor((now - state.startTime) / 1000);
    setState(prev => ({ ...prev, totalTimeSpent: spent }));
    return spent;
  }, [state.startTime]);

  const setOnComplete = useCallback((callback: (() => void) | undefined) => {
    onCompleteRef.current = callback;
    hasCompletedRef.current = false;
  }, []);

  // Main timer interval
  useEffect(() => {
    if (!state.isRunning || state.isPaused) {
      cleanup();
      return;
    }

    intervalRef.current = setInterval(() => {
      setState(prev => {
        if (!prev.isCountingUp && prev.timeRemaining > 0) {
          const newTime = prev.timeRemaining - 1;
          if (newTime <= 0) {
            // Timer completed
            audioManager.playCompletionSound();
            if (onCompleteRef.current && !hasCompletedRef.current) {
              hasCompletedRef.current = true;
              setTimeout(onCompleteRef.current, 0);
            }
            return {
              ...prev,
              timeRemaining: 0,
              isCountingUp: true,
            };
          }
          return {
            ...prev,
            timeRemaining: newTime,
          };
        } else if (prev.isCountingUp) {
          return {
            ...prev,
            timeRemaining: prev.timeRemaining - 1,
          };
        }
        return prev;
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
      if (state.isCountingUp) {
        if (state.isBreakTask) {
          // Micro break: gentle progress beep every 10 seconds (less urgent)
          const now = Date.now();
          const timeSinceLastBeep = (now - lastBeepTimeRef.current) / 1000;
          if (timeSinceLastBeep >= 10) {
            audioManager.beep('progress');
            lastBeepTimeRef.current = now;
          }
        } else {
          // Regular overtime: urgent beep every second
          audioManager.playTickSound();
        }
      } else if (state.timeRemaining > 0) {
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
  }, [state.isRunning, state.isPaused, state.isCountingUp]);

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