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

  // Initialize timer when task changes
  useEffect(() => {
    if (!task) return;
    
    setTitleValue(task.title);
    
    const shouldAutoStart = task.isBreak || autoStart || task.autoStart;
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

    if (shouldAutoStart) {
      setShouldShowPlayButton(false);
    } else {
      setTimeout(() => {
        setShouldShowPlayButton(true);
      }, 50);
    }
  }, [task?.id, task?.isBreak, autoStart]);

  // Handle autoStart flag changes
  useEffect(() => {
    if (task && autoStart && !task.isBreak) {
      timer.start();
      setShouldShowPlayButton(false);
    }
  }, [autoStart, task]);

  // Handle extension amount from modal
  useEffect(() => {
    if (extendAmount && extendAmount !== 0) {
      timer.extend(extendAmount);
    }
  }, [extendAmount]);

  // Update current time for dynamic displays
  useEffect(() => {
    if (!timer.state.startTime) {
      const interval = setInterval(() => {
        setCurrentTime(new Date());
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [timer.state.startTime]);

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

  // Timer controls
  const handleTimerStart = () => {
    timer.start();
    setShouldShowPlayButton(false);
  };

  const handleTimerPause = () => {
    timer.pause();
  };

  const handleReset = () => {
    const timeSpent = timer.updateTimeSpent();
    if (onLogTimeSpent && timer.state.startTime) {
      onLogTimeSpent(task.id, timeSpent);
    }
    timer.reset();
    setShouldShowPlayButton(true);
  };

  const handleSkip = () => {
    const timeSpent = timer.updateTimeSpent();
    if (onLogTimeSpent && timer.state.startTime) {
      onLogTimeSpent(task.id, timeSpent);
    }
    onSkipTask(timeSpent);
  };

  const handleDoneClick = () => {
    const timeSpent = timer.updateTimeSpent();
    if (onLogTimeSpent) {
      onLogTimeSpent(task.id, timeSpent);
    }
    
    // Confetti animation
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 }
    });
    
    onTaskDone(task.id, timeSpent);
  };

  // Duration editing
  const handleTimerClick = () => {
    if (!timer.state.isRunning) {
      setIsEditing(true);
      setEditValue((timer.state.currentTimerDuration / 60).toString());
    }
  };

  const handleEditSubmit = () => {
    const newDuration = parseFloat(editValue);
    if (!isNaN(newDuration) && newDuration > 0) {
      if (onUpdateTaskTitle) {
        onUpdateTaskTitle(task.id, task.title, newDuration);
      }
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

  // Visual calculations
  const displayTime = timer.state.timeRemaining > 0 ? 
    formatTime(timer.state.timeRemaining) : 
    (timer.state.isCountingUp ? `+${formatTime(Math.abs(timer.state.timeRemaining))}` : "0:00");

  const timeTextColor = timer.state.isCountingUp ? 'text-red-600' : 'text-gray-900';
  const timerColor = timer.state.isCountingUp ? '#DC2626' : '#3B82F6';

  // Circular progress calculation
  const circumference = 2 * Math.PI * 85;
  let strokeDashoffset = circumference;
  
  if (!timer.state.isCountingUp && timer.state.currentTimerDuration > 0) {
    const currentTimeRemaining = Math.max(timer.state.timeRemaining, 0);
    const progress = timer.state.currentTimerDuration > 0 ? (currentTimeRemaining / timer.state.currentTimerDuration) : 1;
    strokeDashoffset = circumference * (1 - Math.min(progress, 1));
  }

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
                  {timer.state.startTime ? (
                    // Has been started: show actual start time → estimated end time
                    (() => {
                      try {
                        if (!timer.state.startTime || !timer.state.currentTimerDuration || timer.state.currentTimerDuration <= 0) {
                          return safeFormatTime(timer.state.startTime);
                        }
                        const endTimeMs = timer.state.startTime.getTime() + (timer.state.currentTimerDuration * 1000);
                        if (isNaN(endTimeMs) || endTimeMs < 0) {
                          return safeFormatTime(timer.state.startTime);
                        }
                        const endTime = new Date(endTimeMs);
                        if (isNaN(endTime.getTime())) {
                          return safeFormatTime(timer.state.startTime);
                        }
                        return `${safeFormatTime(timer.state.startTime)} → ${safeFormatTime(endTime)}`;
                      } catch (e) {
                        return safeFormatTime(timer.state.startTime);
                      }
                    })()
                  ) : (
                    // Never started: show current time → current time + remaining duration
                    (() => {
                      try {
                        if (!currentTime || !timer.state.timeRemaining || timer.state.timeRemaining <= 0) {
                          return safeFormatTime(currentTime);
                        }
                        const endTimeMs = currentTime.getTime() + (timer.state.timeRemaining * 1000);
                        if (isNaN(endTimeMs) || endTimeMs < 0) {
                          return safeFormatTime(currentTime);
                        }
                        const endTime = new Date(endTimeMs);
                        if (isNaN(endTime.getTime())) {
                          return safeFormatTime(currentTime);
                        }
                        return `${safeFormatTime(currentTime)} → ${safeFormatTime(endTime)}`;
                      } catch (e) {
                        return safeFormatTime(currentTime);
                      }
                    })()
                  )}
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
        <div className="relative flex items-center justify-center mb-6">
          {/* -5 button on left */}
          <Button
            onClick={() => {
              timer.extend(-5);
            }}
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
                strokeDashoffset={timer.state.isCountingUp ? 0 : strokeDashoffset}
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
                  {isEditing ? 'minutes' : (timer.state.isCountingUp ? 'overtime' : (isBreakTask ? 'break time' : 'remaining'))}
                </div>
                {/* Show play button in center when needed */}
                {!isEditing && (shouldShowPlayButton || timer.state.isPaused || !timer.state.isRunning) && (
                  <div className="mt-2">
                    <Button
                      onClick={handleTimerStart}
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
            onClick={() => {
              timer.extend(5);
            }}
            size="sm"
            variant="outline"
            className="px-1.5 py-0.5 ml-4 bg-green-50 border-green-200 text-green-600 hover:bg-green-100 transition-colors rounded-full text-xs"
          >
            <Plus className="w-2 h-2" />
            5
          </Button>
        </div>

        {/* Control Buttons - different for break tasks */}
        <div className="flex justify-center gap-2 max-w-xs mx-auto">
          {isBreakTask ? (
            // Break task controls - only end break
            <Button
              onClick={() => onSkipTask()}
              className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              <SkipForward className="w-4 h-4 mr-2" />
              End Break
            </Button>
          ) : (
            // Regular task controls
            <>
              {(shouldShowPlayButton || timer.state.isPaused || !timer.state.isRunning) ? (
                <Button
                  onClick={handleTimerStart}
                  size="sm"
                  className="px-3 py-1.5 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-xs"
                >
                  <Play className="w-3 h-3 mr-1" />
                  Play
                </Button>
              ) : (
                <Button
                  onClick={handleTimerPause}
                  size="sm"
                  className="px-3 py-1.5 bg-secondary text-white rounded-md hover:bg-blue-700 transition-colors text-xs"
                >
                  <Pause className="w-3 h-3 mr-1" />
                  Pause
                </Button>
              )}
              <Button
                onClick={handleReset}
                variant="secondary"
                size="sm"
                className="px-3 py-1.5 bg-gray-500 text-white rounded-md hover:bg-gray-600 transition-colors text-xs"
              >
                <RotateCcw className="w-3 h-3 mr-1" />
                Reset
              </Button>
              <Button
                onClick={handleDoneClick}
                size="sm"
                className="px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-xs"
              >
                <Check className="w-3 h-3 mr-1" />
                Done
              </Button>
            </>
          )}
        </div>

        {/* Small Later Button - less prominent */}
        {!isBreakTask && (
          <div className="flex justify-center mt-2">
            <Button
              onClick={handleSkip}
              variant="ghost"
              size="sm"
              className="px-2 py-1 text-xs text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            >
              Skip for Later
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}