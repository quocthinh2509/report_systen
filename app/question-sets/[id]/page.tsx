'use client';

import { useState, useEffect, useCallback, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, MessageSquare, Copy, Download, Sparkles } from 'lucide-react';

interface QuestionSetItem {
  id: number;
  competency_name: string;
  competency_definition: string;
  group_name: string;
  segmentation: number;
  level: number;
  number_of_questions: number;
  generated_questions: string[];
  generated_at: string;
  api_note: string | null;
}

interface QuestionSetDetail {
  id: number;
  name: string;
  status: string;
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
  const [apiToken, setApiToken] = useState('');

  const fetchData = useCallback(async () => {
    const res = await fetch(`/api/question-sets/${id}`);
    const detail = await res.json();
    setData(detail);
    setApiToken(detail.api_token || '');
    setLoading(false);
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const regenerate = async () => {
    if (!apiToken) return;
    setRegenerating(true);
    await fetch(`/api/question-sets/${id}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_token: apiToken }),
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
    const headers = ['Nhóm', 'Năng lực', 'Level', 'Câu hỏi'];
    const rows = data.items.flatMap(item =>
      item.generated_questions.map(q => [item.group_name, item.competency_name, item.level, q])
    );
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="animate-fadeIn space-y-4">
        <div className="skeleton h-8 w-64" />
        <div className="glass-card p-6">
          {[1, 2, 3].map(i => <div key={i} className="skeleton h-20 w-full mb-3" />)}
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
        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <input
            type="password"
            value={apiToken}
            onChange={(e) => setApiToken(e.target.value)}
            className="input-field text-sm"
            placeholder="API Token..."
          />
          <button
            onClick={regenerate}
            disabled={regenerating || !apiToken}
            className="btn-primary text-sm flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            {regenerating ? 'Đang tạo...' : 'Re-generate'}
          </button>
        </div>
        <button onClick={copyAllQuestions} className="btn-secondary text-sm flex items-center gap-1.5">
          <Copy className="w-4 h-4" />
          Copy
        </button>
        <button onClick={exportCSV} className="btn-secondary text-sm flex items-center gap-1.5">
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Questions List */}
      <div className="ml-8 space-y-4">
        {data.items.map((item) => (
          <div key={item.id} className="glass-card overflow-hidden">
            <div className="px-5 py-3 border-b border-white/[0.06] flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-indigo-400 font-medium">{item.group_name}</span>
                  <span className="text-gray-600">›</span>
                  <span className="text-sm text-white font-semibold">{item.competency_name}</span>
                </div>
                <div className="flex items-center gap-3 mt-0.5 text-xs text-gray-500">
                  <span>Level {item.level}</span>
                  <span>·</span>
                  <span>Seg {item.segmentation}</span>
                  <span>·</span>
                  <span>{item.generated_questions.length} câu</span>
                </div>
              </div>
              {item.generated_at && (
                <span className="text-[10px] text-gray-600">
                  {new Date(item.generated_at).toLocaleString('vi-VN')}
                </span>
              )}
            </div>

            <div className="p-4 space-y-2">
              {item.generated_questions.length === 0 ? (
                <p className="text-sm text-gray-500 italic">Chưa generate câu hỏi</p>
              ) : (
                item.generated_questions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="flex items-start gap-3 px-4 py-3 rounded-xl bg-white/[0.02] hover:bg-white/[0.04] transition-colors"
                  >
                    <div className="w-6 h-6 rounded-full bg-indigo-500/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <MessageSquare className="w-3 h-3 text-indigo-400" />
                    </div>
                    <p className="text-sm text-gray-200 leading-relaxed">{q}</p>
                  </div>
                ))
              )}

              {item.api_note && (
                <div className="mt-2 px-4 py-2 rounded-lg bg-amber-500/5 border border-amber-500/10">
                  <p className="text-xs text-amber-400/80">📝 {item.api_note}</p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
