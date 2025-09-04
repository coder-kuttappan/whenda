import { Button } from "@/components/ui/button";
import { Pause, Play, RotateCcw, SkipForward, Plus, Minus, X, Check } from "lucide-react";
import { formatTime, formatDuration } from "@/lib/time-parser";
import { format } from "date-fns";
import { Task } from "@shared/schema";
import { useTimerContext } from "@/contexts/timer-context";
import { useEffect, useState, useRef } from "react";
import confetti from "canvas-confetti";

interface ActiveTimerProps {
  task: Task | null;
  onTaskComplete: () => void;
  onTaskDone: (taskId: string, timeSpent: number) => void;
  onSkipTask: (timeSpent?: number) => void;
  onRemoveTask?: (taskId: string) => void;
  onUpdateTaskTitle?: (taskId: string, title: string, duration?: number) => void;
  onLogTimeSpent?: (taskId: string, timeSpent: number) => void;
  extendAmount?: number;
  className?: string;
  autoStart?: boolean;
}

export function ActiveTimer({ 
  task, 
  onTaskComplete, 
  onTaskDone, 
  onSkipTask, 
  onRemoveTask, 
  onUpdateTaskTitle, 
  onLogTimeSpent, 
  extendAmount, 
  className, 
  autoStart 
}: ActiveTimerProps) {
  const timer = useTimerContext();
  
  // UI state (non-timer related)
  const [isShaking, setIsShaking] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState("");
  const svgRef = useRef<SVGSVGElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  // Initialize timer when task changes
  useEffect(() => {
    if (!task) return;
    
    const shouldAutoStart = Boolean(autoStart || task.autoStart);
    timer.initializeForTask(task, shouldAutoStart);
    
    // Set completion callback
    timer.setOnComplete(() => {
      setIsShaking(true);
      onTaskComplete();
      setTimeout(() => setIsShaking(false), 500);
      
      // Trigger confetti
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
    });
  }, [task, autoStart, timer, onTaskComplete]);

  // Handle extension amount from modal
  useEffect(() => {
    if (extendAmount && extendAmount !== 0) {
      timer.extend(extendAmount);
    }
  }, [extendAmount, timer]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      timer.setOnComplete(undefined);
    };
  }, [timer]);

  if (!task) {
    return (
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-8 text-center">
        <p className="text-gray-500">No active task. Add a task to get started!</p>
      </div>
    );
  }

  const isBreakTask = task.isBreak || false;

  // Helper functions for time calculations with safe validation
  const safeFormatTime = (date: Date | null, fallback = "N/A"): string => {
    if (!date) return fallback;
    try {
      if (isNaN(date.getTime())) return fallback;
      return format(date, 'h:mm a');
    } catch (e) {
      return fallback;
    }
  };

  const calculateEndTime = (startTime: Date | null, duration: number): string => {
    if (!startTime || !duration || duration <= 0) return "N/A";
    
    try {
      const endTimeMs = startTime.getTime() + (duration * 1000);
      if (isNaN(endTimeMs) || endTimeMs < 0) return "N/A";
      
      const endTime = new Date(endTimeMs);
      if (isNaN(endTime.getTime())) return "N/A";
      
      return safeFormatTime(endTime);
    } catch (e) {
      return "N/A";
    }
  };

  // Calculate time range display
  const getTimeRangeDisplay = (): string => {
    if (timer.state.startTime) {
      // Has been started: show actual start time → estimated end time
      const startDisplay = safeFormatTime(timer.state.startTime);
      const endDisplay = calculateEndTime(timer.state.startTime, timer.state.currentTimerDuration);
      return endDisplay !== "N/A" ? `${startDisplay} → ${endDisplay}` : startDisplay;
    } else {
      // Never started: show current time → current time + remaining duration
      const currentDisplay = safeFormatTime(timer.state.currentTime);
      const endDisplay = calculateEndTime(timer.state.currentTime, timer.state.timeRemaining);
      return endDisplay !== "N/A" ? `${currentDisplay} → ${endDisplay}` : currentDisplay;
    }
  };

  // Handle timer controls
  const handlePlay = () => {
    timer.start();
  };

  const handlePause = () => {
    timer.pause();
    timer.updateTimeSpent();
  };

  const handleReset = () => {
    const timeSpent = timer.updateTimeSpent();
    if (onLogTimeSpent && timer.state.startTime) {
      onLogTimeSpent(task.id, timeSpent);
    }
    timer.reset();
  };

  const handleSkip = () => {
    const timeSpent = timer.updateTimeSpent();
    if (onLogTimeSpent && timer.state.startTime) {
      onLogTimeSpent(task.id, timeSpent);
    }
    onSkipTask(timeSpent);
  };

  const handleDone = () => {
    const timeSpent = timer.updateTimeSpent();
    if (onLogTimeSpent) {
      onLogTimeSpent(task.id, timeSpent);
    }
    onTaskDone(task.id, timeSpent);
  };

  // Handle duration editing
  const handleDurationChange = (newDuration: number) => {
    if (onUpdateTaskTitle) {
      onUpdateTaskTitle(task.id, task.title, newDuration);
    }
    timer.reset(newDuration * 60);
  };

  const handleEditStart = () => {
    setIsEditing(true);
    setEditValue(formatDuration(task.duration));
  };

  const handleEditSubmit = () => {
    const newDuration = parseFloat(editValue);
    if (!isNaN(newDuration) && newDuration > 0) {
      handleDurationChange(newDuration);
    }
    setIsEditing(false);
  };

  const handleEditKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleEditSubmit();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
    }
  };

  // Handle title editing
  const handleTitleClick = () => {
    setIsEditingTitle(true);
    setTitleValue(task.title);
  };

  const handleTitleSubmit = () => {
    if (onUpdateTaskTitle && titleValue.trim() !== task.title) {
      onUpdateTaskTitle(task.id, titleValue.trim());
    }
    setIsEditingTitle(false);
  };

  const handleTitleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleTitleSubmit();
    } else if (e.key === 'Escape') {
      setIsEditingTitle(false);
    }
  };

  // Timer display logic
  const getTimerDisplay = () => {
    if (timer.state.timeRemaining > 0) {
      return formatTime(timer.state.timeRemaining);
    } else if (timer.state.isCountingUp) {
      const overtimeSeconds = Math.abs(timer.state.timeRemaining);
      return `+${formatTime(overtimeSeconds)}`;
    } else {
      return "0:00";
    }
  };

  const getPlayButtonState = () => {
    if (!timer.state.isRunning) return 'play';
    if (timer.state.isPaused) return 'play';
    return 'pause';
  };

  // Circular progress calculation
  const progress = timer.state.currentTimerDuration > 0 
    ? Math.max(0, Math.min(1, timer.state.timeRemaining / timer.state.currentTimerDuration))
    : 0;

  const circumference = 2 * Math.PI * 45; // radius = 45
  const strokeDasharray = circumference;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className={`bg-white rounded-xl shadow-lg border border-gray-200 p-6 mb-6 relative ${isShaking ? 'animate-pulse' : ''} ${className}`}>
      {/* Task Title with Delete Button and Time Range */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex-1">
          {isEditingTitle ? (
            <input
              ref={titleInputRef}
              type="text"
              value={titleValue}
              onChange={(e) => setTitleValue(e.target.value)}
              onKeyDown={handleTitleKeyPress}
              onBlur={handleTitleSubmit}
              className="text-xl font-semibold text-gray-900 bg-transparent border-b border-gray-300 outline-none flex-1 mr-2"
              autoFocus
            />
          ) : (
            <div>
              <h2 
                className="text-xl font-semibold text-gray-900 cursor-pointer hover:text-blue-600 transition-colors"
                onClick={handleTitleClick}
              >
                {task.title}
              </h2>
              {!isBreakTask && (
                <div className="text-xs text-gray-500 mt-1">
                  {getTimeRangeDisplay()}
                </div>
              )}
            </div>
          )}
        </div>
        <Button
          onClick={() => onRemoveTask && onRemoveTask(task.id)}
          variant="ghost"
          size="sm"
          className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1"
        >
          <X className="w-4 h-4" />
        </Button>
      </div>

      <div className="text-center">
        {/* Circular Timer with side buttons */}
        <div className="flex items-center justify-center gap-4 mb-6">
          {/* Left side - extend buttons */}
          <div className="flex flex-col gap-2">
            <Button
              onClick={() => timer.extend(-5)}
              variant="outline"
              size="sm"
              className="w-12 h-12 rounded-full p-0 text-orange-600 border-orange-200 hover:bg-orange-50"
            >
              <Minus className="w-4 h-4" />
            </Button>
            <span className="text-xs text-gray-500 text-center">-5m</span>
          </div>

          {/* Center - circular timer */}
          <div className="relative">
            <svg ref={svgRef} width="200" height="200" className="transform -rotate-90">
              {/* Background circle */}
              <circle
                cx="100"
                cy="100"
                r="45"
                stroke="rgb(229, 231, 235)"
                strokeWidth="8"
                fill="none"
              />
              {/* Progress circle - only show during countdown, not overtime */}
              {timer.state.timeRemaining > 0 && (
                <circle
                  cx="100"
                  cy="100"
                  r="45"
                  stroke="rgb(59, 130, 246)"
                  strokeWidth="8"
                  fill="none"
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  className="transition-all duration-1000 ease-linear"
                />
              )}
            </svg>
            
            {/* Timer display in center */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <div className="text-3xl font-bold text-gray-900 mb-1">
                  {getTimerDisplay()}
                </div>
                
                {/* Duration display - editable */}
                <div className="text-sm text-gray-500">
                  {isEditing ? (
                    <input
                      ref={inputRef}
                      type="text"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={handleEditKeyPress}
                      onBlur={handleEditSubmit}
                      className="w-16 text-center border-b border-gray-300 outline-none bg-transparent"
                      autoFocus
                    />
                  ) : (
                    <span 
                      className="cursor-pointer hover:text-blue-600"
                      onClick={handleEditStart}
                    >
                      {formatDuration(task.duration)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right side - extend buttons */}
          <div className="flex flex-col gap-2">
            <Button
              onClick={() => timer.extend(5)}
              variant="outline"
              size="sm"
              className="w-12 h-12 rounded-full p-0 text-green-600 border-green-200 hover:bg-green-50"
            >
              <Plus className="w-4 h-4" />
            </Button>
            <span className="text-xs text-gray-500 text-center">+5m</span>
          </div>
        </div>

        {/* Control buttons */}
        <div className="flex justify-center gap-3 mb-4">
          <Button
            onClick={getPlayButtonState() === 'play' ? handlePlay : handlePause}
            className="w-16 h-16 rounded-full p-0 bg-blue-500 hover:bg-blue-600 text-white"
          >
            {getPlayButtonState() === 'play' ? (
              <Play className="w-6 h-6 ml-1" />
            ) : (
              <Pause className="w-6 h-6" />
            )}
          </Button>

          <Button
            onClick={handleReset}
            variant="outline"
            className="w-16 h-16 rounded-full p-0 text-gray-600 border-gray-300 hover:bg-gray-50"
          >
            <RotateCcw className="w-6 h-6" />
          </Button>
        </div>

        {/* Action buttons */}
        <div className="flex justify-center gap-3">
          <Button
            onClick={handleSkip}
            variant="outline"
            className="flex-1 max-w-32 text-orange-600 border-orange-300 hover:bg-orange-50"
          >
            <SkipForward className="w-4 h-4 mr-2" />
            Skip
          </Button>

          <Button
            onClick={handleDone}
            className="flex-1 max-w-32 bg-green-600 hover:bg-green-700 text-white"
          >
            <Check className="w-4 h-4 mr-2" />
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}