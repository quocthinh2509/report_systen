'use client';

import { useState, useEffect, useCallback, useRef, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Play, Download, User, ArrowRight } from 'lucide-react';

interface Candidate {
  id: number;
  email: string;
  branch: string;
  period: string;
}

interface GradingResult {
  candidate_id: number;
  competency_name: string;
  group_name: string;
  level: string;
  score: string;
  feedback: string;
}

interface SSEEvent {
  type: 'start' | 'progress' | 'error' | 'complete';
  total?: number;
  graded?: number;
  errors?: number;
  current?: {
    candidateId: number;
    competency: string;
    score: string;
    level: string;
  };
  error?: string;
}

export default function GradingSetPage({
  params,
}: {
  params: Promise<{ setId: string }>;
}) {
  const { setId } = use(params);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [resultsByCandidate, setResultsByCandidate] = useState<Record<string, GradingResult[]>>({});
  const [loading, setLoading] = useState(true);
  const [grading, setGrading] = useState(false);
  const [progress, setProgress] = useState({ graded: 0, total: 0, errors: 0 });
  const [apiToken, setApiToken] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const fetchResults = useCallback(async () => {
    const res = await fetch(`/api/grading/${setId}/results`);
    const data = await res.json();
    setCandidates(data.candidates || []);
    setResultsByCandidate(data.resultsByCandidate || {});
    setLoading(false);
  }, [setId]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const startGrading = async () => {
    if (!apiToken) return;
    setGrading(true);
    setProgress({ graded: 0, total: 0, errors: 0 });

    abortRef.current = new AbortController();

    try {
      const res = await fetch('/api/grading/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question_set_id: Number(setId),
          api_token: apiToken,
        }),
        signal: abortRef.current.signal,
      });

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        let buffer = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const event: SSEEvent = JSON.parse(line.slice(6));
                if (event.type === 'progress' || event.type === 'complete') {
                  setProgress({
                    graded: event.graded || 0,
                    total: event.total || 0,
                    errors: event.errors || 0,
                  });
                }
              } catch {
                // ignore parse errors
              }
            }
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.error('Grading error:', err);
      }
    } finally {
      setGrading(false);
      fetchResults();
    }
  };

  const exportResults = () => {
    const headers = ['Email', 'Chi nhánh', 'Kỳ', 'Năng lực', 'Nhóm', 'Level', 'Điểm', 'Nhận xét'];
    const rows: string[][] = [];

    for (const candidate of candidates) {
      const results = resultsByCandidate[String(candidate.id)] || [];
      for (const r of results) {
        rows.push([
          candidate.email,
          candidate.branch,
          candidate.period,
          r.competency_name,
          r.group_name,
          r.level,
          r.score,
          (r.feedback || '').replace(/"/g, '""'),
        ]);
      }
    }

    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grading_results_${setId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="animate-fadeIn space-y-4">
        <div className="skeleton h-8 w-64" />
        <div className="skeleton h-4 w-48" />
        <div className="glass-card p-6">
          {[1, 2, 3].map(i => <div key={i} className="skeleton h-16 w-full mb-3" />)}
        </div>
      </div>
    );
  }

  const hasResults = Object.keys(resultsByCandidate).length > 0;

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <Link href="/grading" className="text-gray-500 hover:text-gray-300 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="text-2xl font-bold text-white">Chấm điểm Batch</h1>
      </div>
      <p className="text-sm text-gray-400 mb-6 ml-8">{candidates.length} ứng viên</p>

      {/* Grading Controls */}
      <div className="glass-card p-5 mb-6 ml-8">
        <div className="flex items-center gap-3 flex-wrap">
          <input
            type="password"
            value={apiToken}
            onChange={(e) => setApiToken(e.target.value)}
            className="input-field max-w-xs"
            placeholder="API Token..."
          />
          <button
            onClick={startGrading}
            disabled={grading || !apiToken}
            className="btn-primary text-sm flex items-center gap-2"
          >
            <Play className="w-4 h-4" />
            {grading ? 'Đang chấm...' : 'Chấm điểm tất cả'}
          </button>
          {hasResults && (
            <button onClick={exportResults} className="btn-secondary text-sm flex items-center gap-1.5">
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          )}
        </div>

        {/* Progress Bar */}
        {grading && progress.total > 0 && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-gray-400 mb-1.5">
              <span>{progress.graded}/{progress.total} câu</span>
              <span>{Math.round((progress.graded / progress.total) * 100)}%</span>
            </div>
            <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 rounded-full transition-all duration-300"
                style={{ width: `${(progress.graded / progress.total) * 100}%` }}
              />
            </div>
            {progress.errors > 0 && (
              <p className="text-xs text-red-400 mt-1">{progress.errors} lỗi</p>
            )}
          </div>
        )}
      </div>

      {/* Candidates List */}
      <div className="ml-8 space-y-3">
        {candidates.map((candidate) => {
          const results = resultsByCandidate[String(candidate.id)] || [];
          const avgScore = results.length > 0
            ? (results.reduce((sum, r) => sum + Number(r.score || 0), 0) / results.length).toFixed(1)
            : null;

          return (
            <Link
              key={candidate.id}
              href={`/grading/${setId}/${candidate.id}`}
              className="glass-card p-5 flex items-center gap-4 group hover:border-indigo-500/20 transition-all"
            >
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500/20 to-purple-500/20 flex items-center justify-center flex-shrink-0">
                <User className="w-5 h-5 text-indigo-400" />
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-medium text-white truncate">{candidate.email}</h3>
                <p className="text-xs text-gray-500">
                  {candidate.branch} · {candidate.period}
                </p>
              </div>

              <div className="flex items-center gap-4">
                {avgScore !== null ? (
                  <div className="text-right">
                    <div className={`text-lg font-bold ${
                      Number(avgScore) >= 7 ? 'score-high' : Number(avgScore) >= 5 ? 'score-medium' : 'score-low'
                    }`}>
                      {avgScore}
                    </div>
                    <p className="text-[10px] text-gray-500">{results.length} năng lực</p>
                  </div>
                ) : (
                  <span className="badge badge-neutral text-[10px]">Chưa chấm</span>
                )}
                <ArrowRight className="w-4 h-4 text-gray-600 group-hover:text-indigo-400 transition-colors" />
              </div>
            </Link>
          );
        })}

        {candidates.length === 0 && (
          <div className="glass-card p-12 text-center">
            <User className="w-12 h-12 text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-300 mb-2">Chưa có ứng viên</h3>
            <p className="text-sm text-gray-500">Import file CSV để thêm ứng viên</p>
          </div>
        )}
      </div>
    </div>
  );
}
