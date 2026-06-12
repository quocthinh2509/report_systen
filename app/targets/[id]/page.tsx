'use client';

import { useState, useEffect, useCallback, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, X, Save } from 'lucide-react';

interface Competency {
  id: number;
  name: string;
  definition: string;
  group_name: string;
  group_sort_order: number;
  competency_group_id: number;
}

interface TargetDetail {
  id: number;
  name: string;
  description: string;
  competencies: Competency[];
}

interface AllCompetency {
  id: number;
  name: string;
  definition: string;
  competency_group_id: number;
}

interface Group {
  id: number;
  name: string;
  competencies: AllCompetency[];
}

export default function TargetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [target, setTarget] = useState<TargetDetail | null>(null);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(async () => {
    const [targetRes, frameworkRes] = await Promise.all([
      fetch(`/api/targets/${id}`),
      fetch('/api/framework'),
    ]);
    const targetData = await targetRes.json();
    const frameworkData = await frameworkRes.json();

    setTarget(targetData);
    setAllGroups(frameworkData);
    setSelectedIds(new Set(targetData.competencies.map((c: Competency) => c.id)));
    setLoading(false);
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const toggleCompetency = (compId: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(compId)) {
        next.delete(compId);
      } else {
        next.add(compId);
      }
      return next;
    });
  };

  const saveMapping = async () => {
    setSaving(true);
    await fetch(`/api/targets/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ competency_ids: Array.from(selectedIds) }),
    });
    setSaving(false);
    fetchData();
  };

  if (loading) {
    return (
      <div className="animate-fadeIn">
        <div className="skeleton h-8 w-64 mb-4" />
        <div className="skeleton h-4 w-48 mb-8" />
        <div className="glass-card p-6">
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map(i => <div key={i} className="skeleton h-12 w-full" />)}
          </div>
        </div>
      </div>
    );
  }

  if (!target) return <div className="text-gray-400">Không tìm thấy đối tượng</div>;

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <Link href="/targets" className="text-gray-500 hover:text-gray-300 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="text-2xl font-bold text-white">{target.name}</h1>
      </div>
      <p className="text-sm text-gray-400 mb-8 ml-8">
        {target.description || 'Chọn các năng lực cần đánh giá cho đối tượng này'}
      </p>

      {/* Competency Mapping */}
      <div className="glass-card overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
          <div>
            <h2 className="text-sm font-semibold text-white">Mapping năng lực</h2>
            <p className="text-xs text-gray-500 mt-0.5">{selectedIds.size} năng lực đã chọn</p>
          </div>
          <button
            onClick={saveMapping}
            disabled={saving}
            className="btn-primary flex items-center gap-2 text-sm"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>

        <div className="divide-y divide-white/[0.04]">
          {allGroups.map((group) => (
            <div key={group.id} className="px-6 py-4">
              <h3 className="text-xs font-semibold text-indigo-400 uppercase tracking-wider mb-3">
                {group.name}
              </h3>
              <div className="space-y-2">
                {group.competencies.map((comp) => {
                  const isSelected = selectedIds.has(comp.id);
                  return (
                    <button
                      key={comp.id}
                      onClick={() => toggleCompetency(comp.id)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200 ${
                        isSelected
                          ? 'bg-indigo-500/10 border border-indigo-500/30'
                          : 'bg-white/[0.02] border border-transparent hover:bg-white/[0.04]'
                      }`}
                    >
                      <div
                        className={`flex-shrink-0 w-5 h-5 rounded-md flex items-center justify-center transition-all ${
                          isSelected
                            ? 'bg-indigo-500 text-white'
                            : 'border border-gray-600'
                        }`}
                      >
                        {isSelected ? <Check className="w-3 h-3" /> : null}
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-sm text-white font-medium">{comp.name}</span>
                        {comp.definition && (
                          <p className="text-xs text-gray-500 mt-0.5 truncate">{comp.definition}</p>
                        )}
                      </div>
                      {isSelected && (
                        <X className="w-4 h-4 text-gray-500 hover:text-red-400 flex-shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
