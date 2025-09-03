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
        const parsedTasks = JSON.parse(stored).map((task: any) => ({
          ...task,
          createdAt: new Date(task.createdAt),
          completedAt: task.completedAt ? new Date(task.completedAt) : undefined,
          timeSpent: task.timeSpent || 0, // Handle existing tasks without timeSpent field
        }));
        setTasks(parsedTasks);
      }
    } catch (error) {
      console.warn("Could not load tasks from localStorage:", error);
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
    setTasks(prev => prev.map(task => 
      task.id === taskId ? { 
        ...task, 
        completed: true,
        completedAt: new Date(),
        timeSpent: Number(timeSpent.toFixed(2)) // Keep 2 decimal places instead of rounding to integer
      } : task
    ));
  };

  const logTimeSpent = (taskId: string, timeSpent: number) => {
    setTasks(prev => prev.map(task => 
      task.id === taskId ? { 
        ...task, 
        timeSpent: Number(timeSpent.toFixed(2))
      } : task
    ));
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
      const updatedTask = { 
        ...currentTask, 
        skippedCount: currentTask.skippedCount + 1,
        timeSpent: timeSpent ? Math.round(timeSpent) : currentTask.timeSpent
      };
      
      // Move to end and update skip count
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
    
    // Group tasks by day
    const groupedTasks = reversedTasks.reduce((groups: { [key: string]: typeof completedTasks }, task) => {
      if (!task.completedAt) return groups;
      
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
        
        // Calculate start and end times
        const startTime = task.completedAt ? new Date(task.completedAt.getTime() - (task.timeSpent * 60 * 1000)) : null;
        const endTime = task.completedAt;
        const timeRange = startTime && endTime 
          ? `${startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} → ${endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
          : '';
        
        return `- ✓ ${task.title} - ${timeRange} - Planned: ${plannedText}, Actual: ${timeSpentText}`;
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
      
      // Remove the task to move from its current position
      const withoutMovedTask = prev.filter(task => task.id !== taskId);
      
      // If there's a current task, increment its skip count and add it to front of queue
      let updatedCurrentTask = null;
      if (currentTask) {
        updatedCurrentTask = {
          ...currentTask,
          skippedCount: currentTask.skippedCount + 1
        };
      }
      
      // Get other tasks
      const completedTasks = withoutMovedTask.filter(task => task.completed);
      const otherActiveTasks = withoutMovedTask.filter(task => 
        !task.completed && task.id !== currentTask?.id
      );
      
      // Put the moved task first, then current task (if any), then other active tasks
      const result = [taskToMove];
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
