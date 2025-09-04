import { Button } from "@/components/ui/button";
import { Pause, Play, RotateCcw, SkipForward, Plus, Minus, X, Check } from "lucide-react";
import { formatTime, formatDuration } from "@/lib/time-parser";
import { format } from "date-fns";
import { Task } from "@shared/schema";
import { useTimer } from "@/hooks/use-timer";
import { useEffect, useState, useRef, useCallback } from "react";
import confetti from "canvas-confetti";
import { audioManager } from "@/lib/audio";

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
  onTimerStateChange?: (timeRemaining: number, isRunning: boolean, startTime: Date | null, currentTimerDuration?: number, currentTime?: Date) => void;
}

export function ActiveTimer({ task, onTaskComplete, onTaskDone, onSkipTask, onRemoveTask, onUpdateTaskTitle, onLogTimeSpent, extendAmount, className, autoStart, onTimerStateChange }: ActiveTimerProps) {
  const [isShaking, setIsShaking] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState("");
  const svgRef = useRef<SVGSVGElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const timer = useTimer({
    initialDuration: task ? task.duration * 60 : 0,
    onComplete: () => {
      setIsShaking(true);
      onTaskComplete();
      setTimeout(() => setIsShaking(false), 500);
    },
  });

  // Reset timer and show play button when task changes or duration is manually changed
  const [shouldShowPlayButton, setShouldShowPlayButton] = useState(false);
  const [currentTimerDuration, setCurrentTimerDuration] = useState(0);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [totalTimeSpent, setTotalTimeSpent] = useState(0);
  const [lastBeepTime, setLastBeepTime] = useState(0);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Single effect to handle task changes and auto-start logic
  useEffect(() => {
    if (!task) return;

    // Reset task state first
    setTitleValue(task.title);
    const initialDuration = task.duration * 60;
    setCurrentTimerDuration(initialDuration);
    timer.reset();
    
    // Reset time tracking for new task - start fresh for this session
    setTotalTimeSpent(0);
    setStartTime(null);

    // Determine if this task should auto-start
    const shouldAutoStart = task.isBreak || autoStart || task.autoStart;
    console.log('Task changed:', task.title, 'shouldAutoStart:', shouldAutoStart, 'isBreak:', task.isBreak, 'autoStart:', autoStart, 'task.autoStart:', task.autoStart);

    if (shouldAutoStart) {
      // Auto-start the task
      setTimeout(() => {
        timer.start();
        setShouldShowPlayButton(false);
        setStartTime(new Date());
      }, 100);
    } else {
      // Show play button for manual start
      setTimeout(() => {
        setShouldShowPlayButton(true);
      }, 50);
    }
  }, [task?.id, task?.isBreak]);

  // Separate effect to handle autoStart flag changes without resetting the task
  useEffect(() => {
    if (task && autoStart && !task.isBreak) {
      console.log('AutoStart flag activated for task:', task.title);
      setTimeout(() => {
        timer.start();
        setShouldShowPlayButton(false);
        setStartTime(new Date());
      }, 100);
    }
  }, [autoStart]);

  // Track time spent when timer starts/stops
  const updateTimeSpent = useCallback(() => {
    if (startTime && task) {
      const now = new Date();
      const sessionTime = (now.getTime() - startTime.getTime()) / (1000 * 60); // in minutes
      const newTotal = totalTimeSpent + sessionTime;
      setTotalTimeSpent(newTotal);
      
      
      // Also update the task in the store immediately
      if (onLogTimeSpent) {
        onLogTimeSpent(task.id, newTotal);
      }
      
      return newTotal;
    }
    return totalTimeSpent;
  }, [startTime, totalTimeSpent, task, onLogTimeSpent]);

  const handleDoneClick = () => {
    if (!task) return;
    
    const finalTimeSpent = updateTimeSpent();
    // Add any existing time spent from previous sessions
    const totalSessionTime = (task.timeSpent || 0) + finalTimeSpent;
    
    
    // Confetti animation
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 }
    });
    
    onTaskDone(task.id, totalSessionTime);
  };

  const handleTimerStart = () => {
    timer.start();
    setShouldShowPlayButton(false);
    const now = new Date();
    setStartTime(now);
    setLastBeepTime(now.getTime());
  };

  const handleTimerPause = () => {
    timer.pause();
    updateTimeSpent();
    setStartTime(null);
  };

  // Handle extend amount from transition modal - only trigger on positive values
  const [lastExtendAmount, setLastExtendAmount] = useState(0);
  useEffect(() => {
    if (extendAmount && extendAmount !== 0 && extendAmount !== lastExtendAmount) {
      timer.extend(extendAmount);
      // Update the current timer duration to reflect the extension
      setCurrentTimerDuration(prev => prev + (extendAmount * 60));
      setLastExtendAmount(extendAmount);
    }
  }, [extendAmount, lastExtendAmount, timer]);

  // Notify parent component of timer state changes - use ref to avoid setState during render
  const timerStateRef = useRef<{
    timeRemaining: number;
    isRunning: boolean;
    startTime: Date | null;
    currentTimerDuration: number;
    currentTime: Date;
  } | null>(null);
  
  useEffect(() => {
    if (onTimerStateChange && task) {
      const newState = {
        timeRemaining: timer.timeRemaining,
        isRunning: timer.isRunning,
        startTime,
        currentTimerDuration,
        currentTime
      };
      
      // Only call if state actually changed to prevent unnecessary updates
      const prevState = timerStateRef.current;
      if (!prevState || 
          prevState.timeRemaining !== newState.timeRemaining ||
          prevState.isRunning !== newState.isRunning ||
          prevState.startTime !== newState.startTime ||
          prevState.currentTimerDuration !== newState.currentTimerDuration) {
        
        timerStateRef.current = newState;
        // Use setTimeout to avoid setState during render
        setTimeout(() => {
          onTimerStateChange(newState.timeRemaining, newState.isRunning, newState.startTime, newState.currentTimerDuration, newState.currentTime);
        }, 0);
      }
    }
  }, [timer.timeRemaining, timer.isRunning, startTime, currentTimerDuration, currentTime, onTimerStateChange, task]);

  // Update current time periodically when task hasn't started
  useEffect(() => {
    if (!startTime && task) {
      const interval = setInterval(() => {
        setCurrentTime(new Date());
      }, 1000); // Update every second

      return () => clearInterval(interval);
    }
  }, [startTime, task]);

  // Smart timer beeping - only during active countdown, not overtime
  useEffect(() => {
    if (!timer.isRunning || !task || !startTime || timer.timeRemaining <= 0) return;
    
    const beepInterval = getBeepInterval(task.duration);

    // Helper function for beep intervals based on timer duration
    function getBeepInterval(timerDurationMinutes: number): number {
      if (timerDurationMinutes <= 5) {
        return 60; // Every minute for timers 5 minutes or less
      } else if (timerDurationMinutes <= 10) {
        return 120; // Every 2 minutes for timers up to 10 minutes
      } else {
        return 300; // Every 5 minutes for longer timers
      }
    }
    let localLastBeep = lastBeepTime;
    
    const checkBeep = setInterval(() => {
      // Double check we're still in active countdown, not overtime
      if (timer.timeRemaining <= 0) return;
      
      const now = Date.now();
      const timeSinceLastBeep = (now - localLastBeep) / 1000;
      
      if (timeSinceLastBeep >= beepInterval) {
        audioManager.beep('tick');
        localLastBeep = now;
        setLastBeepTime(now);
      }
    }, 1000);

    return () => clearInterval(checkBeep);
  }, [timer.isRunning, task, startTime, timer.timeRemaining]); // Added timeRemaining to stop when timer hits zero

  // Handle timer editing
  const handleTimerClick = () => {
    if (!isEditing) {
      setIsEditing(true);
      setEditValue(Math.floor(timer.timeRemaining / 60).toString());
      handleTimerPause();
      setShouldShowPlayButton(true);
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
      if (task && onUpdateTaskTitle) {
        const newDurationSeconds = minutes * 60;
        setCurrentTimerDuration(newDurationSeconds);
        
        // Update the task's duration in the store
        onUpdateTaskTitle(task.id, task.title, minutes);
        
        const difference = minutes - task.duration;
        timer.extend(difference);
        // Don't auto-start, show play button instead
        setShouldShowPlayButton(true);
      }
    }
    setIsEditing(false);
  };

  // Title editing functions
  const handleTitleClick = () => {
    if (!isEditingTitle && task) {
      setIsEditingTitle(true);
      setTitleValue(task.title);
    }
  };

  useEffect(() => {
    if (isEditingTitle && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [isEditingTitle]);

  const handleTitleSubmit = () => {
    if (task && titleValue.trim() !== "") {
      // Update the task title using the prop function
      if (onUpdateTaskTitle) {
        onUpdateTaskTitle(task.id, titleValue.trim());
      }
    }
    setIsEditingTitle(false);
  };

  const handleTitleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleTitleSubmit();
    } else if (e.key === 'Escape') {
      setIsEditingTitle(false);
      setTitleValue(task?.title || "");
    }
  };

  const handleEditKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleEditSubmit();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
      // Don't resume automatically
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
  
  // For break tasks, show count-up time from start
  const displayTime = isBreakTask && task ? 
    formatBreakTime(timer.timeRemaining, task.duration * 60) : 
    formatTimeDisplay(Math.max(0, timer.timeRemaining), false);
    
  const timeTextColor = isBreakTask ? "text-green-700" : "text-gray-900";

  // Format break time as count-up
  function formatBreakTime(timeRemaining: number, originalDuration: number) {
    const elapsed = originalDuration - timeRemaining;
    const minutes = Math.floor(Math.abs(elapsed) / 60);
    const seconds = Math.abs(elapsed) % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }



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
  
  let strokeDashoffset;
  if (isBreakTask) {
    // For break tasks, show full green circle (no depletion)
    strokeDashoffset = 0;
  } else {
    // Calculate progress based on time remaining vs our tracked current timer duration
    const currentTimeRemaining = Math.max(timer.timeRemaining, 0);
    const progress = currentTimerDuration > 0 ? (currentTimeRemaining / currentTimerDuration) : 1;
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
                  {startTime ? (
                    // Has been started: show actual start time → estimated end time (even when paused)
                    (() => {
                      try {
                        if (!startTime || !currentTimerDuration || currentTimerDuration <= 0) {
                          return format(startTime, 'h:mm a');
                        }
                        const endTimeMs = startTime.getTime() + (currentTimerDuration * 1000);
                        if (isNaN(endTimeMs) || endTimeMs < 0) {
                          return format(startTime, 'h:mm a');
                        }
                        const endTime = new Date(endTimeMs);
                        if (isNaN(endTime.getTime())) {
                          return format(startTime, 'h:mm a');
                        }
                        return `${format(startTime, 'h:mm a')} → ${format(endTime, 'h:mm a')}`;
                      } catch (e) {
                        return format(startTime, 'h:mm a');
                      }
                    })()
                  ) : (
                    // Never started: show current time → current time + remaining duration (updates dynamically)
                    (() => {
                      try {
                        if (!currentTime || !timer.timeRemaining || timer.timeRemaining <= 0) {
                          return format(currentTime, 'h:mm a');
                        }
                        const endTimeMs = currentTime.getTime() + (timer.timeRemaining * 1000);
                        if (isNaN(endTimeMs) || endTimeMs < 0) {
                          return format(currentTime, 'h:mm a');
                        }
                        const endTime = new Date(endTimeMs);
                        if (isNaN(endTime.getTime())) {
                          return format(currentTime, 'h:mm a');
                        }
                        return `${format(currentTime, 'h:mm a')} → ${format(endTime, 'h:mm a')}`;
                      } catch (e) {
                        return format(currentTime, 'h:mm a');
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
              setCurrentTimerDuration(prev => Math.max(60, prev - (5 * 60))); // Minimum 1 minute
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
                {/* Show play button in center when needed */}
                {!isEditing && (shouldShowPlayButton || timer.isPaused || !timer.isRunning) && (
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
              setCurrentTimerDuration(prev => prev + (5 * 60));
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
              {(shouldShowPlayButton || timer.isPaused || !timer.isRunning) ? (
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
                onClick={() => {
                  if (startTime) {
                    updateTimeSpent();
                    setStartTime(null);
                  }
                  timer.reset();
                  setShouldShowPlayButton(true);
                }}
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
              onClick={() => {
                // Update time spent before skipping
                const timeSpent = updateTimeSpent();
                setStartTime(null);
                onSkipTask(timeSpent);
              }}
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
