import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus } from "lucide-react";
import { parseTimeFromText } from "@/lib/time-parser";
import { InsertTask } from "@shared/schema";

interface TaskInputProps {
  onAddTask: (task: InsertTask) => void;
}

export function TaskInput({ onAddTask }: TaskInputProps) {
  const [input, setInput] = useState("");

  const handleSubmit = () => {
    const trimmedInput = input.trim();
    if (!trimmedInput) return;

    const parsed = parseTimeFromText(trimmedInput);
    
    if (parsed) {
      onAddTask({
        title: parsed.taskTitle,
        duration: parsed.duration,
      });
      setInput("");
    } else {
      // If no time is found, default to 25 minutes (Pomodoro)
      onAddTask({
        title: trimmedInput,
        duration: 25,
      });
      setInput("");
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSubmit();
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
      <div className="flex gap-3">
        <Input
          type="text"
          placeholder="Enter Task"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={handleKeyPress}
          className="flex-1 px-4 py-4 text-base border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
          data-testid="input-task"
        />
        <Button
          onClick={handleSubmit}
          className="px-6 py-4 bg-primary text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          data-testid="button-add-task"
        >
          <Plus className="w-5 h-5" />
        </Button>
      </div>
      <div className="mt-3 text-xs text-gray-500">
        Add time at the end: "45m", "45 min", or "45 minutes"
      </div>
    </div>
  );
}
