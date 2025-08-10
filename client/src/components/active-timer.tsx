import { Button } from "@/components/ui/button";
import { Pause, Play, RotateCcw, SkipForward, Plus, Minus, X } from "lucide-react";
import { formatTime, formatDuration } from "@/lib/time-parser";
import { Task } from "@shared/schema";
import { useTimer } from "@/hooks/use-timer";
import { useEffect, useState, useRef, useCallback } from "react";

interface ActiveTimerProps {
  task: Task | null;
  onTaskComplete: () => void;
  onSkipTask: () => void;
  onRemoveTask?: (taskId: string) => void;
  extendAmount?: number;
  className?: string;
}

export function ActiveTimer({ task, onTaskComplete, onSkipTask, onRemoveTask, extendAmount, className }: ActiveTimerProps) {
  const [isShaking, setIsShaking] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const svgRef = useRef<SVGSVGElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const timer = useTimer({
    initialDuration: task ? task.duration * 60 : 0,
    onComplete: () => {
      setIsShaking(true);
      onTaskComplete();
      setTimeout(() => setIsShaking(false), 500);
    },
  });

  useEffect(() => {
    if (task) {
      timer.reset();
      // Don't auto-start, let user click play
    }
  }, [task?.id]);

  // Handle extend amount from transition modal
  useEffect(() => {
    if (extendAmount && extendAmount !== 0) {
      timer.extend(extendAmount);
    }
  }, [extendAmount, timer]);

  // Handle timer editing
  const handleTimerClick = () => {
    if (!isEditing) {
      setIsEditing(true);
      setEditValue(Math.floor(timer.timeRemaining / 60).toString());
      timer.pause();
    }
  };

  // Effect to select all text when editing starts
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleEditSubmit = () => {
    const minutes = parseInt(editValue);
    if (!isNaN(minutes) && minutes >= 0) {
      // Reset timer to exact minutes entered
      timer.reset();
      if (task) {
        const originalDuration = task.duration;
        const difference = minutes - originalDuration;
        timer.extend(difference);
        timer.start();
      }
    }
    setIsEditing(false);
  };

  const handleEditKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleEditSubmit();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
      timer.resume();
    }
  };

  const formatTimeDisplay = (timeInSeconds: number, isCountingUp: boolean = false) => {
    if (isCountingUp && timeInSeconds <= 0) {
      // Show positive count-up time with + prefix
      const absSeconds = Math.abs(timeInSeconds);
      const minutes = Math.floor(absSeconds / 60);
      const seconds = absSeconds % 60;
      return `+${minutes}:${seconds.toString().padStart(2, '0')}`;
    } else {
      // Normal countdown or positive time
      return formatTime(timeInSeconds);
    }
  };

  const isBreakTask = task?.isBreak || false;
  const timerColor = isBreakTask ? "#10B981" : "#2563EB"; // Green for breaks, blue for tasks
  const displayTime = formatTimeDisplay(timer.timeRemaining, timer.isCountingUp);
  const timeTextColor = timer.isCountingUp ? "text-orange-600" : (isBreakTask ? "text-green-900" : "text-gray-900");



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
  // Calculate progress based on time remaining vs initial duration
  const progress = task ? (timer.timeRemaining / (task.duration * 60)) : 0;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className={`bg-white rounded-xl shadow-lg border border-gray-200 p-8 mb-6 relative ${isShaking ? 'animate-pulse' : ''} ${className}`}>
      <div className="text-center">
        {/* Circular Timer with side buttons */}
        <div className="relative flex items-center justify-center mb-6">
          {/* -5 button on left */}
          <Button
            onClick={() => timer.extend(-5)}
            size="sm"
            variant="outline"
            className="px-1.5 py-0.5 mr-4 bg-red-50 border-red-200 text-red-600 hover:bg-red-100 transition-colors rounded-full text-xs"
          >
            <Minus className="w-2 h-2" />
            5
          </Button>

          {/* Timer circle */}
          <div className="relative inline-block">
            <svg 
              ref={svgRef}
              className="w-48 h-48 transform -rotate-90" 
              viewBox="0 0 200 200"
            >
              {/* Background circle */}
              <circle cx="100" cy="100" r="85" stroke="#E5E7EB" strokeWidth="8" fill="none" />
              {/* Progress circle */}
              <circle
                cx="100"
                cy="100"
                r="85"
                stroke={timerColor}
                strokeWidth="8"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={timer.isCountingUp ? 0 : strokeDashoffset}
                className="transition-all duration-1000 linear"
              />
            </svg>
            {/* Timer display - editable */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                {isEditing ? (
                  <input
                    ref={inputRef}
                    type="number"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={handleEditKeyPress}
                    onBlur={handleEditSubmit}
                    onFocus={(e) => e.target.select()}
                    className="text-4xl font-bold text-gray-900 bg-transparent border-none outline-none text-center w-20"
                    autoFocus
                    min="0"
                  />
                ) : (
                  <div 
                    className={`text-4xl font-bold ${timeTextColor} cursor-pointer hover:text-blue-600 transition-colors`}
                    onClick={handleTimerClick}
                  >
                    {displayTime}
                  </div>
                )}
                <div className="text-sm text-gray-500 mt-1">
                  {isEditing ? 'minutes' : (timer.isCountingUp ? 'overtime' : (isBreakTask ? 'break time' : 'remaining'))}
                </div>
                {/* Play button when timer is paused or not running */}
                {!isEditing && (timer.isPaused || !timer.isRunning) && (
                  <div className="mt-2">
                    <Button
                      onClick={timer.start}
                      size="sm"
                      className="w-8 h-8 p-0 bg-green-600 text-white rounded-full hover:bg-green-700 transition-colors"
                    >
                      <Play className="w-3 h-3" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* +5 button on right */}
          <Button
            onClick={() => timer.extend(5)}
            size="sm"
            variant="outline"
            className="px-1.5 py-0.5 ml-4 bg-green-50 border-green-200 text-green-600 hover:bg-green-100 transition-colors rounded-full text-xs"
          >
            <Plus className="w-2 h-2" />
            5
          </Button>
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
            Later
          </Button>
          <Button
            onClick={() => onRemoveTask && onRemoveTask(task.id)}
            variant="outline"
            className="px-6 py-2 border-red-300 text-red-600 hover:bg-red-50 transition-colors"
          >
            <X className="w-4 h-4 mr-2" />
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
}
