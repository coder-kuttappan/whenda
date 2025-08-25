import { Task } from "@shared/schema";
import { formatDuration } from "@/lib/time-parser";
import { Clock, CheckCircle } from "lucide-react";

interface TaskLogProps {
  tasks: Task[];
}

export function TaskLog({ tasks }: TaskLogProps) {
  if (tasks.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <CheckCircle className="w-12 h-12 mx-auto mb-4 text-gray-300" />
        <p>No completed tasks yet</p>
        <p className="text-sm mt-1">Tasks you complete will appear here with time tracking</p>
      </div>
    );
  }

  const totalTimeSpent = tasks.reduce((total, task) => total + task.timeSpent, 0);

  return (
    <div className="space-y-3">
      {/* Summary */}
      <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
        <div className="flex items-center gap-2 text-green-700">
          <Clock className="w-4 h-4" />
          <span className="text-sm font-medium">
            Total time logged: {Math.round(totalTimeSpent)} minutes ({Math.round(totalTimeSpent / 60 * 10) / 10} hours)
          </span>
        </div>
      </div>

      {/* Completed Tasks List */}
      <div className="max-h-96 overflow-y-auto space-y-3">
        {tasks.map((task) => (
          <div
            key={task.id}
            className="bg-white rounded-lg shadow-sm border border-green-200 p-4 transition-all duration-300"
          >
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  <h4 className="font-medium text-gray-900">{task.title}</h4>
                </div>
                <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                  <div>
                    Planned: {formatDuration(task.duration)}
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Actual: {Math.round(task.timeSpent)} min
                  </div>
                  {task.completedAt && (
                    <div>
                      Completed: {task.completedAt.toLocaleDateString()} at {task.completedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  )}
                </div>
                {task.skippedCount > 0 && (
                  <div className="mt-1">
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800">
                      was skipped x{task.skippedCount} before completion
                    </span>
                  </div>
                )}
              </div>
              <div className="ml-4">
                <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                  task.timeSpent > task.duration 
                    ? 'bg-orange-100 text-orange-800' 
                    : task.timeSpent >= task.duration * 0.8 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-blue-100 text-blue-800'
                }`}>
                  {task.timeSpent > task.duration 
                    ? `+${Math.round(task.timeSpent - task.duration)}min over`
                    : task.timeSpent >= task.duration * 0.8
                    ? 'Good focus'
                    : 'Quick finish'
                  }
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}