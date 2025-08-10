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
}: TransitionModalProps) {
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    if (isVisible && !isBreakTask) {
      // Only auto-proceed for non-break tasks
      setCountdown(5);
      const interval = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            onProceedToNext();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [isVisible, onProceedToNext, isBreakTask]);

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

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-8 max-w-sm w-full mx-4 text-center">
        <div className="mb-6">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Check className="w-8 h-8 text-green-600" />
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            {isBreakTask ? 'Break Complete!' : 'Task Complete!'}
          </h3>
          {!isBreakTask && (
            <p className="text-gray-600">Moving to next task in</p>
          )}
          {isBreakTask && extraTime && extraTime > 0 && (
            <p className="text-orange-600 font-medium">
              Took {extraTime} extra minute{extraTime !== 1 ? 's' : ''}
            </p>
          )}
        </div>

        {/* Countdown - only for non-break tasks */}
        {!isBreakTask && (
          <div className="text-6xl font-bold text-primary mb-6">{countdown}</div>
        )}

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
