'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Plus, Target, Users, ArrowRight, Trash2 } from 'lucide-react';

interface TargetItem {
  id: number;
  name: string;
  description: string | null;
  competency_count: number;
  created_at: string;
}

export default function TargetsPage() {
  const [targets, setTargets] = useState<TargetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');

  const fetchTargets = useCallback(async () => {
    const res = await fetch('/api/targets');
    const data = await res.json();
    setTargets(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchTargets();
  }, [fetchTargets]);

  const createTarget = async () => {
    if (!newName.trim()) return;
    await fetch('/api/targets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName, description: newDescription }),
    });
    setNewName('');
    setNewDescription('');
    setShowCreate(false);
    fetchTargets();
  };

  const deleteTarget = async (id: number) => {
    if (!confirm('Xác nhận xóa đối tượng này?')) return;
    await fetch(`/api/targets/${id}`, { method: 'DELETE' });
    fetchTargets();
  };

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Đối tượng đánh giá</h1>
          <p className="text-sm text-gray-400 mt-1">Quản lý các vị trí cần đánh giá năng lực</p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="btn-primary flex items-center gap-2 text-sm"
        >
          <Plus className="w-4 h-4" />
          Tạo mới
        </button>
      </div>

      {/* Create Form */}
      {showCreate && (
        <div className="glass-card p-6 mb-6 animate-fadeIn">
          <h3 className="text-sm font-semibold text-white mb-4">Tạo đối tượng mới</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">Tên đối tượng *</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="input-field"
                placeholder="VD: TPKD khu vực TNMT"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">Mô tả</label>
              <input
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                className="input-field"
                placeholder="Mô tả ngắn..."
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={createTarget} className="btn-primary text-sm">Tạo</button>
            <button onClick={() => setShowCreate(false)} className="btn-secondary text-sm">Hủy</button>
          </div>
        </div>
      )}

      {/* Target Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="glass-card p-6">
              <div className="skeleton h-5 w-3/4 mb-3" />
              <div className="skeleton h-4 w-1/2 mb-4" />
              <div className="skeleton h-3 w-full" />
            </div>
          ))}
        </div>
      ) : targets.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <Target className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-300 mb-2">Chưa có đối tượng nào</h3>
          <p className="text-sm text-gray-500">Tạo đối tượng đầu tiên để bắt đầu</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {targets.map((target, idx) => (
            <div
              key={target.id}
              className="glass-card p-6 group"
              style={{ animationDelay: `${idx * 80}ms` }}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500/20 to-cyan-500/20 flex items-center justify-center">
                  <Target className="w-5 h-5 text-indigo-400" />
                </div>
                <button
                  onClick={() => deleteTarget(target.id)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-500 hover:text-red-400 p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <h3 className="text-base font-semibold text-white mb-1">{target.name}</h3>
              {target.description && (
                <p className="text-sm text-gray-400 mb-3">{target.description}</p>
              )}

              <div className="flex items-center justify-between mt-4 pt-4 border-t border-white/[0.06]">
                <div className="flex items-center gap-1.5 text-xs text-gray-500">
                  <Users className="w-3.5 h-3.5" />
                  <span>{target.competency_count} năng lực</span>
                </div>
                <Link
                  href={`/targets/${target.id}`}
                  className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
                >
                  Chi tiết
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
