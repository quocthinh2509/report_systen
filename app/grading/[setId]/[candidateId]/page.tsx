'use client';

import { useState, useEffect, useCallback, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, User, MessageSquare, TrendingUp } from 'lucide-react';

interface GradingResult {
  id: number;
  competency_name: string;
  group_name: string;
  expected_level: number;
  level: string;
  score: string;
  feedback: string;
  standard_breakdown: string;
  question_text: string;
  answer_text: string;
}

interface ResultsData {
  questionSet: { name: string };
  candidates: { id: number; email: string; branch: string; period: string }[];
  resultsByCandidate: Record<string, GradingResult[]>;
}

export default function CandidateResultPage({
  params,
}: {
  params: Promise<{ setId: string; candidateId: string }>;
}) {
  const { setId, candidateId } = use(params);
  const [data, setData] = useState<ResultsData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    const res = await fetch(`/api/grading/${setId}/results`);
    const result = await res.json();
    setData(result);
    setLoading(false);
  }, [setId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="animate-fadeIn space-y-4">
        <div className="skeleton h-8 w-64" />
        <div className="skeleton h-4 w-48" />
        {[1, 2, 3].map(i => <div key={i} className="skeleton h-32 w-full" />)}
      </div>
    );
  }

  if (!data) return <div className="text-gray-400">Không tìm thấy dữ liệu</div>;

  const candidate = data.candidates.find(c => String(c.id) === candidateId);
  const results = data.resultsByCandidate[candidateId] || [];

  if (!candidate) return <div className="text-gray-400">Không tìm thấy ứng viên</div>;

  const avgScore = results.length > 0
    ? (results.reduce((sum, r) => sum + Number(r.score || 0), 0) / results.length).toFixed(1)
    : '—';

  // Group results by competency group
  const groupedResults: Record<string, GradingResult[]> = {};
  results.forEach(r => {
    if (!groupedResults[r.group_name]) groupedResults[r.group_name] = [];
    groupedResults[r.group_name].push(r);
  });

  const getScoreColor = (score: string) => {
    const s = Number(score);
    if (s >= 7) return 'text-emerald-400 bg-emerald-500/10';
    if (s >= 5) return 'text-amber-400 bg-amber-500/10';
    return 'text-red-400 bg-red-500/10';
  };

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link href={`/grading/${setId}`} className="text-gray-500 hover:text-gray-300 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-white">Kết quả chấm điểm</h1>
          <p className="text-sm text-gray-400">{data.questionSet?.name}</p>
        </div>
      </div>

      {/* Candidate Info Card */}
      <div className="glass-card p-5 mb-6 ml-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500/25 to-purple-500/25 flex items-center justify-center">
            <User className="w-6 h-6 text-indigo-400" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-white">{candidate.email}</h2>
            <p className="text-sm text-gray-400">{candidate.branch} · {candidate.period}</p>
          </div>
          <div className="text-right">
            <div className={`text-3xl font-bold ${
              Number(avgScore) >= 7 ? 'score-high' : Number(avgScore) >= 5 ? 'score-medium' : 'score-low'
            }`}>
              {avgScore}
            </div>
            <p className="text-xs text-gray-500">Điểm TB · {results.length} năng lực</p>
          </div>
        </div>

        {/* Score Summary Bar */}
        {results.length > 0 && (
          <div className="mt-4 flex gap-1">
            {results.map((r, idx) => (
              <div
                key={idx}
                className={`h-2 flex-1 rounded-full ${
                  Number(r.score) >= 7 ? 'bg-emerald-500' : Number(r.score) >= 5 ? 'bg-amber-500' : 'bg-red-500'
                }`}
                title={`${r.competency_name}: ${r.score}/10`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Results by Group */}
      <div className="ml-8 space-y-4">
        {Object.entries(groupedResults).map(([groupName, groupResults]) => (
          <div key={groupName}>
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-semibold text-indigo-400 uppercase tracking-wider">{groupName}</h3>
            </div>

            <div className="space-y-3">
              {groupResults.map((result) => (
                <div key={result.id} className="glass-card overflow-hidden">
                  {/* Result Header */}
                  <div className="px-5 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-semibold text-white">{result.competency_name}</h4>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Level kỳ vọng: {result.expected_level} · Level đạt: {result.level || '—'}
                      </p>
                    </div>
                    <div className={`px-3 py-1.5 rounded-xl font-bold text-lg ${getScoreColor(result.score)}`}>
                      {result.score || '—'}<span className="text-xs font-normal opacity-60">/10</span>
                    </div>
                  </div>

                  {/* Q&A */}
                  <div className="px-5 py-4 space-y-3">
                    <div className="flex gap-3">
                      <MessageSquare className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs text-gray-500 mb-0.5">Câu hỏi:</p>
                        <p className="text-sm text-gray-300">{result.question_text}</p>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <User className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs text-gray-500 mb-0.5">Câu trả lời:</p>
                        <p className="text-sm text-gray-200">{result.answer_text || '(Không trả lời)'}</p>
                      </div>
                    </div>

                    {result.feedback && (
                      <div className="mt-3 p-4 rounded-xl bg-white/[0.02] border border-white/[0.04]">
                        <p className="text-xs text-gray-500 mb-1.5 font-medium">💡 Nhận xét:</p>
                        <div className="text-sm text-gray-300 leading-relaxed whitespace-pre-wrap">
                          {result.feedback}
                        </div>
                      </div>
                    )}

                    {result.standard_breakdown && (
                      <div className="mt-2 p-3 rounded-lg bg-indigo-500/5 border border-indigo-500/10">
                        <p className="text-xs text-indigo-400/80 font-medium mb-1">📊 Phân tích chuẩn:</p>
                        <p className="text-xs text-gray-400 whitespace-pre-wrap">{result.standard_breakdown}</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

        {results.length === 0 && (
          <div className="glass-card p-12 text-center">
            <TrendingUp className="w-12 h-12 text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-300 mb-2">Chưa có kết quả</h3>
            <p className="text-sm text-gray-500">Ứng viên này chưa được chấm điểm</p>
          </div>
        )}
      </div>
    </div>
  );
}
