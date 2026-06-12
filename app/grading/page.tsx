'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { ClipboardCheck, Upload, Play, ArrowRight, FileSpreadsheet } from 'lucide-react';

interface QuestionSet {
  id: number;
  name: string;
  status: string;
  target_name: string;
  item_count: number;
}

export default function GradingPage() {
  const [sets, setSets] = useState<QuestionSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSetId, setSelectedSetId] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    success: boolean;
    candidateCount: number;
    unmappedColumns: string[];
    errors: string[];
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchSets = useCallback(async () => {
    const res = await fetch('/api/question-sets');
    const data = await res.json();
    // Only show sets that have been generated
    setSets(data.filter((s: QuestionSet) => s.status === 'generated' || s.status === 'active'));
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchSets();
  }, [fetchSets]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setFile(f);
  };

  const importFile = async () => {
    if (!file || !selectedSetId) return;
    setImporting(true);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('question_set_id', String(selectedSetId));

    try {
      const res = await fetch('/api/grading/import', {
        method: 'POST',
        body: formData,
      });
      const result = await res.json();

      if (res.ok) {
        setImportResult({
          success: true,
          candidateCount: result.candidateCount,
          unmappedColumns: result.unmappedColumns || [],
          errors: result.errors || [],
        });
      } else {
        setImportResult({
          success: false,
          candidateCount: 0,
          unmappedColumns: [],
          errors: [result.error || 'Import failed'],
        });
      }
    } catch {
      setImportResult({
        success: false,
        candidateCount: 0,
        unmappedColumns: [],
        errors: ['Network error'],
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="animate-fadeIn">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Chấm điểm</h1>
        <p className="text-sm text-gray-400 mt-1">Import đáp án từ CSV và chấm điểm tự động</p>
      </div>

      {/* Step 1: Select Question Set */}
      <div className="glass-card p-5 mb-4">
        <h2 className="text-sm font-semibold text-white mb-3">1. Chọn bộ câu hỏi</h2>
        {loading ? (
          <div className="skeleton h-10 w-full" />
        ) : sets.length === 0 ? (
          <div className="text-sm text-gray-500 flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4" />
            Chưa có bộ câu hỏi nào đã generate. 
            <Link href="/question-sets/new" className="text-indigo-400 hover:underline">Tạo mới →</Link>
          </div>
        ) : (
          <div className="space-y-2">
            {sets.map((set) => (
              <button
                key={set.id}
                onClick={() => setSelectedSetId(set.id)}
                className={`w-full flex items-center gap-4 px-4 py-3 rounded-xl text-left transition-all ${
                  selectedSetId === set.id
                    ? 'bg-indigo-500/10 border border-indigo-500/30'
                    : 'bg-white/[0.02] border border-transparent hover:bg-white/[0.04]'
                }`}
              >
                <FileSpreadsheet className={`w-5 h-5 ${selectedSetId === set.id ? 'text-indigo-400' : 'text-gray-500'}`} />
                <div className="flex-1">
                  <span className="text-sm text-white">{set.name}</span>
                  <p className="text-xs text-gray-500">{set.target_name} · {set.item_count} năng lực</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Step 2: Upload CSV */}
      {selectedSetId && (
        <div className="glass-card p-5 mb-4 animate-fadeIn">
          <h2 className="text-sm font-semibold text-white mb-3">2. Upload file CSV</h2>
          <div
            className="border-2 border-dashed border-white/[0.08] rounded-xl p-8 text-center hover:border-indigo-500/30 transition-colors cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleFileSelect}
              className="hidden"
            />
            <Upload className="w-8 h-8 text-gray-500 mx-auto mb-3" />
            {file ? (
              <div>
                <p className="text-sm text-white font-medium">{file.name}</p>
                <p className="text-xs text-gray-500 mt-1">{(file.size / 1024).toFixed(1)} KB</p>
              </div>
            ) : (
              <div>
                <p className="text-sm text-gray-300">Click để chọn file CSV</p>
                <p className="text-xs text-gray-500 mt-1">Hỗ trợ file export từ Google Sheet</p>
              </div>
            )}
          </div>

          {file && (
            <div className="mt-4 flex gap-2">
              <button
                onClick={importFile}
                disabled={importing}
                className="btn-primary text-sm flex items-center gap-2"
              >
                <Play className="w-4 h-4" />
                {importing ? 'Đang import...' : 'Import'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Import Result */}
      {importResult && (
        <div className={`glass-card p-5 mb-4 animate-fadeIn ${importResult.success ? 'border-green-500/20' : 'border-red-500/20'}`}>
          {importResult.success ? (
            <>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-full bg-green-500/15 flex items-center justify-center">
                  <ClipboardCheck className="w-4 h-4 text-green-400" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-green-400">Import thành công!</h3>
                  <p className="text-xs text-gray-400">{importResult.candidateCount} ứng viên đã được import</p>
                </div>
              </div>

              {importResult.unmappedColumns.length > 0 && (
                <div className="mt-3 p-3 rounded-lg bg-amber-500/5 border border-amber-500/10">
                  <p className="text-xs text-amber-400 font-medium mb-1">
                    ⚠️ {importResult.unmappedColumns.length} cột chưa map được:
                  </p>
                  <ul className="text-xs text-gray-400 space-y-0.5">
                    {importResult.unmappedColumns.slice(0, 5).map((col, i) => (
                      <li key={i} className="truncate">• {col}</li>
                    ))}
                  </ul>
                </div>
              )}

              <Link
                href={`/grading/${selectedSetId}`}
                className="btn-primary text-sm inline-flex items-center gap-2 mt-4"
              >
                Tiến hành chấm điểm
                <ArrowRight className="w-4 h-4" />
              </Link>
            </>
          ) : (
            <div>
              <h3 className="text-sm font-semibold text-red-400 mb-2">Import thất bại</h3>
              <ul className="text-xs text-gray-400 space-y-1">
                {importResult.errors.map((err, i) => (
                  <li key={i}>• {err}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
