import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';

const ICON_CHOICES = ['🏛️', '🎞️', '🔬', '🧭', '📚', '🎨', '⚡', '🌱', '🛰️', '📐'];
const ACCENTS = ['#2563eb', '#059669', '#d97706', '#dc2626', '#4f46e5', '#334155'];

interface CreateServerModalProps {
  open: boolean;
  onClose: () => void;
}

export const CreateServerModal: React.FC<CreateServerModalProps> = ({ open, onClose }) => {
  const { createServer } = useWorkspace();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🏛️');
  const [accentColor, setAccentColor] = useState('#2563eb');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a name for your server or space.');
      return;
    }
    createServer({ name: name.trim(), icon, accentColor, description: description.trim() });
    setName('');
    setDescription('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Create Server or Space"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200 dark:border-[#27272E]">
          <h2 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF]">
            Create Server / Space
          </h2>
          <button
            type="button"
            aria-label="Close create server modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label htmlFor="new-server-name" className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5">
              Space Name
            </label>
            <input
              id="new-server-name"
              autoFocus
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="e.g. Design Guild or Field Research Lab"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
          </div>

          <div>
            <span className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5">
              Icon
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ICON_CHOICES.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  className={`w-9 h-9 rounded-lg text-base flex items-center justify-center border transition-colors ${
                    icon === ic
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-neutral-200 dark:border-[#27272E] hover:bg-neutral-100 dark:hover:bg-[#232329]'
                  }`}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5">
              Accent Tone
            </span>
            <div className="flex items-center gap-2">
              {ACCENTS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Select accent ${hex}`}
                  onClick={() => setAccentColor(hex)}
                  className={`w-7 h-7 rounded-full transition-transform ${
                    accentColor === hex ? 'ring-2 ring-offset-2 ring-neutral-900 dark:ring-white scale-105' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="new-server-desc" className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5">
              Description (optional)
            </label>
            <textarea
              id="new-server-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this space organize or discuss?"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#232329]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium rounded-lg text-white hover:opacity-95"
              style={{ backgroundColor: accentColor }}
            >
              Create Space
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
