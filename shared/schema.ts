import { z } from "zod";

export const taskSchema = z.object({
  id: z.string(),
  title: z.string().min(1, "Task title is required"),
  duration: z.number().min(1, "Duration must be at least 1 minute"),
  completed: z.boolean().default(false),
  skippedCount: z.number().default(0),
  isBreak: z.boolean().default(false),
  autoStart: z.boolean().default(false),
  createdAt: z.date().default(() => new Date()),
  completedAt: z.date().optional(),
  timeSpent: z.number().default(0), // in minutes
});

export const insertTaskSchema = taskSchema.omit({
  id: true,
  completed: true,
  skippedCount: true,
  isBreak: true,
  autoStart: true,
  createdAt: true,
  completedAt: true,
  timeSpent: true,
});

export type Task = z.infer<typeof taskSchema>;
export type InsertTask = z.infer<typeof insertTaskSchema>;

export const timerStateSchema = z.object({
  isRunning: z.boolean(),
  isPaused: z.boolean(),
  timeRemaining: z.number(), // in seconds
  currentTaskId: z.string().nullable(),
});

export type TimerState = z.infer<typeof timerStateSchema>;
