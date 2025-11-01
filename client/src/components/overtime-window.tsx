import { useState, useEffect, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Plus, Check, Pause, Play } from "lucide-react";
import { Task } from '@shared/schema';
import { audioManager } from '@/lib/audio';

interface OvertimeWindowProps {
  task: Task;
  plannedDuration: number; // in seconds - original planned duration for display
  accumulatedTimeSpent: number; // in seconds - accumulated time spent during countdown
  onExtend: (minutes: number, totalTimeSpent: number) => void;
  onComplete: (totalTimeSpent: number) => void;
  onPause: () => void;
  isVisible: boolean;
}

export function OvertimeWindow({ 
  task, 
  plannedDuration, 
  accumulatedTimeSpent,
  onExtend, 
  onComplete, 
  onPause,
  isVisible 
}: OvertimeWindowProps) {
  const [overtimeSeconds, setOvertimeSeconds] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const beepIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastBeepTimeRef = useRef<number>(0);

  // Start overtime timer when component becomes visible
  useEffect(() => {
    if (!isVisible) {
      cleanup();
      return;
    }

    // Reset overtime on mount
    setOvertimeSeconds(0);
    setIsPaused(false);
    lastBeepTimeRef.current = Date.now();

    // Start overtime timer
    startOvertimeTimer();

    return cleanup;
  }, [isVisible]);

  const cleanup = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (beepIntervalRef.current) {
      clearInterval(beepIntervalRef.current);
      beepIntervalRef.current = null;
    }
  };

  const startOvertimeTimer = () => {
    // Clean up any existing intervals first
    cleanup();
    
    // Count up every second - only create when not paused
    intervalRef.current = setInterval(() => {
      setOvertimeSeconds(prev => prev + 1);
    }, 1000);

    // Urgent beeping every second during overtime - only create when not paused
    beepIntervalRef.current = setInterval(() => {
      audioManager.playTickSound();
    }, 1000);
  };

  const handlePause = () => {
    setIsPaused(true);
    cleanup();
    // Don't call onPause() - handle pause internally within overtime window
  };

  const handleResume = () => {
    setIsPaused(false);
    startOvertimeTimer();
  };

  const handleExtend = (minutes: number) => {
    // Calculate total time spent (countdown + overtime) before extending
    // Validate inputs to prevent NaN
    const validAccumulatedTime = typeof accumulatedTimeSpent === 'number' && !isNaN(accumulatedTimeSpent)
      ? accumulatedTimeSpent
      : 0;
    const validOvertimeSeconds = typeof overtimeSeconds === 'number' && !isNaN(overtimeSeconds)
      ? overtimeSeconds
      : 0;

    const totalTimeSpent = (validAccumulatedTime + validOvertimeSeconds) / 60; // Convert to minutes
    onExtend(minutes, totalTimeSpent);
    // Don't cleanup here - parent will handle transition back to main timer
  };

  const handleComplete = () => {
    // accumulatedTimeSpent is the time spent during countdown
    // overtimeSeconds is additional time spent in this overtime window
    // Validate inputs to prevent NaN
    const validAccumulatedTime = typeof accumulatedTimeSpent === 'number' && !isNaN(accumulatedTimeSpent)
      ? accumulatedTimeSpent
      : 0;
    const validOvertimeSeconds = typeof overtimeSeconds === 'number' && !isNaN(overtimeSeconds)
      ? overtimeSeconds
      : 0;

    const totalTimeSpent = (validAccumulatedTime + validOvertimeSeconds) / 60; // Convert to minutes
    cleanup();
    onComplete(totalTimeSpent);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatPlannedTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    return `${mins}:00`;
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-8 text-center space-y-6 max-w-sm mx-auto">
        
        {/* Task Title */}
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-gray-900">{task.title}</h2>
          <p className="text-sm text-gray-600">
            Planned: {formatPlannedTime(plannedDuration)}
          </p>
        </div>

        {/* Overtime Counter */}
        <div className="space-y-3">
          <div className="text-5xl font-mono font-bold text-red-500">
            +{formatTime(overtimeSeconds)}
          </div>
          <p className="text-base text-gray-600 dark:text-gray-400 font-medium">
            {isPaused ? "Overtime - PAUSED" : "Overtime Mode"}
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-col items-center gap-4">
          
          {/* Pause/Resume */}
          <Button
            onClick={isPaused ? handleResume : handlePause}
            variant="outline"
            size="default"
            className="w-28 h-10"
            data-testid="button-pause-resume-overtime"
          >
            {isPaused ? (
              <>
                <Play className="w-4 h-4 mr-2" />
                Resume
              </>
            ) : (
              <>
                <Pause className="w-4 h-4 mr-2" />
                Pause
              </>
            )}
          </Button>

          {/* Extend Options */}
          <div className="flex gap-2">
            <Button
              onClick={() => handleExtend(5)}
              variant="outline"
              size="sm"
              data-testid="button-extend-5"
            >
              +5
            </Button>
            <Button
              onClick={() => handleExtend(10)}
              variant="outline"
              size="sm"
              data-testid="button-extend-10"
            >
              +10
            </Button>
            <Button
              onClick={() => handleExtend(15)}
              variant="outline"
              size="sm"
              data-testid="button-extend-15"
            >
              +15
            </Button>
          </div>

          {/* Complete Task */}
          <Button
            onClick={handleComplete}
            size="default"
            className="w-28 h-10 bg-green-600 hover:bg-green-700"
            data-testid="button-complete-overtime"
          >
            <Check className="w-4 h-4 mr-2" />
            Done
          </Button>
        </div>

      </div>
    </div>
  );
}