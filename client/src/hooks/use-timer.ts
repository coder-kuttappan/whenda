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
    console.log(`Timer extend: adding ${additionalMinutes} minutes (${additionalSeconds} seconds)`);
    console.log(`Before extend: timeRemaining=${timeRemaining}, isCountingUp=${isCountingUp}`);
    
    setTimeRemaining(prev => {
      const newTimeRemaining = prev + additionalSeconds;
      console.log(`After calculation: prev=${prev}, new=${newTimeRemaining}`);
      
      // If we were in overtime (counting up) and now have positive time, exit counting up mode
      if (isCountingUp && newTimeRemaining > 0) {
        console.log('Exiting counting up mode');
        setIsCountingUp(false);
      }
      return newTimeRemaining;
    });
  }, [isCountingUp, timeRemaining]);

  // Timer logic
  useEffect(() => {
    if (isRunning && !isPaused) {
      intervalRef.current = setInterval(() => {
        setTimeRemaining(prev => {
          if (!isCountingUp && prev > 0) {
            // Normal countdown
            const newTime = prev - 1;
            if (newTime <= 0) {
              audioManager.playCompletionSound();
              setIsCountingUp(true); // Start counting up after completion
              onComplete(); // Only call onComplete once when transitioning
              return 0;
            }
            
            // Play tick sound every minute for the last 5 minutes
            if (newTime <= 300 && newTime % 60 === 0) {
              audioManager.playTickSound();
            }
            
            onTick?.();
            return newTime;
          } else if (isCountingUp) {
            // Count up mode (negative numbers represent overtime)
            onTick?.();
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
  }, [isRunning, isPaused, isCountingUp, onComplete, onTick]);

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
