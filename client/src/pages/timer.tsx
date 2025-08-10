import { useState } from "react";
import { TaskInput } from "@/components/task-input";
import { ActiveTimer } from "@/components/active-timer";
import { TaskQueue } from "@/components/task-queue";
import { TransitionModal } from "@/components/transition-modal";
import { useTasks } from "@/hooks/use-tasks";
import { InsertTask } from "@shared/schema";

export default function Timer() {
  const {
    currentTask,
    queuedTasks,
    addTask,
    removeTask,
    updateTask,
    completeTask,
    reorderTasks,
    skipCurrentTask,
    moveTaskToActive,
    copyQueueAsMarkdown,
    createBreakTask,
  } = useTasks();

  const [showTransition, setShowTransition] = useState(false);
  const [extendAmount, setExtendAmount] = useState(0);

  const handleAddTask = (task: InsertTask) => {
    addTask(task);
  };

  const handleTaskComplete = () => {
    setShowTransition(true);
  };

  const handleSkipTask = () => {
    skipCurrentTask();
  };

  const handleExtendTimer = (minutes: number) => {
    setExtendAmount(minutes);
    setShowTransition(false);
    // Reset extend amount after a short delay to prevent re-extending
    setTimeout(() => setExtendAmount(0), 100);
  };

  const handleProceedToNext = () => {
    if (currentTask) {
      completeTask(currentTask.id);
    }
    setShowTransition(false);
  };

  return (
    <div className="min-h-screen py-8 px-4 bg-gray-50">
      <div className="max-w-md mx-auto">
        {/* App Header */}
        <header className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">FocusQueue</h1>
          <p className="text-gray-600">Manage your tasks with timers</p>
        </header>

        {/* Task Input */}
        <TaskInput onAddTask={handleAddTask} />

        {/* Active Timer */}
        <ActiveTimer
          task={currentTask}
          onTaskComplete={handleTaskComplete}
          onSkipTask={handleSkipTask}
          extendAmount={extendAmount}
        />

        {/* Task Queue */}
        <TaskQueue 
          tasks={queuedTasks} 
          onRemoveTask={removeTask}
          onUpdateTask={updateTask}
          onReorderTasks={reorderTasks}
          onMoveToActive={moveTaskToActive}
          onCopyQueue={copyQueueAsMarkdown}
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
            createBreakTask(minutes);
            setShowTransition(false);
          }}
        />
      </div>
    </div>
  );
}
