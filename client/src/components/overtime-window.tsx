import { useState, useEffect, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Plus, Check, Pause, Play } from "lucide-react";
import { Task } from '@shared/schema';
import { audioManager } from '@/lib/audio';

interface OvertimeWindowProps {
  task: Task;
  plannedDuration: number; // in seconds
  onExtend: (minutes: number) => void;
  onComplete: (totalTimeSpent: number) => void;
  onPause: () => void;
  isVisible: boolean;
}

export function OvertimeWindow({ 
  task, 
  plannedDuration, 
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
    // Count up every second
    intervalRef.current = setInterval(() => {
      if (!isPaused) {
        setOvertimeSeconds(prev => prev + 1);
      }
    }, 1000);

    // Urgent beeping every second during overtime
    beepIntervalRef.current = setInterval(() => {
      if (!isPaused) {
        audioManager.playTickSound();
      }
    }, 1000);
  };

  const handlePause = () => {
    setIsPaused(true);
    cleanup();
    onPause();
  };

  const handleResume = () => {
    setIsPaused(false);
    startOvertimeTimer();
  };

  const handleExtend = (minutes: number) => {
    onExtend(minutes);
    // Don't cleanup here - parent will handle transition back to main timer
  };

  const handleComplete = () => {
    const totalTimeSpent = (plannedDuration + overtimeSeconds) / 60; // Convert to minutes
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
    <div className="fixed inset-0 bg-background z-50 flex flex-col items-center justify-center p-6">
      <div className="text-center space-y-8 max-w-md mx-auto">
        
        {/* Task Title */}
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-gray-900">{task.title}</h1>
          <p className="text-gray-600">
            Planned: {formatPlannedTime(plannedDuration)}
          </p>
        </div>

        {/* Overtime Counter */}
        <div className="space-y-4">
          <div className="text-6xl font-mono font-bold text-red-500">
            +{formatTime(overtimeSeconds)}
          </div>
          <p className="text-lg text-red-600 font-medium">
            Overtime Mode
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-col items-center gap-4">
          
          {/* Pause/Resume */}
          <Button
            onClick={isPaused ? handleResume : handlePause}
            variant="outline"
            size="lg"
            className="w-32"
            data-testid="button-pause-resume-overtime"
          >
            {isPaused ? (
              <>
                <Play className="w-5 h-5 mr-2" />
                Resume
              </>
            ) : (
              <>
                <Pause className="w-5 h-5 mr-2" />
                Pause
              </>
            )}
          </Button>

          {/* Extend Options */}
          <div className="flex gap-3">
            <Button
              onClick={() => handleExtend(5)}
              variant="outline"
              size="lg"
              data-testid="button-extend-5"
            >
              <Plus className="w-4 h-4 mr-1" />
              +5min
            </Button>
            <Button
              onClick={() => handleExtend(10)}
              variant="outline"
              size="lg"
              data-testid="button-extend-10"
            >
              <Plus className="w-4 h-4 mr-1" />
              +10min
            </Button>
            <Button
              onClick={() => handleExtend(15)}
              variant="outline"
              size="lg"
              data-testid="button-extend-15"
            >
              <Plus className="w-4 h-4 mr-1" />
              +15min
            </Button>
          </div>

          {/* Complete Task */}
          <Button
            onClick={handleComplete}
            size="lg"
            className="w-32 bg-green-600 hover:bg-green-700"
            data-testid="button-complete-overtime"
          >
            <Check className="w-5 h-5 mr-2" />
            Done
          </Button>
        </div>

      </div>
    </div>
  );
}