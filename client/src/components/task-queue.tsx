import { useState } from "react";
import { Button } from "@/components/ui/button";
import { X, Edit3, Copy, GripVertical } from "lucide-react";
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
}

interface SortableTaskItemProps {
  task: Task;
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
      className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
    >
      <div className="flex items-center gap-3 flex-1">
        <div 
          {...attributes} 
          {...listeners}
          className="cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600"
        >
          <GripVertical size={16} />
        </div>
        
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
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onMoveToActive(task.id)}
          className="text-green-600 hover:text-green-700 hover:bg-green-50"
          title="Move to active"
        >
          ↑
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onRemove(task.id)}
          className="text-red-600 hover:text-red-700 hover:bg-red-50"
        >
          <X size={16} />
        </Button>
      </div>
    </div>
  );
}

export function TaskQueue({ tasks, onRemoveTask, onUpdateTask, onReorderTasks, onMoveToActive, onCopyQueue }: TaskQueueProps) {
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDuration, setEditDuration] = useState("");
  const [focusField, setFocusField] = useState<'title' | 'duration'>('title');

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
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">
          Queue{" "}
          <span className="text-gray-500 text-base font-normal">
            ({tasks.length} task{tasks.length === 1 ? "" : "s"})
          </span>
        </h3>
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

      <div className="max-h-96 overflow-y-auto space-y-3">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
            {tasks.map((task) => (
              <SortableTaskItem
                key={task.id}
                task={task}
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
