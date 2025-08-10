import { useState, useEffect } from "react";
import { Task, InsertTask } from "@shared/schema";
import { nanoid } from "nanoid";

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

  const addTask = (insertTask: InsertTask) => {
    const newTask: Task = {
      ...insertTask,
      id: nanoid(),
      completed: false,
      createdAt: new Date(),
    };
    setTasks(prev => [...prev, newTask]);
    return newTask;
  };

  const removeTask = (taskId: string) => {
    setTasks(prev => prev.filter(task => task.id !== taskId));
  };

  const completeTask = (taskId: string) => {
    setTasks(prev => prev.map(task => 
      task.id === taskId ? { ...task, completed: true } : task
    ));
  };

  const updateTask = (taskId: string, updates: Partial<InsertTask>) => {
    setTasks(prev => prev.map(task => 
      task.id === taskId ? { ...task, ...updates } : task
    ));
  };

  const reorderTasks = (startIndex: number, endIndex: number) => {
    setTasks(prev => {
      const result = Array.from(prev);
      const [removed] = result.splice(startIndex, 1);
      result.splice(endIndex, 0, removed);
      return result;
    });
  };

  const activeTasks = tasks.filter(task => !task.completed);
  const currentTask = activeTasks[0] || null;
  const queuedTasks = activeTasks.slice(1);

  return {
    tasks,
    activeTasks,
    currentTask,
    queuedTasks,
    addTask,
    removeTask,
    updateTask,
    completeTask,
    reorderTasks,
  };
}
