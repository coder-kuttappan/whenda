import { Task } from "@shared/schema";
import { formatDuration, formatTimeSpent } from "@/lib/time-parser";
import { Clock, CheckCircle, Copy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format, isToday, isYesterday, isSameDay } from "date-fns";

interface TaskLogProps {
  tasks: Task[];
  onCopyLog: () => string;
  onClearLog: () => void;
}

export function TaskLog({ tasks, onCopyLog, onClearLog }: TaskLogProps) {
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

  // Group tasks by day
  const groupedTasks = tasks.reduce((groups: { [key: string]: Task[] }, task) => {
    if (!task.completedAt) return groups;
    
    const dayKey = format(task.completedAt, 'yyyy-MM-dd');
    if (!groups[dayKey]) {
      groups[dayKey] = [];
    }
    groups[dayKey].push(task);
    return groups;
  }, {});

  // Sort days in reverse chronological order (most recent first)
  const sortedDays = Object.keys(groupedTasks).sort((a, b) => b.localeCompare(a));

  const getDayHeader = (dateString: string) => {
    const date = new Date(dateString);
    if (isToday(date)) return "Today";
    if (isYesterday(date)) return "Yesterday";
    return format(date, 'EEEE, MMMM d, yyyy');
  };

  return (
    <div className="space-y-3">
      {/* Header with actions */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">
          Task Log{" "}
          <span className="text-gray-500 text-base font-normal">
            ({tasks.length} completed)
          </span>
        </h3>
        {tasks.length > 0 && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const result = onCopyLog();
                if (result) {
                  // Show feedback that it was copied
                }
              }}
              className="flex items-center gap-2"
            >
              <Copy size={14} />
              Copy Log
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (window.confirm('Clear all completed tasks from log? This cannot be undone.')) {
                  onClearLog();
                }
              }}
              className="flex items-center gap-2 text-red-600 hover:text-red-800"
            >
              <X size={14} />
              Clear Log
            </Button>
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
        <div className="flex items-center gap-2 text-green-700">
          <Clock className="w-4 h-4" />
          <span className="text-sm font-medium">
            Total time logged: {Math.round(totalTimeSpent)} minutes ({Math.round(totalTimeSpent / 60 * 10) / 10} hours)
          </span>
        </div>
      </div>

      {/* Completed Tasks List - Grouped by Day */}
      <div className="max-h-96 overflow-y-auto space-y-4">
        {sortedDays.map((dayKey) => {
          const dayTasks = groupedTasks[dayKey];
          // Sort tasks within each day by completion time (most recent first)
          const sortedDayTasks = dayTasks.sort((a, b) => {
            if (!a.completedAt || !b.completedAt) return 0;
            return b.completedAt.getTime() - a.completedAt.getTime();
          });

          return (
            <div key={dayKey} className="space-y-3">
              {/* Day Header */}
              <div className="flex items-center">
                <div className="flex-1 h-px bg-gray-200"></div>
                <h4 className="px-3 text-sm font-medium text-gray-600 bg-gray-50">
                  {getDayHeader(dayKey)}
                </h4>
                <div className="flex-1 h-px bg-gray-200"></div>
              </div>

              {/* Tasks for this day */}
              {sortedDayTasks.map((task) => {
                // Calculate start time: completedAt - timeSpent
                const startTime = task.completedAt ? new Date(task.completedAt.getTime() - (task.timeSpent * 60 * 1000)) : null;
                const endTime = task.completedAt;

                return (
                  <div
                    key={task.id}
                    className="bg-white rounded-lg shadow-sm border border-green-200 p-4 transition-all duration-300"
                  >
                    <div className="flex items-start justify-between">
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
                            Actual: {formatTimeSpent(task.timeSpent)}
                          </div>
                          {startTime && endTime && (
                            <div>
                              {format(startTime, 'h:mm a')} → {format(endTime, 'h:mm a')}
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
                            ? `+${formatTimeSpent(task.timeSpent - task.duration)} over`
                            : task.timeSpent >= task.duration * 0.8
                            ? 'Good focus'
                            : 'Quick finish'
                          }
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}