import { useState, useEffect } from "react";
import { Task, InsertTask } from "@shared/schema";
import { nanoid } from "nanoid";
import { formatDuration } from "@/lib/time-parser";

const STORAGE_KEY = "focusqueue-tasks";

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);

  // Load tasks from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);

        // Validate that parsed data is an array
        if (!Array.isArray(parsed)) {
          console.warn("Invalid tasks data format in localStorage, expected array");
          return;
        }

        const parsedTasks = parsed
          .filter((task: any) => {
            // Basic validation - must have required fields
            return task && typeof task === 'object' && task.id && task.title && typeof task.duration === 'number';
          })
          .map((task: any) => ({
            ...task,
            createdAt: task.createdAt ? new Date(task.createdAt) : new Date(),
            completedAt: task.completedAt ? new Date(task.completedAt) : undefined,
            timeSpent: typeof task.timeSpent === 'number' ? task.timeSpent : 0,
            completed: typeof task.completed === 'boolean' ? task.completed : false,
            skippedCount: typeof task.skippedCount === 'number' ? task.skippedCount : 0,
          }));

        setTasks(parsedTasks);
      }
    } catch (error) {
      console.warn("Could not load tasks from localStorage:", error);
      // Clear corrupted data
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  // Save tasks to localStorage whenever tasks change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
      console.warn("Could not save tasks to localStorage:", error);
    }
  }, [tasks]);

  const addTask = (insertTask: InsertTask, shouldAutoStart: boolean = false) => {
    const newTask: Task = {
      ...insertTask,
      id: nanoid(),
      completed: false,
      skippedCount: 0,
      isBreak: false,
      createdAt: new Date(),
      timeSpent: 0,
      autoStart: shouldAutoStart, // Add flag for auto-starting
    };
    setTasks(prev => {
      const activeTasks = prev.filter(task => !task.completed);
      const completedTasks = prev.filter(task => task.completed);
      const currentTask = activeTasks[0];
      
      // If there's no active task, make this the current task
      if (!currentTask) {
        return [newTask, ...completedTasks];
      }
      
      // Otherwise, add it to the end of the queue
      const queuedTasks = activeTasks.slice(1);
      return [currentTask, ...queuedTasks, newTask, ...completedTasks];
    });
    return newTask;
  };

  const removeTask = (taskId: string) => {
    setTasks(prev => prev.filter(task => task.id !== taskId));
  };

  const completeTask = (taskId: string, timeSpent?: number) => {
    setTasks(prev => prev.map(task => 
      task.id === taskId ? { 
        ...task, 
        completed: true,
        completedAt: new Date(),
        timeSpent: timeSpent || task.timeSpent
      } : task
    ));
  };

  const doneTask = (taskId: string, timeSpent: number) => {
    // Use immediate logging approach via helper function
    logWorkSession(taskId, timeSpent, 'completed');
    
    // Remove original task from active list
    setTasks(prev => prev.filter(t => t.id !== taskId));
  };

  const logTimeSpent = (taskId: string, timeSpent: number) => {
    setTasks(prev => prev.map(task => 
      task.id === taskId ? { 
        ...task, 
        timeSpent: Number(timeSpent.toFixed(2))
      } : task
    ));
  };

  // New function: Immediately create a work session log entry
  const logWorkSession = (taskId: string, timeSpent: number, status: 'completed' | 'skipped' | 'paused' | 'switched') => {
    if (timeSpent <= 0) return; // Don't log sessions with no time
    
    const originalTask = tasks.find(task => task.id === taskId);
    if (!originalTask) return;
    
    // Create a new log entry for this work session
    const sessionLog: Task = {
      ...originalTask,
      id: nanoid(), // New unique ID for the log entry
      completed: true, // Mark as completed (it's a log entry)
      completedAt: new Date(),
      timeSpent: Number(timeSpent.toFixed(2)),
      title: `${originalTask.title}${status === 'completed' ? '' : ` (${status})`}`, // Add status indicator
    };
    
    // Add to the beginning of completed tasks
    setTasks(prev => {
      const activeTasks = prev.filter(task => !task.completed);
      const completedTasks = prev.filter(task => task.completed);
      return [...activeTasks, sessionLog, ...completedTasks];
    });
  };

  const updateTask = (taskId: string, updates: Partial<InsertTask>) => {
    setTasks(prev => prev.map(task => 
      task.id === taskId ? { ...task, ...updates } : task
    ));
  };

  const updateTaskTitle = (id: string, title: string, duration?: number) => {
    updateTask(id, { 
      title,
      duration: duration !== undefined ? duration : undefined
    });
  };

  const reorderTasks = (startIndex: number, endIndex: number) => {
    setTasks(prev => {
      const activeTasks = prev.filter(task => !task.completed);
      const completedTasks = prev.filter(task => task.completed);
      const currentTask = activeTasks[0];
      const queuedTasks = activeTasks.slice(1);
      
      // Reorder only the queued tasks
      const reorderedQueue = Array.from(queuedTasks);
      const [removed] = reorderedQueue.splice(startIndex, 1);
      reorderedQueue.splice(endIndex, 0, removed);
      
      // Rebuild the full task list
      return currentTask 
        ? [currentTask, ...reorderedQueue, ...completedTasks]
        : [...reorderedQueue, ...completedTasks];
    });
  };

  const skipCurrentTask = (timeSpent?: number) => {
    setTasks(prev => {
      const activeTasks = prev.filter(task => !task.completed);
      if (activeTasks.length === 0) return prev;
      
      const currentTask = activeTasks[0];
      
      // Log this work session immediately if there was time spent
      if (timeSpent && timeSpent > 0) {
        logWorkSession(currentTask.id, timeSpent, 'skipped');
      }
      
      // Update current task skip count and move to end
      const updatedTask = { 
        ...currentTask, 
        skippedCount: currentTask.skippedCount + 1,
        timeSpent: 0 // Reset time spent for fresh start
      };
      
      // Move to end
      const otherTasks = prev.filter(task => task.id !== currentTask.id);
      return [...otherTasks, updatedTask];
    });
  };

  const clearCompletedTasks = () => {
    setTasks(prev => prev.filter(task => !task.completed));
  };

  const clearAllTasks = () => {
    setTasks([]);
  };

  const copyCompletedTasksAsMarkdown = () => {
    // Reverse the order for chronological display (oldest first, newest last)
    const reversedTasks = [...completedTasks].reverse();

    // Group tasks by day - filter out tasks without completedAt
    const groupedTasks = reversedTasks.reduce((groups: { [key: string]: typeof completedTasks }, task) => {
      // Skip tasks without valid completedAt
      if (!task.completedAt || !(task.completedAt instanceof Date) || isNaN(task.completedAt.getTime())) {
        return groups;
      }

      const dayKey = task.completedAt.toLocaleDateString();
      if (!groups[dayKey]) {
        groups[dayKey] = [];
      }
      groups[dayKey].push(task);
      return groups;
    }, {});

    // Build markdown with day headers and tasks
    const markdownSections = Object.entries(groupedTasks).map(([date, dayTasks]) => {
      const dayHeader = `## ${date}`;
      const taskLines = dayTasks.map(task => {
        const timeSpentText = `${Math.round(task.timeSpent)}min`;
        const plannedText = formatDuration(task.duration);

        // Calculate start and end times - validate all inputs
        let timeRange = '';
        if (task.completedAt && task.completedAt instanceof Date && !isNaN(task.completedAt.getTime())) {
          const timeSpentMs = (task.timeSpent || 0) * 60 * 1000;
          const startTime = new Date(task.completedAt.getTime() - timeSpentMs);

          // Validate start time is valid
          if (!isNaN(startTime.getTime())) {
            try {
              timeRange = `${startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} → ${task.completedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
            } catch (e) {
              timeRange = ''; // Fallback to empty if time formatting fails
            }
          }
        }

        return `- ✓ ${task.title}${timeRange ? ' - ' + timeRange : ''} - Planned: ${plannedText}, Actual: ${timeSpentText}`;
      });

      return [dayHeader, ...taskLines].join('\n');
    });

    const markdown = markdownSections.join('\n\n');

    if (markdown.trim()) {
      navigator.clipboard.writeText(markdown);
      return markdown;
    }
    return '';
  };

  const moveTaskToActive = (taskId: string, currentTimeRemaining?: number) => {
    setTasks(prev => {
      const activeTasks = prev.filter(task => !task.completed);
      const currentTask = activeTasks[0];
      const taskToMove = prev.find(task => task.id === taskId);
      
      if (!taskToMove || taskToMove.id === currentTask?.id) {
        return prev;
      }
      
      // If there's time spent on current task, log it as "switched"
      if (currentTask && currentTimeRemaining !== undefined) {
        const originalDuration = currentTask.duration * 60; // Convert to seconds
        const timeSpent = (originalDuration - currentTimeRemaining) / 60; // Convert back to minutes
        
        if (timeSpent > 0) {
          // Use the helper function for consistency
          logWorkSession(currentTask.id, timeSpent, 'switched');
        }
      }
      
      // Remove the task to move from its current position
      const withoutMovedTask = prev.filter(task => task.id !== taskId);
      
      // If there's a current task, increment its skip count and reset its time
      let updatedCurrentTask = null;
      if (currentTask) {
        updatedCurrentTask = {
          ...currentTask,
          skippedCount: currentTask.skippedCount + 1,
          timeSpent: 0 // Reset time spent for fresh start
        };
      }
      
      // Get other tasks
      const completedTasks = withoutMovedTask.filter(task => task.completed);
      const otherActiveTasks = withoutMovedTask.filter(task => 
        !task.completed && task.id !== currentTask?.id
      );
      
      // Reset moved task's time spent for fresh start
      const resetTaskToMove = {
        ...taskToMove,
        timeSpent: 0
      };
      
      // Build result array
      const result = [resetTaskToMove];
      if (updatedCurrentTask) {
        result.push(updatedCurrentTask);
      }
      result.push(...otherActiveTasks, ...completedTasks);
      
      return result;
    });
  };

  const copyQueueAsMarkdown = () => {
    const activeTasks = tasks.filter(task => !task.completed);
    const markdown = activeTasks.map(task => {
      const skippedBadge = task.skippedCount > 0 ? ` (skipped x${task.skippedCount})` : '';
      return `- [ ] ${task.title} - ${formatDuration(task.duration)}${skippedBadge}`;
    }).join('\n');
    
    navigator.clipboard.writeText(markdown);
    return markdown;
  };

  const activeTasks = tasks.filter(task => !task.completed);
  const currentTask = activeTasks[0] || null;
  const queuedTasks = activeTasks.slice(1);
  const completedTasks = tasks.filter(task => task.completed).sort((a, b) => 
    (b.completedAt?.getTime() || 0) - (a.completedAt?.getTime() || 0)
  );

  const createBreakTask = (minutes: number) => {
    const breakTask: Task = {
      id: nanoid(),
      title: "Break",
      duration: minutes === 0 ? 1 : minutes, // Use 1 as placeholder for open-ended breaks
      completed: false,
      skippedCount: 0,
      isBreak: true,
      autoStart: false,
      createdAt: new Date(),
      timeSpent: 0,
    };
    
    setTasks(prev => {
      const activeTasks = prev.filter(task => !task.completed);
      const completedTasks = prev.filter(task => task.completed);
      const currentTask = activeTasks[0];
      const otherTasks = activeTasks.slice(1);
      
      // Add break as new current task, move old current to front of queue
      if (currentTask) {
        return [breakTask, currentTask, ...otherTasks, ...completedTasks];
      } else {
        return [breakTask, ...otherTasks, ...completedTasks];
      }
    });
  };

  return {
    tasks,
    activeTasks,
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
    logWorkSession,
    reorderTasks,
    skipCurrentTask,
    moveTaskToActive,
    copyQueueAsMarkdown,
    copyCompletedTasksAsMarkdown,
    clearCompletedTasks,
    clearAllTasks,
    createBreakTask,
  };
}
