import { useState, useEffect, useRef, useCallback } from "react";
import { audioManager } from "@/lib/audio";

interface UseTimerProps {
  initialDuration: number; // in seconds
  onComplete: () => void;
  onTick?: () => void;
}

export function useTimer({ initialDuration, onComplete, onTick }: UseTimerProps) {
  const [timeRemaining, setTimeRemaining] = useState(initialDuration);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isCountingUp, setIsCountingUp] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const onCompleteRef = useRef(onComplete);
  const onTickRef = useRef(onTick);
  const isCountingUpRef = useRef(false);

  // Keep refs in sync with props
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    onTickRef.current = onTick;
  }, [onTick]);

  useEffect(() => {
    isCountingUpRef.current = isCountingUp;
  }, [isCountingUp]);

  const start = useCallback(() => {
    setIsRunning(true);
    setIsPaused(false);
  }, []);

  const pause = useCallback(() => {
    setIsPaused(true);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const resume = useCallback(() => {
    setIsPaused(false);
  }, []);

  const reset = useCallback(() => {
    setIsRunning(false);
    setIsPaused(false);
    setIsCountingUp(false);
    setTimeRemaining(initialDuration);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, [initialDuration]);

  const extend = useCallback((additionalMinutes: number) => {
    const additionalSeconds = additionalMinutes * 60;
    setTimeRemaining(prev => {
      const newTime = prev + additionalSeconds;
      // If we were counting up (overtime) and adding time makes it positive, stop counting up
      if (isCountingUpRef.current && newTime > 0) {
        setIsCountingUp(false);
      }
      return newTime;
    });
  }, []);

  // Timer logic
  useEffect(() => {
    if (isRunning && !isPaused) {
      intervalRef.current = setInterval(() => {
        setTimeRemaining(prev => {
          if (!isCountingUpRef.current && prev > 0) {
            // Normal countdown
            const newTime = prev - 1;
            if (newTime <= 0) {
              audioManager.playCompletionSound();
              setIsCountingUp(true); // Start counting up after completion
              onCompleteRef.current(); // Only call onComplete once when transitioning
              return 0;
            }

            // Play tick sound every minute for the last 5 minutes
            if (newTime <= 300 && newTime % 60 === 0) {
              audioManager.playTickSound();
            }

            onTickRef.current?.();
            return newTime;
          } else if (isCountingUpRef.current) {
            // Count up mode (negative numbers represent overtime)
            onTickRef.current?.();
            return prev - 1; // Continue going negative
          }
          return prev;
        });
      }, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRunning, isPaused]);

  // Reset when initialDuration changes
  useEffect(() => {
    reset();
  }, [initialDuration, reset]);

  const progress = initialDuration > 0 ? timeRemaining / initialDuration : 0;

  return {
    timeRemaining,
    isRunning,
    isPaused,
    isCountingUp,
    progress,
    start,
    pause,
    resume,
    reset,
    extend,
    toggle: isPaused ? resume : pause,
  };
}
