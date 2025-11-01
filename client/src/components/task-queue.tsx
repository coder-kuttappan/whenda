import { useState } from "react";
import { Button } from "@/components/ui/button";
import { X, Play, Copy, Plus } from "lucide-react";
import { Task, InsertTask } from "@shared/schema";
import { formatDuration, parseDuration, parseTimeFromText } from "@/lib/time-parser";
import { addMinutes, format } from "date-fns";
import { TaskLog } from "./task-log";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface TaskQueueProps {
  tasks: Task[];
  completedTasks: Task[];
  activeTaskEndTime?: Date; // When the active task will end
  activeTaskRemainingMinutes?: number; // Remaining time for active task in minutes
  onRemoveTask: (taskId: string) => void;
  onUpdateTask: (taskId: string, updates: Partial<InsertTask>) => void;
  onReorderTasks: (startIndex: number, endIndex: number) => void;
  onMoveToActive: (taskId: string) => void;
  onCopyQueue: () => void;
  onCopyLog: () => string;
  onClearQueue: () => void;
  onClearLog: () => void;
  onAddTask: (task: InsertTask) => void;
}

interface SortableTaskItemProps {
  task: Task;
  index: number;
  isEditing: boolean;
  editTitle: string;
  editDuration: string;
  focusField: 'title' | 'duration';
  onEditStart: (task: Task, field: 'title' | 'duration') => void;
  onEditSave: (taskId: string) => void;
  onEditCancel: () => void;
  onKeyPress: (e: React.KeyboardEvent, taskId: string) => void;
  onRemove: (taskId: string) => void;
  onTitleChange: (value: string) => void;
  onDurationChange: (value: string) => void;
  onMoveToActive: (taskId: string) => void;
}

function SortableTaskItem({ 
  task, 
  index,
  isEditing, 
  editTitle, 
  editDuration, 
  focusField,
  onEditStart, 
  onEditSave, 
  onEditCancel, 
  onKeyPress, 
  onRemove, 
  onTitleChange, 
  onDurationChange,
  onMoveToActive
}: SortableTaskItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div className="flex items-center">
      {/* Drag Handle - outside margin */}
      <div 
        {...attributes}
        {...listeners}
        className="p-1 mr-3 cursor-grab active:cursor-grabbing hover:bg-gray-100 rounded flex flex-col items-center justify-center touch-manipulation"
        title="Drag to reorder"
      >
        <div className="w-4 h-0.5 bg-gray-400 rounded mb-1"></div>
        <div className="w-4 h-0.5 bg-gray-400 rounded"></div>
      </div>
      
      {/* Task Content */}
      <div
        ref={setNodeRef}
        style={style}
        className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 transition-all duration-300 hover:shadow-md hover:-translate-y-1 flex-1"
      >
        <div className="flex items-center justify-between">
          <div className="flex-1">
          {isEditing ? (
            <div className="space-y-2">
              <input
                type="text"
                value={editTitle}
                onChange={(e) => onTitleChange(e.target.value)}
                onKeyDown={(e) => onKeyPress(e, task.id)}
                onBlur={() => onEditSave(task.id)}
                className="w-full font-medium text-gray-900 bg-transparent border-b border-gray-300 focus:border-blue-500 outline-none"
                autoFocus={focusField === 'title'}
                placeholder="Task title"
              />
              <input
                type="text"
                value={editDuration}
                onChange={(e) => onDurationChange(e.target.value)}
                onKeyDown={(e) => onKeyPress(e, task.id)}
                onBlur={() => onEditSave(task.id)}
                onFocus={(e) => e.target.select()}
                className="text-sm text-gray-500 bg-transparent border-b border-gray-300 focus:border-blue-500 outline-none"
                autoFocus={focusField === 'duration'}
                placeholder="Duration (e.g., 25m, 1h)"
              />
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2">
                <h4 
                  className="font-medium text-gray-900 hover:text-blue-600 transition-colors cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditStart(task, 'title');
                  }}
                >
                  {task.title}
                </h4>
                {task.skippedCount > 0 && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800">
                    skipped x{task.skippedCount}
                  </span>
                )}
              </div>
              <div 
                className="text-sm text-gray-500 mt-1 hover:text-blue-500 transition-colors cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onEditStart(task, 'duration');
                }}
              >
                {formatDuration(task.duration)}
              </div>
              {(task as any).startTime && (task as any).endTime && (
                <div className="text-xs text-gray-500 mt-1">
                  {format((task as any).startTime, 'h:mm a')} → {format((task as any).endTime, 'h:mm a')}
                </div>
              )}
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-2">
          {!isEditing && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onMoveToActive(task.id);
                }}
                className="text-green-600 hover:text-green-800 hover:bg-green-50 transition-colors p-1"
                title="Start this task now"
              >
                <Play className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onRemove(task.id);
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors p-1"
              >
                <X className="w-4 h-4" />
              </Button>
            </>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Utility functions for time calculations
function calculateTotalListTime(tasks: Task[]): number {
  return tasks.reduce((total, task) => total + task.duration, 0);
}

function calculateTotalRemainingTime(tasks: Task[], activeTaskRemainingMinutes?: number): number {
  const queueTime = calculateTotalListTime(tasks);
  const activeTime = activeTaskRemainingMinutes || 0;
  return queueTime + activeTime;
}

function calculateQueueEndTime(tasks: Task[], activeTaskEndTime?: Date): Date | null {
  if (tasks.length === 0) return null;
  if (!activeTaskEndTime) return null; // In overtime mode - no predictable queue end time
  
  // Normal mode - calculate queue end time
  const startTime = activeTaskEndTime;
  
  // Add up all task durations
  const totalMinutes = calculateTotalListTime(tasks);
  
  // Return end time
  return addMinutes(startTime, totalMinutes);
}

function calculateTaskStartEndTimes(tasks: Task[], activeTaskEndTime?: Date) {
  if (!activeTaskEndTime) {
    // In overtime mode - don't show cascading times
    return tasks.map((task, index) => ({
      ...task,
      isFirst: index === 0,
      isLast: index === tasks.length - 1
      // No startTime/endTime properties = no cascading display
    }));
  }
  
  // Normal mode - show cascading times
  let currentTime = activeTaskEndTime;
  
  return tasks.map((task, index) => {
    const startTime = new Date(currentTime);
    const endTime = addMinutes(startTime, task.duration);
    currentTime = endTime; // Next task starts when this one ends
    return {
      ...task,
      startTime,
      endTime,
      isFirst: index === 0,
      isLast: index === tasks.length - 1
    };
  });
}

export function TaskQueue({ tasks, completedTasks, activeTaskEndTime, activeTaskRemainingMinutes, onRemoveTask, onUpdateTask, onReorderTasks, onMoveToActive, onCopyQueue, onCopyLog, onClearQueue, onClearLog, onAddTask }: TaskQueueProps) {
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDuration, setEditDuration] = useState("");
  const [focusField, setFocusField] = useState<'title' | 'duration'>('title');
  const [pasteText, setPasteText] = useState("");
  const [showPasteArea, setShowPasteArea] = useState(false);
  const [activeTab, setActiveTab] = useState<'queue' | 'log'>('queue');

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleEditStart = (task: Task, field: 'title' | 'duration' = 'title') => {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditDuration(formatDuration(task.duration));
    setFocusField(field);
  };

  const handleEditSave = (taskId: string) => {
    let finalTitle = editTitle.trim();
    let finalDuration = parseDuration(editDuration);

    // Check if title contains duration (like when creating tasks)
    const parsed = parseTimeFromText(editTitle);
    if (parsed && parsed.taskTitle && parsed.taskTitle.trim() && parsed.duration > 0) {
      finalTitle = parsed.taskTitle.trim();
      finalDuration = parsed.duration;
    }

    // Also check if duration field has natural language
    const durationParsed = parseTimeFromText(editDuration);
    if (durationParsed && durationParsed.duration > 0) {
      finalDuration = durationParsed.duration;
    }

    // Validate: title must not be empty and duration must be positive
    if (finalTitle && finalTitle.length > 0 && finalDuration > 0) {
      onUpdateTask(taskId, {
        title: finalTitle,
        duration: finalDuration
      });
    } else {
      // Show feedback that validation failed (could add a toast notification here)
      console.warn('Task validation failed: title or duration invalid');
    }

    setEditingTaskId(null);
    setEditTitle("");
    setEditDuration("");
  };

  const handleEditCancel = () => {
    setEditingTaskId(null);
    setEditTitle("");
    setEditDuration("");
  };

  const handleKeyPress = (e: React.KeyboardEvent, taskId: string) => {
    if (e.key === 'Enter') {
      handleEditSave(taskId);
    } else if (e.key === 'Escape') {
      handleEditCancel();
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      const oldIndex = tasks.findIndex(task => task.id === active.id);
      const newIndex = tasks.findIndex(task => task.id === over.id);
      onReorderTasks(oldIndex, newIndex);
    }
  };

  const handlePasteTasks = () => {
    if (!pasteText.trim()) return;
    
    const lines = pasteText.split('\n').filter(line => line.trim());
    
    // Parse all tasks first
    const tasksToAdd = lines.map(line => {
      // Clean up markdown, bullet points, and checkboxes
      const cleanLine = line
        .replace(/^[-*+•]\s*/, '') // Remove bullet points
        .replace(/^\d+\.\s*/, '') // Remove numbered lists
        .replace(/^-\s*\[\s*\]\s*/, '') // Remove unchecked checkboxes "- [ ]"
        .replace(/^-\s*\[x\]\s*/i, '') // Remove checked checkboxes "- [x]"
        .replace(/^\[\s*\]\s*/, '') // Remove standalone checkboxes "[ ]"
        .replace(/^\[x\]\s*/i, '') // Remove standalone checked "[ x ]"
        .trim();
      
      if (cleanLine) {
        const parsed = parseTimeFromText(cleanLine);
        if (parsed && parsed.taskTitle && parsed.duration > 0) {
          return {
            title: parsed.taskTitle,
            duration: parsed.duration
          };
        } else {
          // If no duration found, default to 25 minutes
          return {
            title: cleanLine,
            duration: 25
          };
        }
      }
      return null;
    }).filter(Boolean);
    
    // Add tasks in correct order - first task should become active
    tasksToAdd.forEach(task => {
      if (task) {
        onAddTask(task);
      }
    });
    
    setPasteText("");
    setShowPasteArea(false);
  };

  return (
    <div className="space-y-3">
      {/* Tab Headers */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setActiveTab('queue')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'queue'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Queue
        </button>
        <button
          onClick={() => setActiveTab('log')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'log'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Log
        </button>
      </div>

      {/* Content based on active tab */}
      {activeTab === 'queue' ? (
        <div>
          {/* Queue Header with Total Time */}
          <div className="flex items-center justify-between mb-4">
            <div>
              {(() => {
                const endTime = calculateQueueEndTime(tasks, activeTaskEndTime);
                return endTime ? (
                  <p className="text-sm font-bold text-gray-900">
                    Finish at {format(endTime, 'h:mm a')}
                  </p>
                ) : (
                  <h3 className="text-lg font-semibold text-gray-900">Queue</h3>
                );
              })()}
              {(tasks.length > 0 || activeTaskRemainingMinutes) && (
                <p className="text-sm text-gray-600">
                  Total time: {formatDuration(calculateTotalRemainingTime(tasks, activeTaskRemainingMinutes))}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowPasteArea(!showPasteArea)}
                className="flex items-center gap-2"
              >
                <Plus size={14} />
                Add Tasks
              </Button>
              {tasks.length > 0 && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onCopyQueue}
                    className="flex items-center gap-1 px-2 py-1 h-7 text-xs"
                  >
                    <Copy size={12} />
                    Copy
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (window.confirm('Clear all tasks in queue? This cannot be undone.')) {
                        onClearQueue();
                      }
                    }}
                    className="flex items-center gap-1 px-2 py-1 h-7 text-xs text-gray-600 hover:text-gray-800"
                  >
                    <X size={12} />
                    Clear
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Add Tasks Area */}
          {showPasteArea && (
            <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-3 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Write or paste tasks (markdown, bullets, or line-by-line):
                </label>
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="- Task 1 for 25 minutes&#10;- Task 2 for 1 hour&#10;- Task 3 for 45m"
                  className="w-full h-24 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPasteText("");
                    setShowPasteArea(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handlePasteTasks}
                  disabled={!pasteText.trim()}
                >
                  Add Tasks
                </Button>
              </div>
            </div>
          )}

          {/* Task List or Empty State */}
          {tasks.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No tasks in queue</p>
              <p className="text-sm mt-1">Add tasks using the input above or paste a list</p>
            </div>
          ) : (
            <div className="max-h-96 overflow-y-auto space-y-3">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
                  {calculateTaskStartEndTimes(tasks, activeTaskEndTime).map((task, index) => (
                    <SortableTaskItem
                      key={task.id}
                      task={task}
                      index={index}
                      isEditing={editingTaskId === task.id}
                      editTitle={editTitle}
                      editDuration={editDuration}
                      focusField={focusField}
                      onEditStart={handleEditStart}
                      onEditSave={handleEditSave}
                      onEditCancel={handleEditCancel}
                      onKeyPress={handleKeyPress}
                      onRemove={onRemoveTask}
                      onTitleChange={setEditTitle}
                      onDurationChange={setEditDuration}
                      onMoveToActive={onMoveToActive}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            </div>
          )}
        </div>
      ) : (
        <TaskLog 
          tasks={completedTasks} 
          onCopyLog={onCopyLog}
          onClearLog={onClearLog}
        />
      )}
    </div>
  );
}