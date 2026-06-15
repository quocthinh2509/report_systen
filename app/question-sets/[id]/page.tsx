'use client';

import { useState, useEffect, useCallback, use, useRef } from 'react';
import Link from 'next/link';
import { ArrowLeft, Copy, Download, Sparkles, Pencil, Trash2, Check, X } from 'lucide-react';

interface QuestionSetItem {
  id: number;
  competency_group_id: number;
  competency_id: number;
  competency_name: string;
  competency_definition: string;
  group_name: string;
  segmentation: number;
  level: number;
  number_of_questions: number;
  generated_questions: string[];
  generated_at: string;
  api_note: string | null;
  behaviour_indicators: string[];
}

interface QuestionSetDetail {
  id: number;
  name: string;
  status: string;
  target_id: number;
  target_name: string;
  api_token: string;
  items: QuestionSetItem[];
}

const statusConfig: Record<string, { label: string; class: string }> = {
  draft: { label: 'Nháp', class: 'badge-neutral' },
  generated: { label: 'Đã tạo', class: 'badge-success' },
  active: { label: 'Đang dùng', class: 'badge-primary' },
  archived: { label: 'Lưu trữ', class: 'badge-warning' },
};

export default function QuestionSetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<QuestionSetDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<{
    itemId: number;
    questionIndex: number;
    text: string;
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [editingQuestion?.text]);

  const fetchData = useCallback(async () => {
    const res = await fetch(`/api/question-sets/${id}`);
    const detail = await res.json();
    setData(detail);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const regenerate = async () => {
    setRegenerating(true);
    await fetch(`/api/question-sets/${id}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    setRegenerating(false);
    fetchData();
  };

  const copyAllQuestions = () => {
    if (!data) return;
    const allQuestions = data.items
      .map(item => `## ${item.group_name} > ${item.competency_name} (Level ${item.level})\n${item.generated_questions.map((q, i) => `${i + 1}. ${q}`).join('\n')}`)
      .join('\n\n');
    navigator.clipboard.writeText(allQuestions);
  };

  const exportCSV = () => {
    if (!data) return;
    const headers = [
      'ID Đối tượng',
      'Đối tượng',
      'ID Nhóm năng lực',
      'Nhóm năng lực',
      'ID Năng lực',
      'Năng lực',
      'Định nghĩa',
      'Biểu hiện hành vi',
      'Cấp độ',
      'Câu hỏi',
      'Ghi chú'
    ];
    
    const rows = data.items.flatMap(item => {
      const indicatorsText = (item.behaviour_indicators || []).join('\n');
      const noteText = item.api_note || '';

      if (item.generated_questions.length === 0) {
        return [[
          data.target_id,
          data.target_name,
          item.competency_group_id,
          item.group_name,
          item.competency_id,
          item.competency_name,
          item.competency_definition,
          indicatorsText,
          item.level,
          'Chưa generate câu hỏi',
          noteText
        ]];
      }

      return item.generated_questions.map(q => [
        data.target_id,
        data.target_name,
        item.competency_group_id,
        item.group_name,
        item.competency_id,
        item.competency_name,
        item.competency_definition,
        indicatorsText,
        item.level,
        q,
        noteText
      ]);
    });

    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const deleteQuestion = async (itemId: number, questionIndex: number) => {
    if (!data) return;
    if (!confirm('Xác nhận xóa câu hỏi này khỏi danh sách?')) return;

    const item = data.items.find(i => i.id === itemId);
    if (!item) return;

    const updatedQuestions = item.generated_questions.filter((_, idx) => idx !== questionIndex);

    const res = await fetch(`/api/question-sets/${data.id}/items/${itemId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ generated_questions: updatedQuestions }),
    });

    if (res.ok) {
      setData(prev => {
        if (!prev) return null;
        return {
          ...prev,
          items: prev.items.map(i => {
            if (i.id === itemId) {
              return { ...i, generated_questions: updatedQuestions };
            }
            return i;
          })
        };
      });
    } else {
      alert('Không thể xóa câu hỏi. Vui lòng thử lại!');
    }
  };

  const saveEditedQuestion = async (itemId: number, questionIndex: number) => {
    if (!data || !editingQuestion) return;

    const item = data.items.find(i => i.id === itemId);
    if (!item) return;

    const updatedQuestions = [...item.generated_questions];
    updatedQuestions[questionIndex] = editingQuestion.text.trim();

    const res = await fetch(`/api/question-sets/${data.id}/items/${itemId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ generated_questions: updatedQuestions }),
    });

    if (res.ok) {
      setData(prev => {
        if (!prev) return null;
        return {
          ...prev,
          items: prev.items.map(i => {
            if (i.id === itemId) {
              return { ...i, generated_questions: updatedQuestions };
            }
            return i;
          })
        };
      });
      setEditingQuestion(null);
    } else {
      alert('Không thể lưu câu hỏi. Vui lòng thử lại!');
    }
  };

  if (loading) {
    return (
      <div className="animate-fadeIn space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="skeleton h-8 w-64" />
        </div>
        <div className="skeleton h-10 w-80 ml-8 mb-6" />
        <div className="ml-8 glass-card overflow-hidden">
          <div className="p-4 border-b border-white/[0.06] flex gap-4 bg-white/[0.02]">
            <div className="skeleton h-5 w-12" />
            <div className="skeleton h-5 w-32" />
            <div className="skeleton h-5 w-40" />
            <div className="skeleton h-5 w-60" />
            <div className="skeleton h-5 w-32" />
            <div className="skeleton h-5 flex-1" />
          </div>
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="p-4 border-b border-white/[0.04] flex gap-4 items-center">
              <div className="skeleton h-4 w-12" />
              <div className="skeleton h-4 w-32" />
              <div className="skeleton h-4 w-40" />
              <div className="skeleton h-4 w-60" />
              <div className="skeleton h-4 w-32" />
              <div className="skeleton h-4 flex-1" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!data) return <div className="text-gray-400">Không tìm thấy bộ câu hỏi</div>;

  const status = statusConfig[data.status] || statusConfig.draft;
  const totalQuestions = data.items.reduce((sum, i) => sum + i.generated_questions.length, 0);

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <Link href="/question-sets" className="text-gray-500 hover:text-gray-300 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-0.5">
            <h1 className="text-2xl font-bold text-white">{data.name}</h1>
            <span className={`badge ${status.class}`}>{status.label}</span>
          </div>
          <p className="text-sm text-gray-400">
            {data.target_name} · {data.items.length} năng lực · {totalQuestions} câu hỏi
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2 mb-6 ml-8">
        <button
          onClick={regenerate}
          disabled={regenerating}
          className="btn-primary text-sm flex items-center gap-1.5 whitespace-nowrap"
        >
          <Sparkles className="w-4 h-4" />
          {regenerating ? 'Đang tạo...' : 'Re-generate'}
        </button>
        <button onClick={copyAllQuestions} className="btn-secondary text-sm flex items-center gap-1.5">
          <Copy className="w-4 h-4" />
          Copy
        </button>
        <button onClick={exportCSV} className="btn-secondary text-sm flex items-center gap-1.5">
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Questions Table */}
      <div className="ml-8 glass-card overflow-hidden border border-white/[0.08] shadow-2xl">
        <div className="overflow-x-auto">
          <table className="data-table table-auto w-full">
            <thead>
              <tr className="align-middle border-b border-white/[0.08]">
                <th className="w-[50px] text-center text-gray-400 font-semibold py-4">STT</th>
                <th className="w-[130px] text-left text-gray-400 font-semibold py-4">Nhóm năng lực</th>
                <th className="w-[180px] text-left text-gray-400 font-semibold py-4">Năng lực</th>
                <th className="w-[280px] text-left text-gray-400 font-semibold py-4">Biểu hiện hành vi</th>
                <th className="w-[130px] text-center text-gray-400 font-semibold py-4">Cấp độ & Trạng thái</th>
                <th className="text-left text-gray-400 font-semibold py-4">Danh sách câu hỏi</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item, idx) => (
                <tr key={item.id} className="hover:bg-white/[0.02] transition-colors duration-150 align-top border-b border-white/[0.04]">
                  {/* STT */}
                  <td className="w-[50px] text-center font-medium text-gray-400 border-r border-white/[0.04] py-5 align-top">
                    {idx + 1}
                  </td>
                  
                  {/* Nhóm năng lực */}
                  <td className="w-[130px] max-w-[130px] border-r border-white/[0.04] py-5 px-2 align-top">
                    <span className="px-2 py-1 text-[10px] rounded-lg bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-medium inline-block w-full text-center truncate" title={item.group_name}>
                      {item.group_name}
                    </span>
                  </td>
                  
                  {/* Năng lực */}
                  <td className="w-[180px] max-w-[180px] border-r border-white/[0.04] py-5 pr-3 pl-2 align-top">
                    <div className="font-semibold text-xs text-white whitespace-normal break-words leading-snug" title={item.competency_name}>
                      {item.competency_name}
                    </div>
                    {item.competency_definition && (
                      <div 
                        className="text-[10px] text-gray-400 mt-1.5 line-clamp-3 hover:line-clamp-none transition-all duration-300 cursor-help leading-relaxed whitespace-normal break-words" 
                        title={item.competency_definition}
                      >
                        {item.competency_definition}
                      </div>
                    )}
                  </td>
                  
                  {/* Biểu hiện hành vi */}
                  <td className="w-[280px] max-w-[280px] border-r border-white/[0.04] py-5 pr-3 pl-2 align-top">
                    {item.behaviour_indicators && item.behaviour_indicators.length > 0 ? (
                      <ul className="list-disc pl-4 space-y-1.5 text-[11px] text-gray-300 leading-relaxed whitespace-normal break-words">
                        {item.behaviour_indicators.map((ind, indIdx) => (
                          <li key={indIdx}>{ind}</li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-gray-500 text-[10px] italic">Không có biểu hiện hành vi</span>
                    )}
                  </td>
                  
                  {/* Cấp độ & Trạng thái */}
                  <td className="w-[130px] max-w-[130px] text-center border-r border-white/[0.04] py-5 px-2 align-top">
                    <span className="badge badge-primary font-semibold text-[10px] py-0.5 px-2">Lvl {item.level}</span>
                    {item.api_note ? (
                      <div className="mt-2 text-[10px] text-amber-400/80 leading-normal bg-amber-500/5 border border-amber-500/10 rounded-lg p-2 text-left whitespace-normal break-words">
                        📝 {item.api_note}
                      </div>
                    ) : item.generated_questions.length > 0 ? (
                      <div className="mt-2 flex items-center justify-center gap-1 text-emerald-400 text-[9px] font-medium bg-emerald-500/5 border border-emerald-500/10 rounded-lg py-0.5 px-1.5 w-full mx-auto">
                        <span className="w-1 h-1 rounded-full bg-emerald-400 animate-pulse" />
                        Đã tạo
                      </div>
                    ) : (
                      <div className="mt-2 flex items-center justify-center gap-1 text-gray-500 text-[9px] font-medium bg-white/[0.02] border border-white/[0.04] rounded-lg py-0.5 px-1.5 w-full mx-auto">
                        Chưa tạo
                      </div>
                    )}
                  </td>
                  
                  {/* Danh sách câu hỏi */}
                  <td className="py-5 px-4 align-top w-auto">
                    {item.generated_questions.length === 0 ? (
                      <div className="flex items-center gap-2 text-amber-500/80 italic font-light text-xs py-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        Chưa generate câu hỏi
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {item.generated_questions.map((q, qIdx) => (
                          <div 
                            key={qIdx} 
                            className="group/q flex items-start gap-3 py-2 px-3 rounded-xl bg-white/[0.01] border border-white/[0.03] hover:bg-white/[0.04] hover:border-white/[0.08] transition-all duration-200"
                          >
                            <span className="text-xs text-indigo-400 font-bold mt-0.5 select-none w-5 h-5 rounded-full bg-indigo-500/10 flex items-center justify-center flex-shrink-0">
                              {qIdx + 1}
                            </span>
                            
                            {editingQuestion && editingQuestion.itemId === item.id && editingQuestion.questionIndex === qIdx ? (
                              <div className="flex-1 flex gap-2 items-start animate-fadeIn">
                                <textarea
                                  ref={textareaRef}
                                  value={editingQuestion.text}
                                  onChange={(e) => setEditingQuestion({ ...editingQuestion, text: e.target.value })}
                                  className="w-full text-sm flex-1 bg-white/[0.04] text-white py-2 px-3 border border-white/[0.1] focus:border-indigo-500 focus:outline-none rounded-lg resize-none overflow-hidden"
                                  rows={1}
                                />
                                <div className="flex flex-col gap-1 flex-shrink-0">
                                  <button 
                                    onClick={() => saveEditedQuestion(item.id, qIdx)} 
                                    className="p-1 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 rounded-lg transition-colors"
                                    title="Lưu"
                                  >
                                    <Check className="w-4 h-4" />
                                  </button>
                                  <button 
                                    onClick={() => setEditingQuestion(null)} 
                                    className="p-1 text-gray-400 hover:text-rose-400 hover:bg-white/[0.08] rounded-lg transition-colors"
                                    title="Hủy"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <p className="text-sm text-gray-200 leading-relaxed flex-1 whitespace-normal break-words pr-2">{q}</p>
                                <div className="flex items-center gap-1 opacity-0 group-hover/q:opacity-100 transition-all duration-150 flex-shrink-0 ml-2">
                                  <button
                                    onClick={() => setEditingQuestion({ itemId: item.id, questionIndex: qIdx, text: q })}
                                    className="p-1 text-gray-400 hover:text-indigo-400 hover:bg-white/[0.08] rounded-lg transition-colors"
                                    title="Sửa"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => deleteQuestion(item.id, qIdx)}
                                    className="p-1 text-gray-400 hover:text-rose-400 hover:bg-white/[0.08] rounded-lg transition-colors"
                                    title="Xóa"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
