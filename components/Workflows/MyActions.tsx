import React, { useState } from 'react';
import { CheckSquare, Clock, AlertCircle, Plus, CheckCircle2, ExternalLink } from 'lucide-react';
import { TaskItem, Profile } from '@/types';
import { bboxStore } from '@/lib/store';

interface MyActionsProps {
  tasks: TaskItem[];
  currentUser: Profile;
  onRefresh: () => void;
  onNavigateToTopic?: (topicId: string) => void;
}

export function MyActions({ tasks, currentUser, onRefresh, onNavigateToTopic }: MyActionsProps) {
  const [filter, setFilter] = useState<'all' | 'todo' | 'in_progress' | 'completed'>('all');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  const filteredTasks = tasks.filter((t) => {
    if (filter === 'all') return true;
    return t.status === filter;
  });

  const handleToggleTaskStatus = (task: TaskItem) => {
    const nextStatus = task.status === 'completed' ? 'todo' : 'completed';
    bboxStore.updateTaskStatus(task.id, nextStatus);
    onRefresh();
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    // Create task for current user
    bboxStore.createTask(
      't1111111-1111-1111-1111-111111111111',
      currentUser.id,
      newTaskTitle.trim(),
      'normal'
    );
    setNewTaskTitle('');
    setShowAddModal(false);
    onRefresh();
  };

  return (
    <div className="flex-1 bg-[#090E18] p-6 overflow-y-auto space-y-5 select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-amber-400" />
            <span>My Actions & Assigned Tasks</span>
          </h2>
          <p className="text-xs text-slate-400">
            Action items and operational deliverables assigned to {currentUser.full_name}
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold rounded-lg shadow-sm transition"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Action</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 text-xs font-mono">
        {(['all', 'todo', 'in_progress', 'completed'] as const).map((st) => (
          <button
            key={st}
            onClick={() => setFilter(st)}
            className={`px-3 py-1 rounded-md capitalize transition ${
              filter === st
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'bg-[#080D1A] text-slate-400 hover:text-slate-200 border border-[#1E293B]'
            }`}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>

      {showAddModal && (
        <form onSubmit={handleCreateTask} className="p-4 rounded-xl bg-[#0C1322] border border-[#1E293B] space-y-3 max-w-xl">
          <h4 className="text-xs font-semibold text-slate-200">New Personal Action Item</h4>
          <input
            type="text"
            placeholder="e.g. Review GST filing annexures before Friday..."
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            className="w-full bg-[#080D1A] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-3 py-1 text-xs text-slate-400 hover:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs rounded-lg font-semibold"
            >
              Create Action
            </button>
          </div>
        </form>
      )}

      {/* Tasks List */}
      <div className="space-y-2.5 max-w-3xl">
        {filteredTasks.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 bg-[#0C1322] rounded-xl border border-[#1E293B]">
            No action items matching filter.
          </div>
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              className={`p-3.5 rounded-xl border transition flex items-start gap-3 ${
                task.status === 'completed'
                  ? 'bg-[#080D1A]/60 border-[#1E293B]/60 opacity-60'
                  : 'bg-[#0C1322] border-[#1E293B] hover:border-slate-700'
              }`}
            >
              <button
                onClick={() => handleToggleTaskStatus(task)}
                className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center transition shrink-0 ${
                  task.status === 'completed'
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'border-slate-600 hover:border-amber-500'
                }`}
              >
                {task.status === 'completed' && <CheckCircle2 className="w-3.5 h-3.5" />}
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4
                    className={`text-xs font-medium leading-snug ${
                      task.status === 'completed' ? 'line-through text-slate-400' : 'text-slate-200'
                    }`}
                  >
                    {task.title}
                  </h4>

                  <span
                    className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-bold uppercase shrink-0 ${
                      task.priority === 'urgent'
                        ? 'bg-rose-950 text-rose-300 border border-rose-800'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {task.priority}
                  </span>
                </div>

                <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-400 font-mono">
                  <span>Assigned by {task.creator?.full_name}</span>
                  {task.due_date && (
                    <span className="flex items-center gap-1 text-amber-400">
                      <Clock className="w-3 h-3" />
                      Due {new Date(task.due_date).toLocaleDateString()}
                    </span>
                  )}
                  {onNavigateToTopic && (
                    <button
                      onClick={() => onNavigateToTopic(task.topic_id)}
                      className="text-amber-400 hover:underline flex items-center gap-0.5 ml-auto"
                    >
                      <span>Topic</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
