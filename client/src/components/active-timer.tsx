import { Button } from "@/components/ui/button";
import { Pause, Play, RotateCcw, SkipForward, Plus, Minus, X, Check } from "lucide-react";
import { formatTime, formatDuration } from "@/lib/time-parser";
import { format } from "date-fns";
import { Task } from "@shared/schema";
import { useTimerContext } from "@/contexts/timer-context";
import { useEffect, useState, useRef, useCallback } from "react";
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
  const [shouldShowPlayButton, setShouldShowPlayButton] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const svgRef = useRef<SVGSVGElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  // Initialize timer when task changes (NOT when autoStart changes)
  useEffect(() => {
    if (!task) {
      // Clean up callback when no task
      timer.setOnComplete(undefined);
      return;
    }
    
    setTitleValue(task.title);
    
    timer.initializeForTask(task, false); // Always initialize without auto-start
    
    // Set completion callback
    timer.setOnComplete(() => {
      setIsShaking(true);
      onTaskComplete();
      setTimeout(() => setIsShaking(false), 500);

      // Trigger confetti with error handling
      try {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (error) {
        console.warn('Failed to trigger confetti animation:', error);
      }
    });

    setShouldShowPlayButton(true); // Show play button by default
  }, [task?.id, task?.isBreak]);

  // Handle auto-start separately (this won't reinitialize the timer)
  useEffect(() => {
    if (!task) return;

    const shouldAutoStart = task.isBreak || autoStart || task.autoStart;
    if (shouldAutoStart) {
      // Small delay to ensure timer is initialized
      setTimeout(() => {
        timer.start();
        setShouldShowPlayButton(false);
      }, 10);
    }
  }, [task?.id, task?.isBreak, autoStart, timer]);

  // Handle extension amount from modal
  useEffect(() => {
    if (extendAmount && extendAmount !== 0) {
      timer.extend(extendAmount);
    }
  }, [extendAmount]);

  // Update current time for dynamic displays
  useEffect(() => {
    if (!timer.state.startTime || timer.state.isPaused) {
      const interval = setInterval(() => {
        setCurrentTime(new Date());
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [timer.state.startTime, timer.state.isPaused]);

  // Clean up on unmount and when task changes
  useEffect(() => {
    return () => {
      timer.setOnComplete(undefined);
    };
  }, [task?.id]);

  // Handle null task state throughout the component instead of early return

  const isBreakTask = task?.isBreak || false;

  // Helper functions for time calculations with safe validation
  const safeFormatTime = (timestamp: number | null, fallback = "N/A"): string => {
    if (!timestamp) return fallback;
    try {
      if (isNaN(timestamp)) return fallback;
      return format(new Date(timestamp), 'h:mm a');
    } catch (e) {
      return fallback;
    }
  };

  const calculateEndTime = (startTime: number | null, duration: number): string => {
    if (!startTime || !duration || duration <= 0) return "N/A";
    
    try {
      const endTimeMs = startTime + (duration * 1000);
      if (isNaN(endTimeMs) || endTimeMs < 0) return "N/A";
      
      return safeFormatTime(endTimeMs);
    } catch (e) {
      return "N/A";
    }
  };

  // Timer controls
  const handleTimerStart = () => {
    timer.start();
    setShouldShowPlayButton(false);
  };

  const handleTimerPause = () => {
    timer.pause();
  };

  const handleReset = () => {
    if (!task) return;
    const timeSpent = timer.updateTimeSpent();
    if (onLogTimeSpent && timer.state.startTime) {
      onLogTimeSpent(task.id, timeSpent);
    }
    timer.reset();
    setShouldShowPlayButton(true);
  };

  const handleSkip = () => {
    if (!task) return;
    const timeSpent = timer.updateTimeSpent();
    if (onLogTimeSpent && timer.state.startTime) {
      onLogTimeSpent(task.id, timeSpent);
    }
    onSkipTask(timeSpent);
  };

  const handleDoneClick = () => {
    if (!task) return;
    const timeSpent = timer.updateTimeSpent();
    if (onLogTimeSpent) {
      onLogTimeSpent(task.id, timeSpent);
    }

    // Confetti animation with error handling
    try {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch (error) {
      console.warn('Failed to trigger confetti animation:', error);
    }

    onTaskDone(task.id, timeSpent);
  };

  // Duration editing
  const handleTimerClick = () => {
    if (!timer.state.isRunning || timer.state.isPaused) {
      setIsEditing(true);
      setEditValue((timer.state.currentTimerDuration / 60).toString());
    }
  };

  const handleEditSubmit = () => {
    if (!task) return;
    const newDuration = parseFloat(editValue);
    if (!isNaN(newDuration) && newDuration > 0) {
      if (onUpdateTaskTitle) {
        onUpdateTaskTitle(task.id, task.title, newDuration);
      }
      // Update timer duration without resetting start time if running/paused
      timer.reset(newDuration * 60);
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

  // Title editing
  const handleTitleClick = () => {
    if (!task) return;
    setIsEditingTitle(true);
    setTitleValue(task.title);
  };

  const handleTitleSubmit = () => {
    if (!task) return;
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

  // Visual calculations - show overtime duration when in overtime mode
  const displayTime = (() => {
    if (!task) {
      // No task - show placeholder
      return "--:--";
    }
    if (timer.state.timeRemaining > 0) {
      // Normal countdown mode
      return formatTime(timer.state.timeRemaining);
    } else if (timer.state.overtimeStartTime) {
      // Overtime mode - show elapsed overtime
      const overtimeDuration = timer.getOvertimeDuration();
      return `+${formatTime(overtimeDuration)}`;
    } else {
      // Timer at 0 but not in overtime yet
      return "0:00";
    }
  })();

  const timeTextColor = 'text-gray-900';
  const timerColor = '#3B82F6';

  // Circular progress calculation
  const circumference = 2 * Math.PI * 85;
  let strokeDashoffset = circumference;
  
  if (!task) {
    // No task - show full blue circle (0 offset = full circle)
    strokeDashoffset = 0;
  } else if (timer.state.currentTimerDuration > 0) {
    if (timer.state.overtimeStartTime) {
      // In overtime mode - show full completion (0 offset = full circle)
      strokeDashoffset = 0;
    } else {
      // Normal countdown mode
      const currentTimeRemaining = Math.max(timer.state.timeRemaining, 0);
      const progress = timer.state.currentTimerDuration > 0 ? (currentTimeRemaining / timer.state.currentTimerDuration) : 1;
      strokeDashoffset = circumference * (1 - Math.min(progress, 1));
    }
  }

  return (
    <div className={`bg-white rounded-xl shadow-lg border border-gray-200 p-6 mb-6 relative ${isShaking ? 'animate-pulse' : ''} ${className}`}>
      {/* Task Title with Delete Button and Time Range */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex-1">
          {!task ? (
            // No task - show placeholder
            <div>
              <h2 className="text-xl font-semibold text-gray-400">
                No active task
              </h2>
              <div className="text-xs text-gray-400 mt-1">
                Add a task to get started!
              </div>
            </div>
          ) : isEditingTitle ? (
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
                  {(() => {
                    // Different logic based on timer state
                    if (timer.state.overtimeStartTime) {
                      // In overtime mode - don't show from/to times
                      return "Overtime Mode";
                    } else if (timer.state.isRunning && !timer.state.isPaused && timer.state.startTime) {
                      // Running countdown - show start time → predicted end (static)
                      try {
                        if (!timer.state.startTime || !timer.state.currentTimerDuration || timer.state.currentTimerDuration <= 0) {
                          return safeFormatTime(timer.state.startTime);
                        }
                        const endTimeMs = timer.state.startTime + (timer.state.currentTimerDuration * 1000);
                        if (isNaN(endTimeMs) || endTimeMs < 0) {
                          return safeFormatTime(timer.state.startTime);
                        }
                        return `${safeFormatTime(timer.state.startTime)} → ${safeFormatTime(endTimeMs)}`;
                      } catch (e) {
                        return safeFormatTime(timer.state.startTime);
                      }
                    } else {
                      // Paused or not started - show current time → current + remaining (live)
                      try {
                        if (!currentTime || !timer.state.timeRemaining || timer.state.timeRemaining <= 0) {
                          return safeFormatTime(currentTime.getTime());
                        }
                        const endTimeMs = currentTime.getTime() + (timer.state.timeRemaining * 1000);
                        if (isNaN(endTimeMs) || endTimeMs < 0) {
                          return safeFormatTime(currentTime.getTime());
                        }
                        return `${safeFormatTime(currentTime.getTime())} → ${safeFormatTime(endTimeMs)}`;
                      } catch (e) {
                        return safeFormatTime(currentTime.getTime());
                      }
                    }
                  })()}
                </div>
              )}
            </div>
          )}
        </div>
        {task && (
          <Button
            onClick={() => onRemoveTask && onRemoveTask(task.id)}
            variant="ghost"
            size="sm"
            className="text-gray-400 hover:text-gray-600 hover:bg-gray-50 p-1"
            data-testid="button-remove-task"
          >
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>

      <div className="text-center">
        {/* Circular Timer with side buttons */}
        <div className="relative flex items-center justify-center mb-6">
          {/* -5 button on left - show always but disabled when no task */}
          <Button
            onClick={() => {
              if (task) timer.extend(-5);
            }}
            size="sm"
            variant="outline"
            disabled={!task}
            className={`px-1.5 py-0.5 mr-4 rounded-full text-xs transition-colors ${
              task 
                ? "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100" 
                : "bg-gray-100 border-gray-100 text-gray-300 cursor-not-allowed"
            }`}
            data-testid="button-extend-minus-5"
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
                strokeDashoffset={strokeDashoffset}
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
                  {!task ? 'ready' : isEditing ? 'minutes' : (isBreakTask ? 'break time' : 'remaining')}
                </div>
                {/* Show play button in center when needed - only if task exists */}
                {!isEditing && task && (shouldShowPlayButton || timer.state.isPaused || !timer.state.isRunning) && (
                  <div className="mt-2">
                    <Button
                      onClick={handleTimerStart}
                      size="sm"
                      className="w-8 h-8 p-0 bg-green-600 text-white rounded-full hover:bg-green-700 transition-colors"
                      data-testid="button-play-timer"
                    >
                      <Play className="w-3 h-3" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* +5 button on right - show always but disabled when no task */}
          <Button
            onClick={() => {
              if (task) timer.extend(5);
            }}
            size="sm"
            variant="outline"
            disabled={!task}
            className={`px-1.5 py-0.5 ml-4 rounded-full text-xs transition-colors ${
              task
                ? "bg-green-50 border-green-200 text-green-600 hover:bg-green-100"
                : "bg-gray-100 border-gray-100 text-gray-300 cursor-not-allowed"
            }`}
            data-testid="button-extend-plus-5"
          >
            <Plus className="w-2 h-2" />
            5
          </Button>
        </div>

        {/* Control Buttons - show always but disabled when no task */}
        <div className="flex justify-center gap-2 max-w-xs mx-auto">
          {task && isBreakTask ? (
            // Break task controls - only end break
            <Button
              onClick={() => onSkipTask()}
              className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              data-testid="button-end-break"
            >
              <SkipForward className="w-4 h-4 mr-2" />
              End Break
            </Button>
          ) : (
            // Regular task controls - reordered: Reset | Play | Done
            <>
              {/* Reset button - left */}
              <Button
                onClick={handleReset}
                variant="secondary"
                size="sm"
                disabled={!task}
                className={`px-3 py-1.5 rounded-md transition-colors text-xs ${
                  task
                    ? "bg-gray-500 text-white hover:bg-gray-600"
                    : "bg-gray-200 text-gray-400 cursor-not-allowed"
                }`}
                data-testid="button-reset"
              >
                <RotateCcw className="w-3 h-3 mr-1" />
                Reset
              </Button>

              {/* Play/Pause button - center */}
              {task && !(shouldShowPlayButton || timer.state.isPaused || !timer.state.isRunning) ? (
                <Button
                  onClick={handleTimerPause}
                  size="sm"
                  className="px-3 py-1.5 bg-secondary text-white rounded-md hover:bg-blue-700 transition-colors text-xs"
                  data-testid="button-pause"
                >
                  <Pause className="w-3 h-3 mr-1" />
                  Pause
                </Button>
              ) : (
                <Button
                  onClick={handleTimerStart}
                  size="sm"
                  disabled={!task}
                  className={`px-3 py-1.5 rounded-md transition-colors text-xs ${
                    task
                      ? "bg-green-600 text-white hover:bg-green-700"
                      : "bg-gray-200 text-gray-400 cursor-not-allowed"
                  }`}
                  data-testid="button-play"
                >
                  <Play className="w-3 h-3 mr-1" />
                  Play
                </Button>
              )}

              {/* Done button - right */}
              <Button
                onClick={handleDoneClick}
                size="sm"
                disabled={!task}
                className={`px-3 py-1.5 rounded-md transition-colors text-xs ${
                  task
                    ? "bg-blue-600 text-white hover:bg-blue-700"
                    : "bg-gray-200 text-gray-400 cursor-not-allowed"
                }`}
                data-testid="button-done"
              >
                <Check className="w-3 h-3 mr-1" />
                Done
              </Button>
            </>
          )}
        </div>

        {/* Small Later Button - less prominent - show always but disabled when no task or break task */}
        <div className="flex justify-center mt-2">
          <Button
            onClick={handleSkip}
            variant="ghost"
            size="sm"
            disabled={!task || isBreakTask}
            className={`px-2 py-1 text-xs transition-colors ${
              task && !isBreakTask
                ? "text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                : "text-gray-300 cursor-not-allowed"
            }`}
            data-testid="button-skip"
          >
            Skip for Later
          </Button>
        </div>
      </div>
    </div>
  );
}