import { Button } from "@/components/ui/button";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { formatTime, formatDuration } from "@/lib/time-parser";
import { Task } from "@shared/schema";
import { useTimer } from "@/hooks/use-timer";
import { useEffect, useState, useRef, useCallback } from "react";

interface ActiveTimerProps {
  task: Task | null;
  onTaskComplete: () => void;
  onSkipTask: () => void;
  extendAmount?: number;
  className?: string;
}

export function ActiveTimer({ task, onTaskComplete, onSkipTask, extendAmount, className }: ActiveTimerProps) {
  const [isShaking, setIsShaking] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const svgRef = useRef<SVGSVGElement>(null);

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

  const handleEditSubmit = () => {
    const minutes = parseInt(editValue);
    if (!isNaN(minutes) && minutes >= 0) {
      const newTimeInSeconds = minutes * 60;
      const currentTime = timer.timeRemaining;
      const difference = newTimeInSeconds - currentTime;
      timer.extend(Math.floor(difference / 60));
    }
    setIsEditing(false);
    timer.resume();
  };

  const handleEditKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleEditSubmit();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
      timer.resume();
    }
  };

  // Handle dragging for timer adjustment
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    timer.pause();
  }, [timer]);

  const calculateTimeFromAngle = useCallback((clientX: number, clientY: number) => {
    if (!svgRef.current || !task) return;
    
    const rect = svgRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    
    const mouseX = clientX - centerX;
    const mouseY = clientY - centerY;
    
    // Calculate angle from top (12 o'clock position)
    let angle = Math.atan2(mouseX, -mouseY);
    if (angle < 0) angle += 2 * Math.PI;
    
    // Convert angle to progress (0 to 1)
    const progress = angle / (2 * Math.PI);
    
    // Calculate new time remaining based on progress
    const totalDuration = task.duration * 60;
    const newTimeRemaining = totalDuration * (1 - progress);
    
    // Set timer to exact position
    const currentTime = timer.timeRemaining;
    const difference = newTimeRemaining - currentTime;
    if (Math.abs(difference) > 5) { // Only update if significant change
      timer.extend(Math.floor(difference / 60));
    }
  }, [timer, task]);

  // Add global mouse event listeners for dragging
  useEffect(() => {
    if (isDragging) {
      const handleGlobalMouseMove = (e: MouseEvent) => {
        calculateTimeFromAngle(e.clientX, e.clientY);
      };

      const handleGlobalMouseUp = () => {
        setIsDragging(false);
        timer.resume();
      };

      document.addEventListener('mousemove', handleGlobalMouseMove);
      document.addEventListener('mouseup', handleGlobalMouseUp);

      return () => {
        document.removeEventListener('mousemove', handleGlobalMouseMove);
        document.removeEventListener('mouseup', handleGlobalMouseUp);
      };
    }
  }, [isDragging, calculateTimeFromAngle, timer]);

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
  
  // Calculate position for the draggable handle at the end of the progress
  const handleAngle = (timer.progress * 2 * Math.PI) - (Math.PI / 2); // Start from top
  const handleX = 100 + 85 * Math.cos(handleAngle);
  const handleY = 100 + 85 * Math.sin(handleAngle);

  return (
    <div className={`bg-white rounded-xl shadow-lg border border-gray-200 p-8 mb-6 relative ${isShaking ? 'animate-pulse' : ''} ${className}`}>
      <div className="text-center">
        {/* Circular Timer */}
        <div className="relative inline-block mb-6">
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
              stroke="#2563EB"
              strokeWidth="8"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className={`transition-all ${isDragging ? 'duration-75' : 'duration-1000'} linear`}
            />
            {/* Draggable handle at the end of progress */}
            <circle
              cx={handleX}
              cy={handleY}
              r="8"
              fill="#2563EB"
              stroke="white"
              strokeWidth="2"
              className={`cursor-grab ${isDragging ? 'cursor-grabbing scale-125' : 'hover:scale-110'} transition-all duration-150`}
              onMouseDown={handleMouseDown}
            />
            {/* Invisible interaction area around the circle for easier dragging */}
            <circle
              cx="100"
              cy="100"
              r="85"
              fill="none"
              stroke="transparent"
              strokeWidth="16"
              className="cursor-pointer"
              onMouseDown={(e) => {
                const rect = svgRef.current?.getBoundingClientRect();
                if (rect) {
                  const clientX = e.clientX;
                  const clientY = e.clientY;
                  calculateTimeFromAngle(clientX, clientY);
                  handleMouseDown(e);
                }
              }}
            />
          </svg>
          {/* Timer display - editable */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              {isEditing ? (
                <input
                  type="number"
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onKeyDown={handleEditKeyPress}
                  onBlur={handleEditSubmit}
                  className="text-4xl font-bold text-gray-900 bg-transparent border-none outline-none text-center w-20"
                  autoFocus
                  min="0"
                />
              ) : (
                <div 
                  className="text-4xl font-bold text-gray-900 cursor-pointer hover:text-blue-600 transition-colors"
                  onClick={handleTimerClick}
                >
                  {formatTime(timer.timeRemaining)}
                </div>
              )}
              <div className="text-sm text-gray-500 mt-1">
                {isEditing ? 'minutes' : 'remaining'}
              </div>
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
