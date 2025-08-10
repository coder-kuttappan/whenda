import { Button } from "@/components/ui/button";
import { Pause, Play, RotateCcw, SkipForward, Plus, Minus } from "lucide-react";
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

  // Handle dragging for timer adjustment
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true);
    timer.pause();
  }, [timer]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    // This is just for the inline handler, actual dragging is handled in global events
  }, []);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    timer.resume();
  }, [timer]);

  // Add global mouse event listeners
  useEffect(() => {
    if (isDragging) {
      const handleGlobalMouseMove = (e: MouseEvent) => {
        if (!svgRef.current) return;
        
        const rect = svgRef.current.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        
        const mouseX = e.clientX - centerX;
        const mouseY = e.clientY - centerY;
        
        let angle = Math.atan2(mouseY, mouseX) + Math.PI / 2;
        if (angle < 0) angle += 2 * Math.PI;
        
        const progress = angle / (2 * Math.PI);
        const totalDuration = task ? task.duration * 60 : 0;
        const newTimeRemaining = totalDuration * (1 - progress);
        
        const minutesToSet = Math.round(newTimeRemaining / 60);
        const currentMinutes = Math.round(timer.timeRemaining / 60);
        const diff = minutesToSet - currentMinutes;
        
        if (Math.abs(diff) >= 1) {
          timer.extend(diff);
        }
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
  }, [isDragging, timer, task]);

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
        {/* Circular Timer with Controls */}
        <div className="relative inline-block mb-6">
          {/* -5 Button */}
          <Button
            onClick={() => timer.extend(-5)}
            className="absolute left-0 top-1/2 transform -translate-y-1/2 -translate-x-4 w-12 h-12 rounded-full bg-red-500 hover:bg-red-600 text-white shadow-lg z-10"
            size="sm"
          >
            <Minus className="w-4 h-4" />
            <span className="text-xs ml-1">5</span>
          </Button>

          {/* +5 Button */}
          <Button
            onClick={() => timer.extend(5)}
            className="absolute right-0 top-1/2 transform -translate-y-1/2 translate-x-4 w-12 h-12 rounded-full bg-green-500 hover:bg-green-600 text-white shadow-lg z-10"
            size="sm"
          >
            <Plus className="w-4 h-4" />
            <span className="text-xs ml-1">5</span>
          </Button>

          <svg 
            ref={svgRef}
            className="w-48 h-48 transform -rotate-90 cursor-pointer" 
            viewBox="0 0 200 200"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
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
              onMouseDown={(e) => {
                e.stopPropagation();
                handleMouseDown(e);
              }}
            />
            {/* Handle ring for better visibility */}
            <circle
              cx={handleX}
              cy={handleY}
              r="12"
              fill="none"
              stroke="#2563EB"
              strokeWidth="1"
              opacity="0.3"
              className={isDragging ? 'animate-pulse' : ''}
            />
          </svg>
          {/* Timer display */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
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
