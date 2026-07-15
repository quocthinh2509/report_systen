'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { BookOpen, ChevronDown, ChevronRight, Plus, Edit3, Layers, Upload } from 'lucide-react';

interface Indicator {
  id: number;
  competency_id: number;
  level: number;
  content: string;
  sort_order: number;
}

interface Signal {
  id: number;
  competency_id: number;
  level: number;
  content: string;
  sort_order: number;
}

interface Competency {
  id: number;
  name: string;
  definition: string;
  competency_group_id: number;
  indicators: Indicator[];
  signals: Signal[];
}

interface Group {
  id: number;
  name: string;
  sort_order: number;
  competencies: Competency[];
}

export default function FrameworkPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedGroups, setExpandedGroups] = useState<Set<number>>(new Set());
  const [showAddGroup, setShowAddGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [showAddComp, setShowAddComp] = useState<number | null>(null);
  const [newCompName, setNewCompName] = useState('');
  const [newCompDef, setNewCompDef] = useState('');
  const [importing, setImporting] = useState(false);

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/framework/import-xlsx', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Có lỗi xảy ra khi import');
      }

      alert(data.message || 'Import thành công!');
      fetchGroups();
    } catch (error: any) {
      alert(error.message || 'Có lỗi xảy ra');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const fetchGroups = useCallback(async () => {
    const res = await fetch('/api/framework');
    const data = await res.json();
    setGroups(data);
    setLoading(false);
    // Auto-expand all groups on first load
    if (data.length > 0) {
      setExpandedGroups(new Set(data.map((g: Group) => g.id)));
    }
  }, []);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const toggleGroup = (id: number) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const addGroup = async () => {
    if (!newGroupName.trim()) return;
    await fetch('/api/framework', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'group', name: newGroupName, sort_order: groups.length + 1 }),
    });
    setNewGroupName('');
    setShowAddGroup(false);
    fetchGroups();
  };

  const addCompetency = async (groupId: number) => {
    if (!newCompName.trim() || !newCompDef.trim()) return;
    await fetch('/api/framework', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'competency',
        competency_group_id: groupId,
        name: newCompName,
        definition: newCompDef,
      }),
    });
    setNewCompName('');
    setNewCompDef('');
    setShowAddComp(null);
    fetchGroups();
  };

  const totalCompetencies = groups.reduce((sum, g) => sum + g.competencies.length, 0);

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Khung năng lực</h1>
          <p className="text-sm text-gray-400 mt-1">
            {groups.length} nhóm · {totalCompetencies} năng lực
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className={`btn-secondary flex items-center gap-2 text-sm cursor-pointer whitespace-nowrap ${importing ? 'opacity-50 pointer-events-none' : ''}`}>
            <Upload className="w-4 h-4" />
            {importing ? 'Đang import...' : 'Import Excel'}
            <input
              type="file"
              accept=".xlsx"
              onChange={handleExcelImport}
              className="hidden"
              disabled={importing}
            />
          </label>
          <button
            onClick={() => setShowAddGroup(!showAddGroup)}
            className="btn-primary flex items-center gap-2 text-sm"
          >
            <Plus className="w-4 h-4" />
            Thêm nhóm
          </button>
        </div>
      </div>

      {/* Add Group Form */}
      {showAddGroup && (
        <div className="glass-card p-5 mb-6 animate-fadeIn">
          <h3 className="text-sm font-semibold text-white mb-3">Thêm nhóm năng lực</h3>
          <div className="flex gap-3">
            <input
              type="text"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              className="input-field flex-1"
              placeholder="Tên nhóm năng lực..."
              onKeyDown={(e) => e.key === 'Enter' && addGroup()}
            />
            <button onClick={addGroup} className="btn-primary text-sm">Thêm</button>
            <button onClick={() => setShowAddGroup(false)} className="btn-secondary text-sm">Hủy</button>
          </div>
        </div>
      )}

      {/* Groups Tree */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="glass-card p-6">
              <div className="skeleton h-6 w-48 mb-4" />
              <div className="space-y-2">
                {[1, 2, 3].map(j => <div key={j} className="skeleton h-10 w-full" />)}
              </div>
            </div>
          ))}
        </div>
      ) : groups.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <BookOpen className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-300 mb-2">Chưa có khung năng lực</h3>
          <p className="text-sm text-gray-500">Thêm nhóm năng lực đầu tiên</p>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((group, gIdx) => {
            const isExpanded = expandedGroups.has(group.id);
            return (
              <div
                key={group.id}
                className="glass-card overflow-hidden"
                style={{ animationDelay: `${gIdx * 60}ms` }}
              >
                {/* Group Header */}
                <button
                  onClick={() => toggleGroup(group.id)}
                  className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-white/[0.02] transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/15 flex items-center justify-center">
                    <Layers className="w-4 h-4 text-indigo-400" />
                  </div>
                  <div className="flex-1">
                    <span className="text-sm font-semibold text-white">{group.name}</span>
                    <span className="text-xs text-gray-500 ml-2">
                      ({group.competencies.length} năng lực)
                    </span>
                  </div>
                  {isExpanded
                    ? <ChevronDown className="w-4 h-4 text-gray-500" />
                    : <ChevronRight className="w-4 h-4 text-gray-500" />
                  }
                </button>

                {/* Competencies List */}
                {isExpanded && (
                  <div className="border-t border-white/[0.04] px-5 py-3 space-y-1 animate-fadeIn">
                    {group.competencies.map((comp) => (
                      <Link
                        key={comp.id}
                        href={`/framework/${comp.id}`}
                        className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-white/[0.04] transition-all group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-cyan-500/10 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-cyan-400">{comp.id}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-sm text-white group-hover:text-indigo-300 transition-colors">
                            {comp.name}
                          </span>
                          {comp.definition && (
                            <p className="text-xs text-gray-500 truncate mt-0.5">{comp.definition}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="badge badge-neutral text-[10px]">
                            {comp.indicators.length} indicators
                          </span>
                          {comp.signals.length > 0 && (
                            <span className="badge text-[10px]" style={{ background: 'rgba(245, 158, 11, 0.1)', color: 'rgb(245, 158, 11)' }}>
                              {comp.signals.length} signals
                            </span>
                          )}
                          <Edit3 className="w-3.5 h-3.5 text-gray-600 group-hover:text-indigo-400 transition-colors" />
                        </div>
                      </Link>
                    ))}

                    {/* Add Competency */}
                    {showAddComp === group.id ? (
                      <div className="px-4 py-3 space-y-3 animate-fadeIn">
                        <input
                          type="text"
                          value={newCompName}
                          onChange={(e) => setNewCompName(e.target.value)}
                          className="input-field"
                          placeholder="Tên năng lực..."
                        />
                        <input
                          type="text"
                          value={newCompDef}
                          onChange={(e) => setNewCompDef(e.target.value)}
                          className="input-field"
                          placeholder="Định nghĩa năng lực (*)..."
                        />
                        <div className="flex gap-2">
                          <button onClick={() => addCompetency(group.id)} className="btn-primary text-xs">Thêm</button>
                          <button onClick={() => setShowAddComp(null)} className="btn-secondary text-xs">Hủy</button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => setShowAddComp(group.id)}
                        className="flex items-center gap-2 px-4 py-2 text-xs text-gray-500 hover:text-indigo-400 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Thêm năng lực
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
