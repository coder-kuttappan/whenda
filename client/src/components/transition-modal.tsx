import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { Task } from "@shared/schema";
import { formatDuration } from "@/lib/time-parser";

interface TransitionModalProps {
  isVisible: boolean;
  currentTask: Task | null;
  nextTask: Task | null;
  onExtendTimer: (minutes: number) => void;
  onProceedToNext: () => void;
  onPause: () => void;
  onTakeBreak: (minutes: number) => void;
  isBreakTask: boolean;
  breakStartTime: Date | null;
  autoPlay: boolean;
}

export function TransitionModal({
  isVisible,
  currentTask,
  nextTask,
  onExtendTimer,
  onProceedToNext,
  onPause,
  onTakeBreak,
  isBreakTask,
  breakStartTime,
  autoPlay,
}: TransitionModalProps) {
  const [microBreakCountdown, setMicroBreakCountdown] = useState(10);
  const [isCountingUp, setIsCountingUp] = useState(false);
  const [overtimeSeconds, setOvertimeSeconds] = useState(0);

  useEffect(() => {
    if (isVisible && !autoPlay && !isBreakTask) {
      // Reset states when modal becomes visible
      setMicroBreakCountdown(10);
      setIsCountingUp(false);
      setOvertimeSeconds(0);
      
      // Start 10-second micro break countdown
      const interval = setInterval(() => {
        setMicroBreakCountdown((prev) => {
          if (prev <= 1) {
            // Switch to counting up when micro break ends
            setIsCountingUp(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [isVisible, autoPlay, isBreakTask]);

  // Counting up timer for overtime
  useEffect(() => {
    if (isVisible && isCountingUp) {
      const interval = setInterval(() => {
        setOvertimeSeconds((prev) => prev + 1);
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [isVisible, isCountingUp]);

  const getExtraTime = () => {
    if (!isBreakTask || !breakStartTime || !currentTask) return null;
    
    const now = new Date();
    const elapsedMinutes = Math.floor((now.getTime() - breakStartTime.getTime()) / (1000 * 60));
    const expectedMinutes = currentTask.duration;
    const extraMinutes = elapsedMinutes - expectedMinutes;
    
    return extraMinutes > 0 ? extraMinutes : 0;
  };

  const extraTime = getExtraTime();

  const handleExtend = (minutes: number) => {
    onExtendTimer(minutes);
  };

  // Only show modal when auto-play is disabled or for break tasks
  if (!isVisible || (autoPlay && !isBreakTask)) return null;

  const formatOvertimeDisplay = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-8 max-w-sm w-full mx-4 text-center">
        <div className="mb-6">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Check className="w-8 h-8 text-green-600" />
          </div>
          
          {isBreakTask ? (
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Break Complete!</h2>
              {extraTime !== null && extraTime > 0 && (
                <p className="text-sm text-orange-600 mb-2">
                  You took {extraTime} extra minute{extraTime > 1 ? 's' : ''}
                </p>
              )}
              <p className="text-gray-600 mb-4">Ready to continue with your tasks?</p>
            </div>
          ) : (
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Task Complete!</h2>
              <p className="text-gray-600 mb-2">"{currentTask?.title}"</p>
              
              {isCountingUp ? (
                <div className="bg-orange-50 rounded-lg p-4 mb-4">
                  <p className="text-sm text-gray-600 mb-1">Overtime</p>
                  <p className="text-2xl font-bold text-orange-600">+{formatOvertimeDisplay(overtimeSeconds)}</p>
                  <p className="text-sm text-gray-500 mt-1">Extra time taken</p>
                </div>
              ) : (
                <div className="bg-blue-50 rounded-lg p-4 mb-4">
                  <p className="text-sm text-gray-600 mb-1">Micro Break</p>
                  <p className="text-2xl font-bold text-blue-600">{microBreakCountdown}</p>
                  <p className="text-sm text-gray-500 mt-1">seconds remaining</p>
                </div>
              )}
              
              {nextTask && (
                <div className="bg-gray-50 rounded-lg p-3 mb-4">
                  <p className="text-sm text-gray-600 mb-1">Next up:</p>
                  <p className="font-medium text-gray-900">{nextTask.title}</p>
                  <p className="text-sm text-gray-500">{formatDuration(nextTask.duration)}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Main Actions */}
        <div className="mb-6 space-y-4">
          <div className="flex justify-center gap-2">
            <Button
              onClick={onPause}
              variant="outline"
              className="px-6 py-2"
            >
              Pause
            </Button>
            {!isBreakTask && (
              <Button
                onClick={() => onTakeBreak(5)}
                className="px-6 py-2 bg-green-600 text-white hover:bg-green-700"
              >
                Take a Break (5min)
              </Button>
            )}
            <Button
              onClick={onProceedToNext}
              className="px-6 py-2 bg-blue-600 text-white hover:bg-blue-700"
            >
              {isBreakTask ? 'Start Next Task' : 'Continue'}
            </Button>
          </div>
          
          {/* Extension Options */}
          <div>
            <p className="text-sm text-gray-600 mb-3">Need more time? Extend current task:</p>
            <div className="flex justify-center gap-2">
              <Button
                onClick={() => handleExtend(5)}
                variant="outline"
                size="sm"
              >
                +5 min
              </Button>
              <Button
                onClick={() => handleExtend(10)}
                variant="outline"
                size="sm"
              >
                +10 min
              </Button>
              <Button
                onClick={() => handleExtend(15)}
                variant="outline"
                size="sm"
              >
                +15 min
              </Button>
            </div>
          </div>
        </div>

        {/* Next Task Preview */}
        {nextTask ? (
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-600 mb-2">Next task:</p>
            <p className="font-medium text-gray-900">{nextTask.title}</p>
            <p className="text-sm text-gray-500">{formatDuration(nextTask.duration)}</p>
          </div>
        ) : (
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="font-medium text-gray-900">🎉 All tasks completed!</p>
            <p className="text-sm text-gray-500">Great job!</p>
          </div>
        )}
      </div>
    </div>
  );
}
