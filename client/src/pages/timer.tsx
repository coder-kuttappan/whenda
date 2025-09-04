import { useState, useCallback } from "react";
import { TaskInput } from "@/components/task-input";
import { ActiveTimer } from "@/components/active-timer";
import { TaskQueue } from "@/components/task-queue";
import { TransitionModal } from "@/components/transition-modal";
import { useTasks } from "@/hooks/use-tasks";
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

  const [showTransition, setShowTransition] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false); // Default to false so users see micro break
  const [breakStartTime, setBreakStartTime] = useState<Date | null>(null);
  const [shouldAutoStartNext, setShouldAutoStartNext] = useState(false);
  const [currentOvertimeSeconds, setCurrentOvertimeSeconds] = useState(0);
  const [isMuted, setIsMuted] = useState(audioManager.muted);
  const [activeTimerState, setActiveTimerState] = useState<{
    timeRemaining: number;
    isRunning: boolean;
    startTime: Date | null;
    currentTimerDuration?: number;
    currentTime?: Date;
  } | null>(null);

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
      // For regular tasks, respect auto-play setting
      if (autoPlay && queuedTasks.length > 0) {
        // Auto proceed to next task
        if (currentTask) {
          completeTask(currentTask.id);
        }
      } else {
        setShowTransition(true);
      }
    }
  };

  const handleSkipTask = (timeSpent?: number) => {
    skipCurrentTask(timeSpent);
  };

  const handleTaskDone = (taskId: string, timeSpent: number) => {
    doneTask(taskId, timeSpent);
  };

  // Unified extension handler - will be passed to timer component via ref
  const [timerExtend, setTimerExtend] = useState<((minutes: number) => void) | null>(null);
  
  const handleExtend = (minutes: number) => {
    if (timerExtend) {
      timerExtend(minutes);
      setShowTransition(false);
    }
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
          onExtend={handleExtend}
          onRegisterExtend={setTimerExtend}
          autoStart={shouldAutoStartNext}
          onTimerStateChange={useCallback((timeRemaining: number, isRunning: boolean, startTime: Date | null, currentTimerDuration?: number, currentTime?: Date) => {
            setActiveTimerState({ timeRemaining, isRunning, startTime, currentTimerDuration, currentTime });
          }, [])}
        />

        {/* Task Queue */}
        <TaskQueue 
          tasks={queuedTasks}
          completedTasks={completedTasks}
          activeTaskEndTime={(() => {
            if (!currentTask || !activeTimerState) return undefined;
            
            if (activeTimerState.startTime) {
              // Has been started: use start time + current timer duration (includes extensions)
              const durationToUse = activeTimerState.currentTimerDuration 
                ? activeTimerState.currentTimerDuration 
                : currentTask.duration * 60; // fallback to original duration in seconds
              const endTime = new Date(activeTimerState.startTime.getTime() + (durationToUse * 1000));
              return !isNaN(endTime.getTime()) ? endTime : undefined;
            } else {
              // Never started: use dynamic current time + remaining time (updates every second)
              const baseTime = activeTimerState.currentTime || new Date();
              const endTime = new Date(baseTime.getTime() + (activeTimerState.timeRemaining * 1000));
              return !isNaN(endTime.getTime()) ? endTime : undefined;
            }
          })()}
          activeTaskRemainingMinutes={(() => {
            if (!currentTask || !activeTimerState) return undefined;
            // Convert seconds to minutes and round up
            return Math.ceil(activeTimerState.timeRemaining / 60);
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
          onExtendTimer={handleExtend}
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
          overtimeSeconds={currentOvertimeSeconds}
          onOvertimeUpdate={setCurrentOvertimeSeconds}
        />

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
