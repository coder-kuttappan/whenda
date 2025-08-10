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
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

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
    setTimeRemaining(initialDuration);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, [initialDuration]);

  const extend = useCallback((additionalMinutes: number) => {
    setTimeRemaining(prev => prev + (additionalMinutes * 60));
  }, []);

  // Timer logic
  useEffect(() => {
    if (isRunning && !isPaused && timeRemaining > 0) {
      intervalRef.current = setInterval(() => {
        setTimeRemaining(prev => {
          const newTime = prev - 1;
          if (newTime <= 0) {
            setIsRunning(false);
            audioManager.playCompletionSound();
            onComplete();
            return 0;
          }
          
          // Play tick sound every minute for the last 5 minutes
          if (newTime <= 300 && newTime % 60 === 0) {
            audioManager.playTickSound();
          }
          
          onTick?.();
          return newTime;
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
  }, [isRunning, isPaused, timeRemaining, onComplete, onTick]);

  // Reset when initialDuration changes
  useEffect(() => {
    reset();
  }, [initialDuration, reset]);

  const progress = initialDuration > 0 ? (initialDuration - timeRemaining) / initialDuration : 0;

  return {
    timeRemaining,
    isRunning,
    isPaused,
    progress,
    start,
    pause,
    resume,
    reset,
    extend,
    toggle: isPaused ? resume : pause,
  };
}
