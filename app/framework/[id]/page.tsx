'use client';

import { useState, useEffect, useCallback, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Save, Plus, Trash2, Radio } from 'lucide-react';

interface Indicator {
  id: number;
  level: number;
  content: string;
  sort_order: number;
}

interface Signal {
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
  signals: Signal[];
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
  // Signals state per level
  const [signalL1, setSignalL1] = useState<string[]>([]);
  const [signalL2, setSignalL2] = useState<string[]>([]);
  const [signalL3, setSignalL3] = useState<string[]>([]);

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

    // Parse signals
    const signalsData = data.signals || [];
    const s1 = signalsData
      .filter((s: Signal) => s.level === 1)
      .sort((a: Signal, b: Signal) => a.sort_order - b.sort_order)
      .map((s: Signal) => s.content);
    const s2 = signalsData
      .filter((s: Signal) => s.level === 2)
      .sort((a: Signal, b: Signal) => a.sort_order - b.sort_order)
      .map((s: Signal) => s.content);
    const s3 = signalsData
      .filter((s: Signal) => s.level === 3)
      .sort((a: Signal, b: Signal) => a.sort_order - b.sort_order)
      .map((s: Signal) => s.content);

    setSignalL1(s1);
    setSignalL2(s2);
    setSignalL3(s3);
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

  // Signal handlers
  const addSignal = (level: number) => {
    if (level === 1) setSignalL1([...signalL1, '']);
    else if (level === 2) setSignalL2([...signalL2, '']);
    else if (level === 3) setSignalL3([...signalL3, '']);
  };

  const removeSignal = (level: number, index: number) => {
    if (level === 1) setSignalL1(signalL1.filter((_, i) => i !== index));
    else if (level === 2) setSignalL2(signalL2.filter((_, i) => i !== index));
    else if (level === 3) setSignalL3(signalL3.filter((_, i) => i !== index));
  };

  const updateSignal = (level: number, index: number, content: string) => {
    if (level === 1) {
      const updated = [...signalL1];
      updated[index] = content;
      setSignalL1(updated);
    } else if (level === 2) {
      const updated = [...signalL2];
      updated[index] = content;
      setSignalL2(updated);
    } else if (level === 3) {
      const updated = [...signalL3];
      updated[index] = content;
      setSignalL3(updated);
    }
  };

  const getSignals = (level: number) => {
    if (level === 1) return signalL1;
    if (level === 2) return signalL2;
    return signalL3;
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

    // Build signals payload
    const payloadSignals: { level: number; content: string; sort_order: number }[] = [];

    signalL1.forEach((content, index) => {
      if (content.trim()) {
        payloadSignals.push({ level: 1, content: content.trim(), sort_order: index });
      }
    });

    signalL2.forEach((content, index) => {
      if (content.trim()) {
        payloadSignals.push({ level: 2, content: content.trim(), sort_order: index });
      }
    });

    signalL3.forEach((content, index) => {
      if (content.trim()) {
        payloadSignals.push({ level: 3, content: content.trim(), sort_order: index });
      }
    });

    await fetch(`/api/framework/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, definition, indicators: payloadIndicators, signals: payloadSignals }),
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

  const levelConfigs = [
    { level: 1, label: 'Level 1', color: 'indigo', indicators: level1 },
    { level: 2, label: 'Level 2', color: 'cyan', indicators: level2 },
    { level: 3, label: 'Level 3', color: 'emerald', indicators: level3 },
  ];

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

      {/* Indicators + Signals per Level */}
      <div className="ml-8 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Biểu hiện hành vi & Signals</h2>
          <span className="text-xs text-gray-500">
            Tổng cộng {level1.length + level2.length + level3.length} biểu hiện · {signalL1.length + signalL2.length + signalL3.length} signals
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {levelConfigs.map(({ level, label, color, indicators }) => {
            const signals = getSignals(level);
            return (
              <div key={level} className="glass-card flex flex-col border border-white/[0.06] bg-white/[0.01]">
                {/* Level Header */}
                <div className={`px-4 py-3 border-b border-white/[0.06] flex items-center justify-between bg-${color}-500/5`}>
                  <span className={`text-xs font-bold uppercase tracking-wider text-${color}-400`}>{label}</span>
                  <span className="text-[10px] text-gray-500 font-mono">{indicators.length} biểu hiện · {signals.length} signals</span>
                </div>

                <div className="p-4 flex-1 flex flex-col">
                  {/* Behaviour Indicators Section */}
                  <div className="mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-400"></div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Biểu hiện hành vi</span>
                    </div>
                    <div className="space-y-2">
                      {indicators.map((content, idx) => (
                        <div key={idx} className="flex items-start gap-2 group">
                          <textarea
                            value={content}
                            onChange={(e) => updateIndicator(level, idx, e.target.value)}
                            className="input-field flex-1 min-h-[42px] resize-y text-xs py-2 px-2.5 bg-white/[0.02] border-white/[0.08]"
                            placeholder={`Nhập biểu hiện ${label}...`}
                            rows={2}
                          />
                          <button
                            onClick={() => removeIndicator(level, idx)}
                            className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-white/[0.04] rounded-lg transition-colors flex-shrink-0 mt-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      {indicators.length === 0 && (
                        <p className="text-xs text-gray-600 italic text-center py-3">Chưa có biểu hiện nào</p>
                      )}
                    </div>
                    <button
                      onClick={() => addIndicator(level)}
                      className={`flex items-center justify-center gap-1 text-xs text-${color}-400 hover:text-${color}-300 hover:bg-${color}-500/10 border border-dashed border-${color}-500/20 rounded-xl py-2 mt-2 transition-all w-full`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm biểu hiện
                    </button>
                  </div>

                  {/* Divider */}
                  <div className="border-t border-white/[0.06] my-2"></div>

                  {/* Signals Section */}
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Radio className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">Signals</span>
                      <span className="text-[10px] text-gray-600 ml-auto">(dùng khi chấm điểm)</span>
                    </div>
                    <div className="space-y-2">
                      {signals.map((content, idx) => (
                        <div key={idx} className="flex items-start gap-2 group">
                          <textarea
                            value={content}
                            onChange={(e) => updateSignal(level, idx, e.target.value)}
                            className="input-field flex-1 min-h-[38px] resize-y text-xs py-2 px-2.5 bg-amber-500/[0.03] border-amber-500/[0.12] focus:border-amber-500/30"
                            placeholder={`Nhập signal ${label}...`}
                            rows={1}
                          />
                          <button
                            onClick={() => removeSignal(level, idx)}
                            className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-white/[0.04] rounded-lg transition-colors flex-shrink-0 mt-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      {signals.length === 0 && (
                        <p className="text-xs text-gray-600 italic text-center py-3">Chưa có signal nào</p>
                      )}
                    </div>
                    <button
                      onClick={() => addSignal(level)}
                      className="flex items-center justify-center gap-1 text-xs text-amber-400 hover:text-amber-300 hover:bg-amber-500/10 border border-dashed border-amber-500/20 rounded-xl py-2 mt-2 transition-all w-full"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm signal
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
