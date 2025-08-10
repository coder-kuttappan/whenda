import { Button } from "@/components/ui/button";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { formatTime, formatDuration } from "@/lib/time-parser";
import { Task } from "@shared/schema";
import { useTimer } from "@/hooks/use-timer";
import { useEffect, useState } from "react";

interface ActiveTimerProps {
  task: Task | null;
  onTaskComplete: () => void;
  onSkipTask: () => void;
  className?: string;
}

export function ActiveTimer({ task, onTaskComplete, onSkipTask, className }: ActiveTimerProps) {
  const [isShaking, setIsShaking] = useState(false);

  const timer = useTimer({
    initialDuration: task ? task.duration * 60 : 0,
    onComplete: () => {
      setIsShaking(true);
      onTaskComplete();
      setTimeout(() => setIsShaking(false), 500);
    },
  });

  useEffect(() => {
    if (task && !timer.isRunning) {
      timer.start();
    }
  }, [task]);

  if (!task) {
    return (
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-8 mb-6 text-center">
        <div className="text-gray-500">
          <div className="text-lg font-medium mb-2">No active tasks</div>
          <div className="text-sm">Add a task to get started</div>
        </div>
      </div>
    );
  }

  const circumference = 2 * Math.PI * 85;
  const strokeDashoffset = circumference * (1 - timer.progress);

  return (
    <div className={`bg-white rounded-xl shadow-lg border border-gray-200 p-8 mb-6 relative ${isShaking ? 'animate-pulse' : ''} ${className}`}>
      <div className="text-center">
        {/* Circular Timer */}
        <div className="relative inline-block mb-6">
          <svg className="w-48 h-48 transform -rotate-90" viewBox="0 0 200 200">
            {/* Background circle */}
            <circle cx="100" cy="100" r="85" stroke="#E5E7EB" strokeWidth="8" fill="none" />
            {/* Progress circle */}
            <circle
              cx="100"
              cy="100"
              r="85"
              stroke="#2563EB"
              strokeWidth="8"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-1000 linear"
            />
          </svg>
          {/* Timer display */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="text-4xl font-bold text-gray-900">
                {formatTime(timer.timeRemaining)}
              </div>
              <div className="text-sm text-gray-500 mt-1">remaining</div>
            </div>
          </div>
        </div>

        {/* Current Task */}
        <h2 className="text-xl font-semibold text-gray-900 mb-2">{task.title}</h2>
        <div className="text-gray-600 mb-4">{formatDuration(task.duration)}</div>

        {/* Control Buttons */}
        <div className="flex justify-center gap-3">
          <Button
            onClick={timer.toggle}
            className="px-6 py-2 bg-secondary text-white rounded-lg hover:bg-green-600 transition-colors"
          >
            {timer.isPaused ? (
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
          <Button
            onClick={timer.reset}
            variant="secondary"
            className="px-6 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Reset
          </Button>
          <Button
            onClick={onSkipTask}
            variant="destructive"
            className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
          >
            <SkipForward className="w-4 h-4 mr-2" />
            Skip
          </Button>
        </div>
      </div>
    </div>
  );
}
