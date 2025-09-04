import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { audioManager } from '@/lib/audio';
import { Task } from '@shared/schema';

// Simplified timer state interface
interface TimerState {
  timeRemaining: number;
  isRunning: boolean;
  isPaused: boolean;
  isCountingUp: boolean;
  startTime: Date | null;
  currentTimerDuration: number;
  totalTimeSpent: number;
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
      startTime: prev.startTime || new Date(),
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
  }, [cleanup]);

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
  }, [cleanup]);

  const extend = useCallback((additionalMinutes: number) => {
    setState(prev => ({
      ...prev,
      timeRemaining: prev.timeRemaining + (additionalMinutes * 60),
      currentTimerDuration: prev.currentTimerDuration + (additionalMinutes * 60),
    }));
  }, []);

  const initializeForTask = useCallback((task: Task, autoStart = false) => {
    cleanup();
    const durationInSeconds = task.duration * 60;
    setState({
      timeRemaining: durationInSeconds,
      isRunning: autoStart,
      isPaused: false,
      isCountingUp: false,
      startTime: autoStart ? new Date() : null,
      currentTimerDuration: durationInSeconds,
      totalTimeSpent: 0,
    });
    hasCompletedRef.current = false;
    if (autoStart) {
      lastBeepTimeRef.current = Date.now();
    }
  }, [cleanup]);

  const updateTimeSpent = useCallback(() => {
    if (!state.startTime) return 0;
    const now = Date.now();
    const startTimeMs = state.startTime.getTime();
    const spent = Math.floor((now - startTimeMs) / 1000);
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
  }, [state.isRunning, state.isPaused, cleanup]);

  // Beeping logic
  useEffect(() => {
    if (!state.isRunning || state.isPaused) return;

    // Simple beeping logic
    if (state.isCountingUp) {
      // Beep every second during overtime
      beepIntervalRef.current = setInterval(() => {
        audioManager.playTickSound();
      }, 1000);
    } else if (state.timeRemaining > 0) {
      // Beep every minute for last 5 minutes
      beepIntervalRef.current = setInterval(() => {
        const now = Date.now();
        const timeSinceLastBeep = (now - lastBeepTimeRef.current) / 1000;
        
        if (state.timeRemaining <= 300 && timeSinceLastBeep >= 60) {
          audioManager.playTickSound();
          lastBeepTimeRef.current = now;
        }
      }, 1000);
    }

    return () => {
      if (beepIntervalRef.current) {
        clearInterval(beepIntervalRef.current);
        beepIntervalRef.current = null;
      }
    };
  }, [state.isRunning, state.isPaused, state.isCountingUp, state.timeRemaining]);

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