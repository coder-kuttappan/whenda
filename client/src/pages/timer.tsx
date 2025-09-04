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
  const [autoPlay, setAutoPlay] = useState(false); // Default to false so users see micro break
  const [breakStartTime, setBreakStartTime] = useState<Date | null>(null);
  const [shouldAutoStartNext, setShouldAutoStartNext] = useState(false);
  const [isMuted, setIsMuted] = useState(audioManager.muted);
  const [, forceUpdate] = useState({});
  const [showOvertimeWindow, setShowOvertimeWindow] = useState(false);

  // Force re-render when timer state changes for dynamic queue updates
  useEffect(() => {
    if (timer.state.isRunning && !timer.state.isPaused) {
      const interval = setInterval(() => {
        forceUpdate({});
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [timer.state.isRunning, timer.state.isPaused, timer.state.timeRemaining]);

  const handleAddTask = (task: InsertTask) => {
    // Auto-start if there's no current task (direct entry)
    const shouldAutoStart = !currentTask;
    addTask(task, shouldAutoStart);
  };

  const handleTaskComplete = () => {
    const isBreakTask = currentTask?.isBreak || false;
    if (isBreakTask) {
      setBreakStartTime(new Date());
      // For break tasks, always show transition (don't auto-continue)
      setShowTransition(true);
    } else {
      // For regular tasks, check auto-play
      if (autoPlay && queuedTasks.length > 0) {
        // Auto proceed to next task (skip overtime entirely)
        if (currentTask) {
          completeTask(currentTask.id);
        }
      } else {
        // Show overtime window instead of transition modal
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

  const handleOvertimeExtend = (minutes: number) => {
    setExtendAmount(minutes);
    setShowOvertimeWindow(false);
    // Reset extend amount after a short delay to prevent re-extending
    setTimeout(() => setExtendAmount(0), 100);
  };

  const handleOvertimeComplete = (totalTimeSpent: number) => {
    if (currentTask) {
      logTimeSpent(currentTask.id, totalTimeSpent);
      completeTask(currentTask.id, totalTimeSpent);
    }
    setShowOvertimeWindow(false);
  };

  const handleOvertimePause = () => {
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
          <h1 className="text-3xl font-bold text-gray-900 mb-2">When Da</h1>
          <p className="text-gray-600">Not Wednesday. Not Someday. Just When Da?</p>
          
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
            
            if (timer.state.startTime) {
              // Has been started: use start time + current timer duration (includes extensions)
              const durationToUse = timer.state.currentTimerDuration || currentTask.duration * 60;
              const endTime = new Date(timer.state.startTime + (durationToUse * 1000));
              return !isNaN(endTime.getTime()) ? endTime : undefined;
            } else {
              // Never started: use dynamic current time + remaining time (updates every second)
              const baseTime = new Date(); // Use current time instead of missing currentTime
              const endTime = new Date(baseTime.getTime() + (timer.state.timeRemaining * 1000));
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
          onMoveToActive={moveTaskToActive}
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
            plannedDuration={timer.state.currentTimerDuration} // Use current timer duration (includes all modifications)
            onExtend={handleOvertimeExtend}
            onComplete={handleOvertimeComplete}
            onPause={handleOvertimePause}
            isVisible={showOvertimeWindow}
          />
        )}

        {/* Auto-play toggle */}
        <div className="fixed bottom-4 right-4 bg-white rounded-lg shadow-lg border border-gray-200 p-3">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoPlay}
              onChange={(e) => setAutoPlay(e.target.checked)}
              className="rounded"
            />
            Auto-play next task
          </label>
        </div>
      </div>
    </div>
  );
}
