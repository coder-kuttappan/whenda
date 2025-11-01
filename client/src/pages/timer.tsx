import { useState, useCallback, useEffect } from "react";
import { TaskInput } from "@/components/task-input";
import { ActiveTimer } from "@/components/active-timer";
import { TaskQueue } from "@/components/task-queue";
import { TransitionModal } from "@/components/transition-modal";
import { OvertimeWindow } from "@/components/overtime-window";
import { useTasks } from "@/hooks/use-tasks";
import { useTimerContext } from "@/contexts/timer-context";
import { InsertTask } from "@shared/schema";
import { audioManager } from "@/lib/audio";
import { Button } from "@/components/ui/button";
import { Volume2, VolumeX } from "lucide-react";

export default function Timer() {
  const {
    currentTask,
    queuedTasks,
    completedTasks,
    addTask,
    removeTask,
    updateTask,
    updateTaskTitle,
    completeTask,
    doneTask,
    logTimeSpent,
    reorderTasks,
    skipCurrentTask,
    moveTaskToActive,
    copyQueueAsMarkdown,
    copyCompletedTasksAsMarkdown,
    clearCompletedTasks,
    clearAllTasks,
    createBreakTask,
  } = useTasks();
  const timer = useTimerContext();

  const [showTransition, setShowTransition] = useState(false);
  const [extendAmount, setExtendAmount] = useState(0);
  const [autoPlay, setAutoPlay] = useState(() => {
    // Load from localStorage, default to false
    const stored = localStorage.getItem('timer-autoplay');
    return stored === 'true';
  });
  const [breakStartTime, setBreakStartTime] = useState<Date | null>(null);
  const [shouldAutoStartNext, setShouldAutoStartNext] = useState(false);
  const [isMuted, setIsMuted] = useState(audioManager.muted);
  const [, forceUpdate] = useState({});
  const [showOvertimeWindow, setShowOvertimeWindow] = useState(false);

  // Save autoPlay preference to localStorage
  useEffect(() => {
    localStorage.setItem('timer-autoplay', String(autoPlay));
  }, [autoPlay]);

  // Force re-render every second when there's an active task for dynamic queue updates
  useEffect(() => {
    if (currentTask) {
      const interval = setInterval(() => {
        forceUpdate({});
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [currentTask]);

  const handleAddTask = (task: InsertTask) => {
    // Auto-start if there's no current task (direct entry)
    const shouldAutoStart = !currentTask;
    addTask(task, shouldAutoStart);
  };

  const handleTaskComplete = () => {
    const isBreakTask = currentTask?.isBreak || false;

    console.log('=== handleTaskComplete Debug ===');
    console.log('isBreakTask:', isBreakTask);
    console.log('autoPlay:', autoPlay);
    console.log('queuedTasks.length:', queuedTasks.length);
    console.log('currentTask:', currentTask?.title);

    if (isBreakTask) {
      setBreakStartTime(new Date());
      // For break tasks, always show transition (don't auto-continue)
      setShowTransition(true);
    } else {
      // For regular tasks, check auto-play
      if (autoPlay && queuedTasks.length > 0) {
        // Auto proceed to next task (skip overtime entirely)
        console.log('✅ Auto-play enabled: proceeding to next task automatically');
        setShouldAutoStartNext(true);

        if (currentTask) {
          completeTask(currentTask.id);
        }

        // Reset the auto-start flag after a short delay
        setTimeout(() => {
          setShouldAutoStartNext(false);
        }, 500);
      } else {
        // Show overtime window instead of transition modal
        console.log('❌ Showing overtime window - autoPlay:', autoPlay, 'queuedTasks:', queuedTasks.length);
        setShowOvertimeWindow(true);
      }
    }
  };

  const handleSkipTask = (timeSpent?: number) => {
    skipCurrentTask(timeSpent);
  };

  const handleTaskDone = (taskId: string, timeSpent: number) => {
    doneTask(taskId, timeSpent);
  };

  const handleExtendTimer = (minutes: number) => {
    setExtendAmount(minutes);
    setShowTransition(false);
    // Reset extend amount after a short delay to prevent re-extending
    setTimeout(() => setExtendAmount(0), 100);
  };

  const handleOvertimeExtend = (minutes: number, totalTimeSpent: number) => {
    // Log the accumulated time before extending
    if (currentTask) {
      logTimeSpent(currentTask.id, totalTimeSpent);
    }
    
    setExtendAmount(minutes);
    setShowOvertimeWindow(false);
    // Trigger auto-start when returning from overtime
    setShouldAutoStartNext(true);
    
    // Force immediate re-render to refresh timer state
    forceUpdate({});
    
    // Reset both flags after a short delay
    setTimeout(() => {
      setExtendAmount(0);
      setShouldAutoStartNext(false);
    }, 100);
  };

  const handleOvertimeComplete = (totalTimeSpent: number) => {
    if (currentTask) {
      logTimeSpent(currentTask.id, totalTimeSpent);
      completeTask(currentTask.id, totalTimeSpent);
    }
    setShowOvertimeWindow(false);
  };

  const handleOvertimePause = () => {
    // Pause the main timer context
    timer.pause();
    // Close overtime window and return to main dial
    setShowOvertimeWindow(false);
  };

  const handleProceedToNext = () => {
    console.log('Proceeding to next task, setting autoStart flag');
    setShouldAutoStartNext(true);
    
    if (currentTask) {
      completeTask(currentTask.id);
    }
    setShowTransition(false);
    
    // Reset the auto-start flag after a short delay to prevent it from affecting future tasks
    setTimeout(() => {
      setShouldAutoStartNext(false);
    }, 500);
  };

  return (
    <div className="min-h-screen py-8 px-4 bg-gray-50">
      <div className="max-w-md mx-auto">
        {/* App Header */}
        <header className="text-center mb-8 relative">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">When Da?</h1>
          <p className="text-gray-600">Not Someday, Just When?</p>
          
          {/* Mute Toggle Button */}
          <Button
            onClick={() => {
              const newMuteState = audioManager.toggleMute();
              setIsMuted(newMuteState);
            }}
            variant="ghost"
            size="sm"
            className="absolute top-0 right-0 p-2 text-gray-400 hover:text-gray-600"
            title={isMuted ? "Unmute sounds" : "Mute sounds"}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </Button>
        </header>

        {/* Task Input */}
        <TaskInput onAddTask={handleAddTask} />

        {/* Active Timer */}
        <ActiveTimer
          task={currentTask}
          onTaskComplete={handleTaskComplete}
          onTaskDone={handleTaskDone}
          onSkipTask={handleSkipTask}
          onRemoveTask={removeTask}
          onUpdateTaskTitle={updateTaskTitle}
          onLogTimeSpent={logTimeSpent}
          extendAmount={extendAmount}
          autoStart={shouldAutoStartNext}
        />

        {/* Task Queue */}
        <TaskQueue 
          tasks={queuedTasks}
          completedTasks={completedTasks}
          activeTaskEndTime={(() => {
            if (!currentTask) return undefined;
            
            // Different logic based on timer state
            if (timer.state.overtimeStartTime) {
              // In overtime mode - no predictable end time
              return undefined;
            } else if (timer.state.isRunning && !timer.state.isPaused && timer.state.startTime) {
              // Running countdown - use start time + duration (static prediction)
              const endTime = new Date(timer.state.startTime + (timer.state.currentTimerDuration * 1000));
              return !isNaN(endTime.getTime()) ? endTime : undefined;
            } else {
              // Paused or not started - use current time + remaining (live updating)
              const now = new Date();
              const endTime = new Date(now.getTime() + (timer.state.timeRemaining * 1000));
              return !isNaN(endTime.getTime()) ? endTime : undefined;
            }
          })()}
          activeTaskRemainingMinutes={(() => {
            if (!currentTask) return undefined;
            // Convert seconds to minutes and round up
            return Math.ceil(timer.state.timeRemaining / 60);
          })()}
          onRemoveTask={removeTask}
          onUpdateTask={updateTask}
          onReorderTasks={reorderTasks}
          onMoveToActive={(taskId) => moveTaskToActive(taskId, timer.state.timeRemaining)}
          onCopyQueue={copyQueueAsMarkdown}
          onCopyLog={copyCompletedTasksAsMarkdown}
          onClearQueue={clearAllTasks}
          onClearLog={clearCompletedTasks}
          onAddTask={addTask}
        />

        {/* Transition Modal */}
        <TransitionModal
          isVisible={showTransition}
          currentTask={currentTask}
          nextTask={queuedTasks[0] || null}
          onExtendTimer={handleExtendTimer}
          onProceedToNext={handleProceedToNext}
          onPause={() => setShowTransition(false)}
          onTakeBreak={(minutes) => {
            createBreakTask(minutes === 0 ? 0 : minutes); // 0 = open-ended break
            setBreakStartTime(new Date());
            setShowTransition(false);
          }}
          onDone={() => {
            if (currentTask) {
              // Use actual time spent calculation instead of planned + overtime
              // This will be handled by the ActiveTimer's updateTimeSpent function
              // when the task is completed via normal flow
              completeTask(currentTask.id);
            }
            setShowTransition(false);
          }}
          isBreakTask={currentTask?.isBreak || false}
          breakStartTime={breakStartTime}
          autoPlay={autoPlay}
          overtimeSeconds={0}
        />

        {/* Overtime Window */}
        {currentTask && (
          <OvertimeWindow
            task={currentTask}
            plannedDuration={currentTask.duration * 60} // Show original planned duration for display
            accumulatedTimeSpent={timer.state.totalTimeSpent} // Pass accumulated time for calculation
            onExtend={handleOvertimeExtend}
            onComplete={handleOvertimeComplete}
            onPause={handleOvertimePause}
            isVisible={showOvertimeWindow}
          />
        )}

        {/* Feedback link */}
        <div className="fixed bottom-20 right-4 bg-white rounded-lg shadow-lg border border-gray-200 p-2">
          <a 
            href="https://coderkuttappan.notion.site/26265a5249b98046afeaf3a89952a24d?pvs=105"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-blue-600 hover:text-blue-800 underline"
            data-testid="link-feedback"
          >
            💬 Feedback
          </a>
        </div>

        {/* Auto-play toggle */}
        <div className="fixed bottom-4 right-4 bg-white rounded-lg shadow-lg border border-gray-200 p-3">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoPlay}
              onChange={(e) => setAutoPlay(e.target.checked)}
              className="rounded"
              data-testid="checkbox-autoplay"
            />
            Auto-play next task
          </label>
        </div>
      </div>
    </div>
  );
}
