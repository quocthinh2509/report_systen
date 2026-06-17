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
  const [level1, setLevel1] = useState<string[]>([]);
  const [level2, setLevel2] = useState<string[]>([]);
  const [level3, setLevel3] = useState<string[]>([]);

  const fetchData = useCallback(async () => {
    const res = await fetch(`/api/framework/${id}`);
    const data = await res.json();
    setCompetency(data);
    setName(data.name);
    setDefinition(data.definition || '');
    
    const indicatorsData = data.indicators || [];
    const l1 = indicatorsData
      .filter((i: Indicator) => i.level === 1)
      .sort((a: Indicator, b: Indicator) => a.sort_order - b.sort_order)
      .map((i: Indicator) => i.content);
    const l2 = indicatorsData
      .filter((i: Indicator) => i.level === 2)
      .sort((a: Indicator, b: Indicator) => a.sort_order - b.sort_order)
      .map((i: Indicator) => i.content);
    const l3 = indicatorsData
      .filter((i: Indicator) => i.level === 3)
      .sort((a: Indicator, b: Indicator) => a.sort_order - b.sort_order)
      .map((i: Indicator) => i.content);

    setLevel1(l1);
    setLevel2(l2);
    setLevel3(l3);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const addIndicator = (level: number) => {
    if (level === 1) setLevel1([...level1, '']);
    else if (level === 2) setLevel2([...level2, '']);
    else if (level === 3) setLevel3([...level3, '']);
  };

  const removeIndicator = (level: number, index: number) => {
    if (level === 1) setLevel1(level1.filter((_, i) => i !== index));
    else if (level === 2) setLevel2(level2.filter((_, i) => i !== index));
    else if (level === 3) setLevel3(level3.filter((_, i) => i !== index));
  };

  const updateIndicator = (level: number, index: number, content: string) => {
    if (level === 1) {
      const updated = [...level1];
      updated[index] = content;
      setLevel1(updated);
    } else if (level === 2) {
      const updated = [...level2];
      updated[index] = content;
      setLevel2(updated);
    } else if (level === 3) {
      const updated = [...level3];
      updated[index] = content;
      setLevel3(updated);
    }
  };

  const saveChanges = async () => {
    setSaving(true);
    
    const payloadIndicators: { level: number; content: string; sort_order: number }[] = [];
    
    level1.forEach((content, index) => {
      if (content.trim()) {
        payloadIndicators.push({ level: 1, content: content.trim(), sort_order: index });
      }
    });
    
    level2.forEach((content, index) => {
      if (content.trim()) {
        payloadIndicators.push({ level: 2, content: content.trim(), sort_order: index });
      }
    });
    
    level3.forEach((content, index) => {
      if (content.trim()) {
        payloadIndicators.push({ level: 3, content: content.trim(), sort_order: index });
      }
    });

    await fetch(`/api/framework/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, definition, indicators: payloadIndicators }),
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
          <span className="text-xs text-gray-500">
            Tổng cộng {level1.length + level2.length + level3.length} biểu hiện
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Level 1 */}
          <div className="glass-card flex flex-col border border-white/[0.06] bg-white/[0.01]">
            <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between bg-indigo-500/5">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">Level 1</span>
              <span className="text-[10px] text-gray-500 font-mono">{level1.length} items</span>
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between">
              <div className="space-y-3">
                {level1.map((content, idx) => (
                  <div key={idx} className="flex items-start gap-2 group">
                    <textarea
                      value={content}
                      onChange={(e) => updateIndicator(1, idx, e.target.value)}
                      className="input-field flex-1 min-h-[42px] resize-y text-xs py-2 px-2.5 bg-white/[0.02] border-white/[0.08]"
                      placeholder="Nhập biểu hiện Level 1..."
                      rows={2}
                    />
                    <button
                      onClick={() => removeIndicator(1, idx)}
                      className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-white/[0.04] rounded-lg transition-colors flex-shrink-0 mt-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {level1.length === 0 && (
                  <p className="text-xs text-gray-600 italic text-center py-4">Chưa có biểu hiện nào</p>
                )}
              </div>
              <button
                onClick={() => addIndicator(1)}
                className="flex items-center justify-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10 border border-dashed border-indigo-500/20 rounded-xl py-2 mt-4 transition-all w-full"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm biểu hiện L1
              </button>
            </div>
          </div>

          {/* Level 2 */}
          <div className="glass-card flex flex-col border border-white/[0.06] bg-white/[0.01]">
            <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between bg-cyan-500/5">
              <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">Level 2</span>
              <span className="text-[10px] text-gray-500 font-mono">{level2.length} items</span>
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between">
              <div className="space-y-3">
                {level2.map((content, idx) => (
                  <div key={idx} className="flex items-start gap-2 group">
                    <textarea
                      value={content}
                      onChange={(e) => updateIndicator(2, idx, e.target.value)}
                      className="input-field flex-1 min-h-[42px] resize-y text-xs py-2 px-2.5 bg-white/[0.02] border-white/[0.08]"
                      placeholder="Nhập biểu hiện Level 2..."
                      rows={2}
                    />
                    <button
                      onClick={() => removeIndicator(2, idx)}
                      className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-white/[0.04] rounded-lg transition-colors flex-shrink-0 mt-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {level2.length === 0 && (
                  <p className="text-xs text-gray-600 italic text-center py-4">Chưa có biểu hiện nào</p>
                )}
              </div>
              <button
                onClick={() => addIndicator(2)}
                className="flex items-center justify-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 hover:bg-cyan-500/10 border border-dashed border-cyan-500/20 rounded-xl py-2 mt-4 transition-all w-full"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm biểu hiện L2
              </button>
            </div>
          </div>

          {/* Level 3 */}
          <div className="glass-card flex flex-col border border-white/[0.06] bg-white/[0.01]">
            <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between bg-emerald-500/5">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Level 3</span>
              <span className="text-[10px] text-gray-500 font-mono">{level3.length} items</span>
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between">
              <div className="space-y-3">
                {level3.map((content, idx) => (
                  <div key={idx} className="flex items-start gap-2 group">
                    <textarea
                      value={content}
                      onChange={(e) => updateIndicator(3, idx, e.target.value)}
                      className="input-field flex-1 min-h-[42px] resize-y text-xs py-2 px-2.5 bg-white/[0.02] border-white/[0.08]"
                      placeholder="Nhập biểu hiện Level 3..."
                      rows={2}
                    />
                    <button
                      onClick={() => removeIndicator(3, idx)}
                      className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-white/[0.04] rounded-lg transition-colors flex-shrink-0 mt-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {level3.length === 0 && (
                  <p className="text-xs text-gray-600 italic text-center py-4">Chưa có biểu hiện nào</p>
                )}
              </div>
              <button
                onClick={() => addIndicator(3)}
                className="flex items-center justify-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 border border-dashed border-emerald-500/20 rounded-xl py-2 mt-4 transition-all w-full"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm biểu hiện L3
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
