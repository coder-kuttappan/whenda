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
  onUpdateTaskTitle?: (taskId: string, title: string) => void;
  extendAmount?: number;
  className?: string;
}

export function ActiveTimer({ task, onTaskComplete, onSkipTask, onRemoveTask, onUpdateTaskTitle, extendAmount, className }: ActiveTimerProps) {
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

  useEffect(() => {
    if (task) {
      setTitleValue(task.title);
      const initialDuration = task.duration * 60;
      setCurrentTimerDuration(initialDuration);
      timer.reset();
      setShouldShowPlayButton(true); // Always show play button when task changes
    }
  }, [task?.id, task?.title]);

  // Handle extend amount from transition modal
  useEffect(() => {
    if (extendAmount && extendAmount !== 0) {
      timer.extend(extendAmount);
      setCurrentTimerDuration(prev => prev + (extendAmount * 60));
      setShouldShowPlayButton(true); // Show play button after extending
    }
  }, [extendAmount, timer]);

  // Handle timer editing
  const handleTimerClick = () => {
    if (!isEditing) {
      setIsEditing(true);
      setEditValue(Math.floor(timer.timeRemaining / 60).toString());
      timer.pause();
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
      if (task) {
        const newDurationSeconds = minutes * 60;
        setCurrentTimerDuration(newDurationSeconds);
        const originalDuration = task.duration;
        const difference = minutes - originalDuration;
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
    formatTimeDisplay(timer.timeRemaining, timer.isCountingUp);
    
  const timeTextColor = timer.isCountingUp ? "text-orange-600" : (isBreakTask ? "text-green-700" : "text-gray-900");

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
      {/* Task Title with Delete Button */}
      <div className="flex items-center justify-between mb-4">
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
          <h2 
            className="text-xl font-semibold text-gray-900 cursor-pointer hover:text-blue-600 transition-colors flex-1"
            onClick={handleTitleClick}
          >
            {task.title}
          </h2>
        )}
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
              setCurrentTimerDuration(prev => Math.max(0, prev - (5 * 60)));
              setShouldShowPlayButton(true);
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
                      onClick={() => {
                        timer.start();
                        setShouldShowPlayButton(false);
                      }}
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
              setShouldShowPlayButton(true);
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
            // Break task controls - only play/pause and end break
            <>
              {(shouldShowPlayButton || timer.isPaused || !timer.isRunning) ? (
                <Button
                  onClick={() => {
                    timer.start();
                    setShouldShowPlayButton(false);
                  }}
                  size="sm"
                  className="px-3 py-1.5 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-xs"
                >
                  <Play className="w-3 h-3 mr-1" />
                  Resume
                </Button>
              ) : (
                <Button
                  onClick={timer.pause}
                  size="sm"
                  className="px-3 py-1.5 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-xs"
                >
                  <Pause className="w-3 h-3 mr-1" />
                  Pause
                </Button>
              )}
              <Button
                onClick={onSkipTask}
                className="px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-xs"
              >
                <SkipForward className="w-3 h-3 mr-1" />
                End Break
              </Button>
            </>
          ) : (
            // Regular task controls
            <>
              {(shouldShowPlayButton || timer.isPaused || !timer.isRunning) ? (
                <Button
                  onClick={() => {
                    timer.start();
                    setShouldShowPlayButton(false);
                  }}
                  size="sm"
                  className="px-3 py-1.5 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-xs"
                >
                  <Play className="w-3 h-3 mr-1" />
                  Play
                </Button>
              ) : (
                <Button
                  onClick={timer.pause}
                  size="sm"
                  className="px-3 py-1.5 bg-secondary text-white rounded-md hover:bg-blue-700 transition-colors text-xs"
                >
                  <Pause className="w-3 h-3 mr-1" />
                  Pause
                </Button>
              )}
              <Button
                onClick={() => {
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
                onClick={onSkipTask}
                variant="destructive"
                size="sm"
                className="px-3 py-1.5 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors text-xs"
              >
                <SkipForward className="w-3 h-3 mr-1" />
                Later
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
