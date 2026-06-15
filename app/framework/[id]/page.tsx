'use client';

import { useState, useEffect, useCallback, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Save, Plus, Trash2 } from 'lucide-react';

interface Indicator {
  id: number;
  level: number;
  content: string;
  sort_order: number;
}

interface CompetencyDetail {
  id: number;
  name: string;
  definition: string;
  group: { id: number; name: string };
  indicators: Indicator[];
}

export default function CompetencyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [competency, setCompetency] = useState<CompetencyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [definition, setDefinition] = useState('');
  const [indicators, setIndicators] = useState<{ level: number; content: string; sort_order: number }[]>([]);

  const fetchData = useCallback(async () => {
    const res = await fetch(`/api/framework/${id}`);
    const data = await res.json();
    setCompetency(data);
    setName(data.name);
    setDefinition(data.definition || '');
    setIndicators(
      data.indicators.map((i: Indicator) => ({
        level: i.level,
        content: i.content,
        sort_order: i.sort_order,
      }))
    );
    setLoading(false);
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const addIndicator = () => {
    setIndicators([...indicators, { level: 1, content: '', sort_order: indicators.length }]);
  };

  const removeIndicator = (index: number) => {
    setIndicators(indicators.filter((_, i) => i !== index));
  };

  const updateIndicator = (index: number, content: string) => {
    const updated = [...indicators];
    updated[index] = { ...updated[index], content };
    setIndicators(updated);
  };

  const saveChanges = async () => {
    setSaving(true);
    await fetch(`/api/framework/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, definition, indicators }),
    });
    setSaving(false);
    fetchData();
  };

  if (loading) {
    return (
      <div className="animate-fadeIn space-y-4">
        <div className="skeleton h-8 w-64" />
        <div className="skeleton h-4 w-48" />
        <div className="glass-card p-6">
          <div className="space-y-3">
            {[1, 2, 3, 4].map(i => <div key={i} className="skeleton h-16 w-full" />)}
          </div>
        </div>
      </div>
    );
  }

  if (!competency) return <div className="text-gray-400">Không tìm thấy năng lực</div>;

  if (!competency) return <div className="text-gray-400">Không tìm thấy năng lực</div>;

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <Link href="/framework" className="text-gray-500 hover:text-gray-300 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex-1">
          <span className="badge badge-primary text-[10px] mb-1">{competency.group?.name}</span>
          <h1 className="text-2xl font-bold text-white">{competency.name}</h1>
        </div>
        <button
          onClick={saveChanges}
          disabled={saving}
          className="btn-primary flex items-center gap-2 text-sm"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
        </button>
      </div>

      {/* Basic Info */}
      <div className="glass-card p-5 mb-6 ml-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Tên năng lực</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Định nghĩa</label>
            <input
              type="text"
              value={definition}
              onChange={(e) => setDefinition(e.target.value)}
              className="input-field"
            />
          </div>
        </div>
      </div>

      {/* Indicators List */}
      <div className="ml-8 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Biểu hiện hành vi</h2>
          <span className="text-xs text-gray-500">{indicators.length} biểu hiện</span>
        </div>

        <div className="glass-card overflow-hidden border border-white/[0.06]">
          <div className="p-4 space-y-3">
            {indicators.map((ind, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <textarea
                  value={ind.content}
                  onChange={(e) => updateIndicator(idx, e.target.value)}
                  className="input-field flex-1 min-h-[42px] resize-y text-sm"
                  placeholder="Nhập biểu hiện hành vi..."
                  rows={1}
                />
                <button
                  onClick={() => removeIndicator(idx)}
                  className="p-2 text-gray-500 hover:text-red-400 transition-colors flex-shrink-0 mt-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}

            <button
              onClick={addIndicator}
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors px-2 py-1 mt-2"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm biểu hiện
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
