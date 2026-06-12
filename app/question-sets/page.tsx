'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { FileQuestion, Plus, ArrowRight, Trash2 } from 'lucide-react';

interface QuestionSet {
  id: number;
  target_id: number;
  target_name: string;
  name: string;
  status: string;
  item_count: number;
  created_at: string;
}

const statusConfig: Record<string, { label: string; class: string }> = {
  draft: { label: 'Nháp', class: 'badge-neutral' },
  generated: { label: 'Đã tạo', class: 'badge-success' },
  active: { label: 'Đang dùng', class: 'badge-primary' },
  archived: { label: 'Lưu trữ', class: 'badge-warning' },
};

export default function QuestionSetsPage() {
  const [sets, setSets] = useState<QuestionSet[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSets = useCallback(async () => {
    const res = await fetch('/api/question-sets');
    const data = await res.json();
    setSets(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchSets();
  }, [fetchSets]);

  const deleteSet = async (id: number) => {
    if (!confirm('Xác nhận xóa bộ câu hỏi này?')) return;
    await fetch(`/api/question-sets/${id}`, { method: 'DELETE' });
    fetchSets();
  };

  return (
    <div className="animate-fadeIn">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Bộ câu hỏi</h1>
          <p className="text-sm text-gray-400 mt-1">Tạo và quản lý bộ câu hỏi phỏng vấn</p>
        </div>
        <Link href="/question-sets/new" className="btn-primary flex items-center gap-2 text-sm">
          <Plus className="w-4 h-4" />
          Tạo bộ mới
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="glass-card p-5">
              <div className="flex items-center gap-4">
                <div className="skeleton h-10 w-10 rounded-xl" />
                <div className="flex-1">
                  <div className="skeleton h-5 w-48 mb-2" />
                  <div className="skeleton h-3 w-32" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : sets.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <FileQuestion className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-300 mb-2">Chưa có bộ câu hỏi nào</h3>
          <p className="text-sm text-gray-500 mb-4">Tạo bộ câu hỏi đầu tiên để bắt đầu</p>
          <Link href="/question-sets/new" className="btn-primary text-sm inline-flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Tạo bộ mới
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {sets.map((set, idx) => {
            const status = statusConfig[set.status] || statusConfig.draft;
            return (
              <div
                key={set.id}
                className="glass-card p-5 group animate-fadeIn"
                style={{ animationDelay: `${idx * 60}ms` }}
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center flex-shrink-0">
                    <FileQuestion className="w-5 h-5 text-violet-400" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <h3 className="text-sm font-semibold text-white truncate">{set.name}</h3>
                      <span className={`badge ${status.class} text-[10px]`}>{status.label}</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-gray-500">
                      <span>{set.target_name}</span>
                      <span>·</span>
                      <span>{set.item_count} năng lực</span>
                      <span>·</span>
                      <span>{new Date(set.created_at).toLocaleDateString('vi-VN')}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => deleteSet(set.id)}
                      className="p-2 text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <Link
                      href={`/question-sets/${set.id}`}
                      className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 transition-colors px-3 py-1.5 rounded-lg hover:bg-indigo-500/10"
                    >
                      Xem
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
