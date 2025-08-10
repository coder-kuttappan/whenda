import { useState } from "react";
import { Button } from "@/components/ui/button";
import { X, Edit3 } from "lucide-react";
import { Task, InsertTask } from "@shared/schema";
import { formatDuration, parseDuration, parseTimeFromText } from "@/lib/time-parser";

interface TaskQueueProps {
  tasks: Task[];
  onRemoveTask: (taskId: string) => void;
  onUpdateTask: (taskId: string, updates: Partial<InsertTask>) => void;
}

export function TaskQueue({ tasks, onRemoveTask, onUpdateTask }: TaskQueueProps) {
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDuration, setEditDuration] = useState("");
  const [focusField, setFocusField] = useState<'title' | 'duration'>('title');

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
    if (parsed) {
      finalTitle = parsed.taskTitle;
      finalDuration = parsed.duration;
    }
    
    if (finalTitle && finalDuration > 0) {
      onUpdateTask(taskId, {
        title: finalTitle,
        duration: finalDuration
      });
    }
    setEditingTaskId(null);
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

  if (tasks.length === 0) {
    return (
      <div className="text-center py-8">
        <div className="text-gray-500">
          <div className="text-lg font-medium mb-2">Queue is empty</div>
          <div className="text-sm">Add more tasks to queue them up</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">
        Queue{" "}
        <span className="text-gray-500 text-base font-normal">
          ({tasks.length} task{tasks.length === 1 ? "" : "s"})
        </span>
      </h3>

      {tasks.map((task, index) => (
        <div
          key={task.id}
          className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 transition-all duration-300 hover:shadow-md hover:-translate-y-1"
        >
          <div className="flex items-center justify-between">
            <div className="flex-1">
              {editingTaskId === task.id ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onKeyDown={(e) => handleKeyPress(e, task.id)}
                    onBlur={() => handleEditSave(task.id)}
                    className="w-full font-medium text-gray-900 bg-transparent border-b border-gray-300 focus:border-blue-500 outline-none"
                    autoFocus={focusField === 'title'}
                    placeholder="Task title"
                  />
                  <input
                    type="text"
                    value={editDuration}
                    onChange={(e) => setEditDuration(e.target.value)}
                    onKeyDown={(e) => handleKeyPress(e, task.id)}
                    onBlur={() => handleEditSave(task.id)}
                    onFocus={(e) => e.target.select()}
                    className="text-sm text-gray-500 bg-transparent border-b border-gray-300 focus:border-blue-500 outline-none"
                    autoFocus={focusField === 'duration'}
                    placeholder="Duration (e.g., 25m, 1h)"
                  />
                </div>
              ) : (
                <div className="cursor-pointer">
                  <h4 
                    className="font-medium text-gray-900 hover:text-blue-600 transition-colors"
                    onClick={() => handleEditStart(task, 'title')}
                  >
                    {task.title}
                  </h4>
                  <div 
                    className="text-sm text-gray-500 mt-1 hover:text-blue-500 transition-colors"
                    onClick={() => handleEditStart(task, 'duration')}
                  >
                    {formatDuration(task.duration)}
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="bg-blue-100 text-blue-800 text-xs font-medium px-2 py-1 rounded-full">
                #{index + 2}
              </span>
              {editingTaskId !== task.id && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onRemoveTask(task.id)}
                  className="text-gray-400 hover:text-red-500 transition-colors p-1"
                >
                  <X className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
