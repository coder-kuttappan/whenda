import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { Task } from "@shared/schema";
import { formatDuration } from "@/lib/time-parser";
import { audioManager } from "@/lib/audio";

interface TransitionModalProps {
  isVisible: boolean;
  currentTask: Task | null;
  nextTask: Task | null;
  onExtendTimer: (minutes: number) => void;
  onProceedToNext: () => void;
  onPause: () => void;
  onTakeBreak: (minutes: number) => void;
  onDone?: () => void;
  isBreakTask: boolean;
  breakStartTime: Date | null;
  autoPlay: boolean;
  overtimeSeconds?: number;
  onOvertimeUpdate?: (seconds: number) => void;
}

export function TransitionModal({
  isVisible,
  currentTask,
  nextTask,
  onExtendTimer,
  onProceedToNext,
  onPause,
  onTakeBreak,
  onDone,
  isBreakTask,
  breakStartTime,
  autoPlay,
  overtimeSeconds: parentOvertimeSeconds,
  onOvertimeUpdate,
}: TransitionModalProps) {
  const [microBreakCountdown, setMicroBreakCountdown] = useState(10);
  const [isCountingUp, setIsCountingUp] = useState(false);
  const [overtimeSeconds, setOvertimeSeconds] = useState(0);

  useEffect(() => {
    // Clean up any existing interval first
    let interval: NodeJS.Timeout | null = null;

    if (isVisible && !autoPlay && !isBreakTask) {
      // Reset states when modal becomes visible
      setMicroBreakCountdown(10);
      setIsCountingUp(false);
      setOvertimeSeconds(0);

      // Start 10-second micro break countdown
      interval = setInterval(() => {
        setMicroBreakCountdown((prev) => {
          if (prev <= 1) {
            // Switch to counting up when micro break ends
            setIsCountingUp(true);
            // Play sound when micro break ends
            audioManager.beep('progress');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isVisible, autoPlay, isBreakTask]);

  // Counting up timer for overtime
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;

    if (isVisible && isCountingUp) {
      interval = setInterval(() => {
        setOvertimeSeconds((prev) => {
          const newValue = prev + 1;
          // Update parent component with overtime seconds
          if (onOvertimeUpdate) {
            onOvertimeUpdate(newValue);
          }
          return newValue;
        });
      }, 1000);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isVisible, isCountingUp, onOvertimeUpdate]);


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
    // Reset the local overtime counter since we're extending the timer
    setOvertimeSeconds(0);
    setIsCountingUp(false);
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
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Time Up!</h2>
              <p className="text-gray-600 mb-2">
                "{currentTask?.title}" ({formatDuration(currentTask?.duration || 0)})
              </p>
              
              {isCountingUp ? (
                <div className="bg-orange-50 rounded-lg p-4 mb-4">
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

        {/* Time Extension Buttons - shown when in overtime */}
        {!isBreakTask && isCountingUp && (
          <div className="mb-4">
            <p className="text-sm text-gray-600 mb-3">Add more time to current task:</p>
            <div className="flex justify-center gap-2">
              <Button
                onClick={() => handleExtend(1)}
                variant="outline"
                className="px-4 py-2 text-sm"
              >
                +1 min
              </Button>
              <Button
                onClick={() => handleExtend(5)}
                variant="outline"
                className="px-4 py-2 text-sm"
              >
                +5 min
              </Button>
              <Button
                onClick={() => handleExtend(10)}
                variant="outline"
                className="px-4 py-2 text-sm"
              >
                +10 min
              </Button>
            </div>
          </div>
        )}

        {/* Main Actions */}
        {isBreakTask ? (
          <div className="flex justify-center gap-4 mb-6">
            <Button
              onClick={onProceedToNext}
              className="px-8 py-3 bg-blue-600 text-white hover:bg-blue-700 rounded-lg"
            >
              Start Next Task
            </Button>
          </div>
        ) : (
          <div className="flex justify-center gap-3 mb-6">
            {onDone && (
              <Button
                onClick={onDone}
                className="px-6 py-3 bg-purple-600 text-white hover:bg-purple-700 rounded-lg"
              >
                Done
              </Button>
            )}
            <Button
              onClick={() => onTakeBreak(0)} // 0 means open-ended break
              className="px-6 py-3 bg-green-600 text-white hover:bg-green-700 rounded-lg"
            >
              Break
            </Button>
            <Button
              onClick={onProceedToNext}
              className="px-6 py-3 bg-blue-600 text-white hover:bg-blue-700 rounded-lg"
            >
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
