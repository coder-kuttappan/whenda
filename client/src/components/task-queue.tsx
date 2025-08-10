import { useState } from "react";
import { Button } from "@/components/ui/button";
import { X, Play, Copy, Plus } from "lucide-react";
import { Task, InsertTask } from "@shared/schema";
import { formatDuration, parseDuration, parseTimeFromText } from "@/lib/time-parser";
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
  onRemoveTask: (taskId: string) => void;
  onUpdateTask: (taskId: string, updates: Partial<InsertTask>) => void;
  onReorderTasks: (startIndex: number, endIndex: number) => void;
  onMoveToActive: (taskId: string) => void;
  onCopyQueue: () => void;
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
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 transition-all duration-300 hover:shadow-md hover:-translate-y-1 cursor-grab active:cursor-grabbing"
    >
      <div className="flex items-center justify-between">
        <div className="flex-1"
             onClick={(e) => e.stopPropagation()}>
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
            <div className="cursor-pointer">
              <div className="flex items-center gap-2">
                <h4 
                  className="font-medium text-gray-900 hover:text-blue-600 transition-colors"
                  onClick={() => onEditStart(task, 'title')}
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
                className="text-sm text-gray-500 mt-1 hover:text-blue-500 transition-colors"
                onClick={() => onEditStart(task, 'duration')}
              >
                {formatDuration(task.duration)}
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2"
             onClick={(e) => e.stopPropagation()}>
          <span className="bg-blue-100 text-blue-800 text-xs font-medium px-2 py-1 rounded-full">
            #{index + 2}
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onMoveToActive(task.id);
            }}
            className="w-6 h-6 bg-green-500 hover:bg-green-600 rounded-full flex items-center justify-center text-white transition-colors"
            title="Move to active"
          >
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" transform="rotate(-90 10 10)" />
            </svg>
          </button>
          {!isEditing && (
            <Button
              variant="ghost"
              size="sm"
              onMouseDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onRemove(task.id);
              }}
              className="text-gray-400 hover:text-red-500 transition-colors p-1"
            >
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function TaskQueue({ tasks, onRemoveTask, onUpdateTask, onReorderTasks, onMoveToActive, onCopyQueue, onAddTask }: TaskQueueProps) {
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDuration, setEditDuration] = useState("");
  const [focusField, setFocusField] = useState<'title' | 'duration'>('title');
  const [pasteText, setPasteText] = useState("");
  const [showPasteArea, setShowPasteArea] = useState(false);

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
    
    lines.forEach(line => {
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
          onAddTask({
            title: parsed.taskTitle,
            duration: parsed.duration
          });
        } else {
          // If no duration found, default to 25 minutes
          onAddTask({
            title: cleanLine,
            duration: 25
          });
        }
      }
    });
    
    setPasteText("");
    setShowPasteArea(false);
  };

  if (tasks.length === 0) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">
            Queue{" "}
            <span className="text-gray-500 text-base font-normal">
              (0 tasks)
            </span>
          </h3>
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
          </div>
        </div>

        {showPasteArea && (
          <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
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
        
        <div className="text-center py-8 text-gray-500">
          <p>No tasks in queue</p>
          <p className="text-sm mt-1">Add tasks using the input above or paste a list</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">
          Queue{" "}
          <span className="text-gray-500 text-base font-normal">
            ({tasks.length} task{tasks.length === 1 ? "" : "s"})
          </span>
        </h3>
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
          <Button
            variant="outline"
            size="sm"
            onClick={onCopyQueue}
            className="flex items-center gap-2"
          >
            <Copy size={14} />
            Copy Queue
          </Button>
        </div>
      </div>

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

      <div className="max-h-96 overflow-y-auto space-y-3">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
            {tasks.map((task, index) => (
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
    </div>
  );
}