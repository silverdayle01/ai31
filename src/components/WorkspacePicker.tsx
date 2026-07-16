import React, { useState } from 'react';
import { AllergenWorkspace } from './SaaSSettings';
import { Search } from 'lucide-react';

interface WorkspacePickerProps {
  workspaces: AllergenWorkspace[];
  onSelect: (workspace: AllergenWorkspace) => void;
  activeId: string;
}

export const WorkspacePicker: React.FC<WorkspacePickerProps> = ({ workspaces, onSelect, activeId }) => {
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const filtered = workspaces.filter(w => w.name.includes(search));
  const active = workspaces.find(w => w.id === activeId) || workspaces[0];

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-3 bg-white border border-stone-200 rounded-xl text-sm"
      >
        <span className="truncate">{active?.name || 'בחר סביבת עבודה'}</span>
        <Search className="w-4 h-4 ml-2" />
      </button>
      {isOpen && (
        <div className="absolute top-full right-0 w-full bg-white border border-stone-200 rounded-xl mt-2 z-50 p-2 shadow-lg">
          <input 
            type="text" 
            value={search} 
            onChange={e => setSearch(e.target.value)}
            placeholder="חיפוש סביבת עבודה..."
            className="w-full p-2 border border-stone-200 rounded-lg text-sm mb-2"
          />
          <div className="max-h-40 overflow-y-auto">
            {filtered.map(w => (
              <button 
                key={w.id} 
                onClick={() => { onSelect(w); setIsOpen(false); }}
                className={`w-full text-right p-2 text-sm rounded-lg hover:bg-stone-100 ${w.id === activeId ? 'bg-indigo-50 font-bold' : ''}`}
              >
                {w.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
