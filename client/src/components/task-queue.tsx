import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { Task } from "@shared/schema";
import { formatDuration } from "@/lib/time-parser";

interface TaskQueueProps {
  tasks: Task[];
  onRemoveTask: (taskId: string) => void;
}

export function TaskQueue({ tasks, onRemoveTask }: TaskQueueProps) {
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
              <h4 className="font-medium text-gray-900">{task.title}</h4>
              <div className="text-sm text-gray-500 mt-1">
                {formatDuration(task.duration)}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="bg-blue-100 text-blue-800 text-xs font-medium px-2 py-1 rounded-full">
                #{index + 2}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onRemoveTask(task.id)}
                className="text-gray-400 hover:text-red-500 transition-colors p-1"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
