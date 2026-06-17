'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Sparkles, Eye, Copy, Trash2, Upload } from 'lucide-react';
import Link from 'next/link';

interface Target {
  id: number;
  name: string;
}

interface Competency {
  id: number;
  name: string;
  definition: string;
  group_name: string;
  competency_group_id: number;
}

interface ItemConfig {
  competency_group_id: number;
  competency_id: number;
  competency_name: string;
  definition: string;
  group_name: string;
  segmentation: number;
  level: number;
  number_of_questions: number;
  behaviour_indicators?: any;
}

export default function NewQuestionSetPage() {
  const router = useRouter();
  const [targets, setTargets] = useState<Target[]>([]);
  const [selectedTarget, setSelectedTarget] = useState<number | null>(null);
  const [competencies, setCompetencies] = useState<Competency[]>([]);
  const [items, setItems] = useState<ItemConfig[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [importing, setImporting] = useState(false);

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/question-sets/import-xlsx', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Có lỗi xảy ra khi import');
      }

      setTargets(prev => {
        const exists = prev.some(t => t.id === data.target_id);
        if (exists) return prev;
        return [...prev, { id: data.target_id, name: data.target_name }];
      });

      setSelectedTarget(data.target_id);

      const now = new Date();
      setName(`Bộ câu hỏi ${data.target_name} T${now.getMonth() + 1}/${now.getFullYear()}`);

      setItems(data.items);

      alert('Đã import framework và thiết lập cấu hình bộ câu hỏi từ Excel thành công!');
    } catch (error: any) {
      alert(error.message || 'Có lỗi xảy ra');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const fetchTargets = useCallback(async () => {
    const res = await fetch('/api/targets');
    const data = await res.json();
    setTargets(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchTargets();
  }, [fetchTargets]);

  const loadTargetCompetencies = async (targetId: number) => {
    setSelectedTarget(targetId);
    const res = await fetch(`/api/targets/${targetId}`);
    const data = await res.json();
    setCompetencies(data.competencies);

    // Auto-generate default items
    const defaultItems: ItemConfig[] = data.competencies.map((c: any) => ({
      competency_group_id: c.competency_group_id,
      competency_id: c.id,
      competency_name: c.name,
      definition: c.definition,
      group_name: c.group_name,
      segmentation: 1,
      level: 2,
      number_of_questions: 2,
      behaviour_indicators: c.behaviour_indicators,
    }));
    setItems(defaultItems);

    // Auto-generate name
    const target = targets.find(t => t.id === targetId);
    if (target) {
      const now = new Date();
      setName(`Bộ câu hỏi ${target.name} T${now.getMonth() + 1}/${now.getFullYear()}`);
    }
  };

  const updateItem = (index: number, field: keyof ItemConfig, value: number) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  };

  const duplicateItem = (index: number) => {
    const itemToDuplicate = items[index];
    const newItems = [...items];
    // Copy the item and insert right after it
    newItems.splice(index + 1, 0, { ...itemToDuplicate });
    setItems(newItems);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const createAndGenerate = async () => {
    if (!selectedTarget || !name) return;
    setGenerating(true);

    try {
      // Step 1: Create question set
      const createRes = await fetch('/api/question-sets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_id: selectedTarget,
          name,
          items: items.map(i => ({
            competency_group_id: i.competency_group_id,
            competency_id: i.competency_id,
            segmentation: i.segmentation,
            level: i.level,
            number_of_questions: i.number_of_questions,
          })),
        }),
      });
      const questionSet = await createRes.json();

      // Step 2: Generate questions
      const genRes = await fetch(`/api/question-sets/${questionSet.id}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      await genRes.json();

      router.push(`/question-sets/${questionSet.id}`);
    } catch (error) {
      console.error('Error:', error);
      alert('Có lỗi xảy ra. Vui lòng thử lại.');
    } finally {
      setGenerating(false);
    }
  };

  const createDraft = async () => {
    if (!selectedTarget || !name) return;

    const createRes = await fetch('/api/question-sets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target_id: selectedTarget,
        name,
        items: items.map(i => ({
          competency_group_id: i.competency_group_id,
          competency_id: i.competency_id,
          segmentation: i.segmentation,
          level: i.level,
          number_of_questions: i.number_of_questions,
        })),
      }),
    });
    const questionSet = await createRes.json();
    router.push(`/question-sets/${questionSet.id}`);
  };

  // Group items by group_name for display
  const groupedItems: Record<string, ItemConfig[]> = {};
  items.forEach((item, idx) => {
    if (!groupedItems[item.group_name]) groupedItems[item.group_name] = [];
    groupedItems[item.group_name].push({ ...item, competency_id: item.competency_id });
  });

  return (
    <div className="animate-fadeIn">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/question-sets" className="text-gray-500 hover:text-gray-300 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-white">Tạo bộ câu hỏi mới</h1>
          <p className="text-sm text-gray-400 mt-0.5">Chọn đối tượng → Config từng năng lực → Generate</p>
        </div>
      </div>

      {/* Step 1: Select Target */}
      <div className="glass-card p-5 mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-sm font-semibold text-white">1. Chọn đối tượng</h2>
          <label className={`btn-secondary flex items-center gap-2 text-xs cursor-pointer py-1.5 px-3 border border-indigo-500/20 hover:border-indigo-500/40 bg-indigo-500/5 text-indigo-300 ${importing ? 'opacity-50 pointer-events-none' : ''}`}>
            <Upload className="w-3.5 h-3.5" />
            {importing ? 'Đang import...' : 'Nhập nhanh từ Excel (.xlsx)'}
            <input
              type="file"
              accept=".xlsx"
              onChange={handleExcelImport}
              className="hidden"
              disabled={importing}
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          {loading ? (
            <div className="skeleton h-10 w-48" />
          ) : (
            targets.map((t) => (
              <button
                key={t.id}
                onClick={() => loadTargetCompetencies(t.id)}
                className={`px-4 py-2 rounded-xl text-sm transition-all ${
                  selectedTarget === t.id
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    : 'bg-white/[0.04] text-gray-400 border border-transparent hover:bg-white/[0.06]'
                }`}
              >
                {t.name}
              </button>
            ))
          )}
        </div>
      </div>

      {selectedTarget && (
        <>
          {/* Step 2: Name & Token */}
          <div className="glass-card p-5 mb-4 animate-fadeIn">
            <h2 className="text-sm font-semibold text-white mb-3">2. Thông tin bộ câu hỏi</h2>
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">Tên bộ câu hỏi *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-field max-w-md"
              />
            </div>
          </div>

          {/* Step 3: Config Table */}
          <div className="glass-card overflow-hidden mb-4 animate-fadeIn">
            <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">3. Config năng lực</h2>
                <p className="text-xs text-gray-500 mt-0.5">{items.length} năng lực · Chỉnh level và số câu cho từng mục</p>
              </div>
              <button
                onClick={() => setShowPreview(!showPreview)}
                className="btn-secondary text-xs flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                Preview payload
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nhóm</th>
                    <th>Năng lực</th>
                    <th className="text-center w-20">Level</th>
                    <th className="text-center w-20">Số câu</th>
                    <th className="text-center w-20">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="text-xs text-gray-400">
                        <span className="text-[10px] bg-indigo-500/10 text-indigo-400 px-1.5 py-0.5 rounded mr-2 font-mono">#{item.competency_group_id}</span>
                        {item.group_name}
                      </td>
                      <td className="text-sm text-white">
                        <span className="text-[10px] bg-cyan-500/10 text-cyan-400 px-1.5 py-0.5 rounded mr-2 font-mono">#{item.competency_id}</span>
                        {item.competency_name}
                      </td>
                      <td className="text-center">
                        <select
                          value={item.level}
                          onChange={(e) => updateItem(idx, 'level', Number(e.target.value))}
                          className="input-field text-center text-xs py-1.5 px-2 w-16"
                        >
                          {[1, 2, 3].map(v => <option key={v} value={v}>{v}</option>)}
                        </select>
                      </td>
                      <td className="text-center">
                        <select
                          value={item.number_of_questions}
                          onChange={(e) => updateItem(idx, 'number_of_questions', Number(e.target.value))}
                          className="input-field text-center text-xs py-1.5 px-2 w-16"
                        >
                          {[1, 2, 3, 4, 5].map(v => <option key={v} value={v}>{v}</option>)}
                        </select>
                      </td>
                      <td className="text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => duplicateItem(idx)}
                            title="Thêm cấu hình (Level khác)"
                            className="p-1.5 text-gray-500 hover:text-indigo-400 transition-colors"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => removeItem(idx)}
                            title="Xóa"
                            disabled={items.length === 1}
                            className="p-1.5 text-gray-500 hover:text-red-400 transition-colors disabled:opacity-30 disabled:hover:text-gray-500"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Preview Payload */}
          {showPreview && (
            <div className="glass-card p-5 mb-4 animate-fadeIn">
              <h3 className="text-sm font-semibold text-white mb-2">Preview JSON Payload</h3>
              <pre className="text-xs text-gray-400 bg-gray-900/50 p-4 rounded-xl overflow-x-auto max-h-64 overflow-y-auto">
                {JSON.stringify(
                  {
                    inputs: items.map(i => {
                      const indicators = i.behaviour_indicators;
                      const levelKey = `level_${i.level}` as keyof typeof indicators;
                      return {
                        competency_group_id: i.competency_group_id,
                        competency_name_id: i.competency_id,
                        segmentation: i.segmentation,
                        definition: i.definition,
                        level: i.level,
                        behaviour_indicators: indicators ? (indicators[levelKey] || []) : [],
                        number_of_questions: i.number_of_questions,
                      };
                    })
                  },
                  null,
                  2
                )}
              </pre>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={createAndGenerate}
              disabled={generating || !name}
              className="btn-primary flex items-center gap-2 text-sm"
            >
              <Sparkles className="w-4 h-4" />
              {generating ? 'Đang tạo câu hỏi...' : 'Tạo & Generate câu hỏi'}
            </button>
            <button
              onClick={createDraft}
              disabled={!name}
              className="btn-secondary text-sm"
            >
              Lưu nháp (không generate)
            </button>
          </div>
        </>
      )}
    </div>
  );
}
