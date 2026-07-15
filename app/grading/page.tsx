'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  ClipboardCheck,
  Upload,
  Play,
  ArrowRight,
  FileSpreadsheet,
  Save,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Info
} from 'lucide-react';

interface QuestionSet {
  id: number;
  name: string;
  status: string;
  target_name: string;
  item_count: number;
}

interface QuestionSetItem {
  id: number;
  competency_group_id: number;
  competency_id: number;
  level: number;
  competency_name?: string;
  competency_definition?: string;
  group_name?: string;
  generated_questions: string[];
  signal_override: string[] | null;
  competency_signals: string[];
  effective_signals: string[];
}

export default function GradingPage() {
  const [sets, setSets] = useState<QuestionSet[]>([]);
  const [loadingSets, setLoadingSets] = useState(true);
  const [selectedSetId, setSelectedSetId] = useState<number | null>(null);
  
  // Step state
  const [step, setStep] = useState(1);
  const [maxStepReached, setMaxStepReached] = useState(1);

  // Question Set Items for Step 2
  const [items, setItems] = useState<QuestionSetItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [editedSignals, setEditedSignals] = useState<{ [itemId: number]: string }>({});
  const [isDirty, setIsDirty] = useState(false);
  const [savingSignals, setSavingSignals] = useState(false);

  // Step 3 Answer File
  const [file, setFile] = useState<File | null>(null);
  const [importingAnswers, setImportingAnswers] = useState(false);
  const [importResult, setImportResult] = useState<{
    success: boolean;
    candidateCount: number;
    unmappedColumns: string[];
    errors: string[];
  } | null>(null);

  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const signalFileInputRef = useRef<HTMLInputElement>(null);

  const fetchSets = useCallback(async () => {
    setLoadingSets(true);
    try {
      const res = await fetch('/api/question-sets');
      const data = await res.json();
      // Only show sets that are generated/active
      setSets(data.filter((s: QuestionSet) => s.status === 'generated' || s.status === 'active'));
    } catch (err) {
      console.error('Error fetching question sets:', err);
    } finally {
      setLoadingSets(false);
    }
  }, []);

  useEffect(() => {
    fetchSets();
  }, [fetchSets]);

  const fetchQuestionSetDetails = useCallback(async (setId: number) => {
    setLoadingItems(true);
    try {
      const res = await fetch(`/api/question-sets/${setId}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        
        // Initialize edited signals text
        const signalsObj: { [itemId: number]: string } = {};
        (data.items || []).forEach((item: QuestionSetItem) => {
          signalsObj[item.id] = (item.effective_signals || []).join('\n');
        });
        setEditedSignals(signalsObj);
        setIsDirty(false);
      } else {
        alert('Không thể tải chi tiết bộ câu hỏi');
      }
    } catch (err) {
      console.error(err);
      alert('Đã xảy ra lỗi khi tải chi tiết bộ câu hỏi');
    } finally {
      setLoadingItems(false);
    }
  }, []);

  useEffect(() => {
    if (selectedSetId) {
      fetchQuestionSetDetails(selectedSetId);
    } else {
      setItems([]);
      setEditedSignals({});
      setIsDirty(false);
    }
  }, [selectedSetId, fetchQuestionSetDetails]);

  const handleSelectSet = (id: number) => {
    setSelectedSetId(id);
    setStep(2);
    if (maxStepReached < 2) {
      setMaxStepReached(2);
    }
    setFile(null);
    setImportResult(null);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setFile(f);
  };

  const handleSignalXlsxUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(worksheet) as any[];

        if (json.length === 0) {
          alert('File không có dữ liệu');
          return;
        }

        const keys = Object.keys(json[0]);
        
        const competencyKey = keys.find(k => {
          const kl = k.toLowerCase();
          return kl === 'năng lực' || kl.includes('competency') || kl === 'name';
        }) || keys.find(k => k.toLowerCase().includes('năng lực'));
        
        const levelKey = keys.find(k => {
          const kl = k.toLowerCase();
          return kl === 'cấp độ' || kl.includes('level') || kl === 'lvl';
        }) || keys.find(k => k.toLowerCase().includes('cấp độ') || k.toLowerCase().includes('level'));

        const signalKey = keys.find(k => {
          const kl = k.toLowerCase();
          return kl === 'signal' || kl.includes('tín hiệu') || kl.includes('ghi chú') || kl.includes('dấu hiệu');
        }) || keys.find(k => k.toLowerCase().includes('signal') || k.toLowerCase().includes('tín hiệu'));

        if (!competencyKey || !levelKey || !signalKey) {
          alert('Không tìm thấy các cột cần thiết (Năng lực, Cấp độ, Signal) trong file Excel. Vui lòng kiểm tra lại tiêu đề các cột.');
          return;
        }

        // Map signals by competency name and level
        const signalMap: { [key: string]: string[] } = {};

        json.forEach(row => {
          const competencyVal = String(row[competencyKey] || '').trim();
          const levelStr = String(row[levelKey] || '');
          const levelMatch = levelStr.match(/\d+/);
          const levelVal = levelMatch ? parseInt(levelMatch[0], 10) : NaN;
          
          const signalVal = String(row[signalKey] || '').trim();

          if (!competencyVal || isNaN(levelVal) || !signalVal) return;

          const mapKey = `${competencyVal.toLowerCase()}_${levelVal}`;
          if (!signalMap[mapKey]) {
            signalMap[mapKey] = [];
          }

          const lines = signalVal.split('\n').map(l => l.trim()).filter(Boolean);
          signalMap[mapKey].push(...lines);
        });

        // Update state
        const newEditedSignals = { ...editedSignals };
        let matchedCount = 0;
        
        items.forEach(item => {
          const key = `${item.competency_name?.toLowerCase().trim()}_${item.level}`;
          const importedSignals = signalMap[key];
          if (importedSignals && importedSignals.length > 0) {
            matchedCount++;
            newEditedSignals[item.id] = importedSignals.join('\n');
          }
        });

        setEditedSignals(newEditedSignals);
        setIsDirty(true);
        alert(`Đã cập nhật signals từ Excel cho ${matchedCount}/${items.length} năng lực! Hãy nhấn 'Lưu Signal' để xác nhận lưu vào hệ thống.`);
      } catch (err) {
        console.error(err);
        alert('Lỗi đọc file Excel: ' + (err instanceof Error ? err.message : 'Unknown error'));
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const saveSignals = async () => {
    if (!selectedSetId) return;
    setSavingSignals(true);

    const itemsToSave = items.map(item => {
      const signalText = editedSignals[item.id] || '';
      const signalsArray = signalText
        .split('\n')
        .map(s => s.trim())
        .filter(Boolean);
      return {
        item_id: item.id,
        signals: signalsArray,
      };
    });

    try {
      const res = await fetch('/api/grading/save-signals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question_set_id: selectedSetId,
          items: itemsToSave,
        }),
      });

      if (res.ok) {
        setIsDirty(false);
        // Refresh detail data to update inheritances/badges
        await fetchQuestionSetDetails(selectedSetId);
        
        // Move to step 3
        changeStep(3);
      } else {
        const errorData = await res.json();
        alert('Lỗi lưu signals: ' + (errorData.error || 'Unknown error'));
      }
    } catch (err) {
      console.error(err);
      alert('Đã xảy ra lỗi khi lưu signals');
    } finally {
      setSavingSignals(false);
    }
  };

  const importFile = async () => {
    if (!file || !selectedSetId) return;
    setImportingAnswers(true);
    setImportResult(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('question_set_id', String(selectedSetId));

    try {
      const res = await fetch('/api/grading/import-answers', {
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
        // Move to step 4 on success
        changeStep(4);
      } else {
        setImportResult({
          success: false,
          candidateCount: 0,
          unmappedColumns: [],
          errors: [result.error || 'Import failed'],
        });
      }
    } catch (error) {
      setImportResult({
        success: false,
        candidateCount: 0,
        unmappedColumns: [],
        errors: ['Network error: ' + (error instanceof Error ? error.message : 'Unknown error')],
      });
    } finally {
      setImportingAnswers(false);
    }
  };

  const changeStep = (s: number) => {
    setStep(s);
    if (s > maxStepReached) {
      setMaxStepReached(s);
    }
  };

  const selectedSet = sets.find(s => s.id === selectedSetId);

  const stepsList = [
    { id: 1, name: 'Bộ câu hỏi' },
    { id: 2, name: 'Cấu hình Signal' },
    { id: 3, name: 'Import đáp án' },
    { id: 4, name: 'Chấm điểm' }
  ];

  return (
    <div className="animate-fadeIn pb-12">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Chấm điểm ứng viên</h1>
        <p className="text-sm text-gray-400 mt-1">Cấu hình Signal cho bộ câu hỏi, import kết quả khảo sát Excel và tiến hành đánh giá tự động.</p>
      </div>

      {/* Step Indicators */}
      <div className="flex items-center justify-between mb-8 bg-white border border-slate-200 rounded-2xl p-4 flex-wrap gap-y-2">
        {stepsList.map((s, idx) => (
          <div key={s.id} className="flex items-center flex-1 last:flex-initial min-w-[120px]">
            <button
              disabled={s.id > maxStepReached}
              onClick={() => changeStep(s.id)}
              className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl transition-all text-left ${
                step === s.id
                  ? 'bg-indigo-50 text-indigo-600 font-semibold border border-indigo-200'
                  : s.id < step
                  ? 'text-green-600 hover:bg-slate-50'
                  : 'text-slate-400 cursor-not-allowed'
              }`}
            >
              <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold border ${
                step === s.id
                  ? 'bg-indigo-100 border-indigo-200 text-indigo-600'
                  : s.id < step
                  ? 'bg-green-100 border-green-200 text-green-600'
                  : 'bg-slate-100 border-slate-200 text-slate-400'
              }`}>
                {s.id < step ? '✓' : s.id}
              </span>
              <span className="text-xs">{s.name}</span>
            </button>

            {idx < stepsList.length - 1 && (
              <ChevronRight className="w-4 h-4 text-gray-600 mx-auto hidden sm:block" />
            )}
          </div>
        ))}
      </div>

      {/* Selected Set Summary (Shown when not in Step 1) */}
      {selectedSet && step > 1 && (
        <div className="glass-card p-4 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between border-l-4 border-l-indigo-500 gap-4">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="w-8 h-8 text-indigo-400 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-white">{selectedSet.name}</h3>
              <p className="text-xs text-gray-400">{selectedSet.target_name} · {selectedSet.item_count} năng lực</p>
            </div>
          </div>
          <button
            onClick={() => {
              setSelectedSetId(null);
              changeStep(1);
              setMaxStepReached(1);
            }}
            className="btn-secondary py-1 px-3 text-xs w-full sm:w-auto"
          >
            Thay đổi bộ câu hỏi
          </button>
        </div>
      )}

      {/* STEP 1: Select Question Set */}
      {step === 1 && (
        <div className="glass-card p-5 mb-4">
          <h2 className="text-sm font-semibold text-white mb-4">Chọn bộ câu hỏi khảo sát</h2>
          {loadingSets ? (
            <div className="space-y-2">
              <div className="skeleton h-12 w-full" />
              <div className="skeleton h-12 w-full" />
            </div>
          ) : sets.length === 0 ? (
            <div className="text-sm text-gray-500 flex items-center gap-2 py-4">
              <ClipboardCheck className="w-4 h-4" />
              Chưa có bộ câu hỏi nào được tạo hoặc generate. 
              <Link href="/question-sets/new" className="text-indigo-400 hover:underline">Tạo mới ngay →</Link>
            </div>
          ) : (
            <div className="space-y-2">
              {sets.map((set) => (
                <button
                  key={set.id}
                  onClick={() => handleSelectSet(set.id)}
                  className={`w-full flex items-center gap-4 px-4 py-3 rounded-xl text-left transition-all ${
                    selectedSetId === set.id
                      ? 'bg-indigo-500/10 border border-indigo-500/30'
                      : 'bg-white/[0.02] border border-transparent hover:bg-white/[0.04]'
                  }`}
                >
                  <FileSpreadsheet className={`w-5 h-5 ${selectedSetId === set.id ? 'text-indigo-400' : 'text-gray-500'}`} />
                  <div className="flex-1">
                    <span className="text-sm text-white font-medium">{set.name}</span>
                    <p className="text-xs text-gray-500 mt-0.5">{set.target_name} · {set.item_count} năng lực</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-600" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* STEP 2: Review & Edit Signals */}
      {step === 2 && selectedSetId && (
        <div className="glass-card p-6 animate-fadeIn">
          <div className="flex flex-col md:flex-row justify-between mb-4 gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">Review & Cấu hình Signals</h2>
              <p className="text-xs text-gray-400 mt-1">
                Kiểm tra và chỉnh sửa signals của từng năng lực. Bạn có thể tự chỉnh sửa hoặc import file Excel signals để ghi đè nhanh.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start md:self-auto w-full md:w-auto">
              <button
                onClick={() => signalFileInputRef.current?.click()}
                className="btn-secondary text-xs flex items-center gap-1.5 flex-1 md:flex-none justify-center"
              >
                <Upload className="w-3.5 h-3.5" />
                Import Signal Excel
              </button>
              <input
                ref={signalFileInputRef}
                type="file"
                accept=".xlsx, .xls"
                onChange={handleSignalXlsxUpload}
                className="hidden"
              />
              <button
                onClick={saveSignals}
                disabled={savingSignals}
                className="btn-primary text-xs flex items-center gap-1.5 flex-1 md:flex-none justify-center"
              >
                <Save className="w-3.5 h-3.5" />
                {savingSignals ? 'Đang lưu...' : 'Lưu Signal & Tiếp tục'}
              </button>
            </div>
          </div>

          {isDirty && (
            <div className="mb-4 p-3 rounded-lg bg-amber-500/5 border border-amber-500/10 text-xs text-amber-400 flex items-center gap-2 animate-fadeIn">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Bạn có thay đổi chưa được lưu. Hãy bấm "Lưu Signal & Tiếp tục" trước khi chuyển bước.
            </div>
          )}

          {loadingItems ? (
            <div className="space-y-3 py-8">
              <div className="skeleton h-10 w-full" />
              <div className="skeleton h-20 w-full" />
              <div className="skeleton h-20 w-full" />
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/[0.05]">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="w-24">Nhóm</th>
                    <th className="w-48">Năng lực</th>
                    <th className="w-24">Cấp độ</th>
                    <th>Câu hỏi</th>
                    <th className="w-80">Signals (mỗi dòng một signal)</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const hasOverride = item.signal_override && item.signal_override.length > 0;
                    const hasCoreSignals = item.competency_signals && item.competency_signals.length > 0;
                    
                    let sourceBadge = (
                      <span className="badge badge-neutral text-[10px] py-0.5">
                        Fallback (Biểu hiện)
                      </span>
                    );
                    if (hasOverride) {
                      sourceBadge = (
                        <span className="badge badge-warning text-[10px] py-0.5">
                          Tùy chỉnh (Bộ CH)
                        </span>
                      );
                    } else if (hasCoreSignals) {
                      sourceBadge = (
                        <span className="badge badge-primary text-[10px] py-0.5">
                          Từ Core Signal
                        </span>
                      );
                    }

                    return (
                      <tr key={item.id}>
                        <td className="align-top py-4">
                          <span className="badge badge-neutral text-xs">{item.group_name}</span>
                        </td>
                        <td className="align-top py-4">
                          <div className="font-semibold text-white text-xs">{item.competency_name}</div>
                          {item.competency_definition && (
                            <p className="text-[10px] text-gray-500 mt-1 max-w-[180px] line-clamp-2 hover:line-clamp-none cursor-help" title={item.competency_definition}>
                              {item.competency_definition}
                            </p>
                          )}
                        </td>
                        <td className="align-top py-4">
                          <span className="badge badge-primary text-xs">Lv {item.level}</span>
                        </td>
                        <td className="align-top py-4">
                          <div className="space-y-1.5">
                            {item.generated_questions && item.generated_questions.map((q, idx) => (
                              <div key={idx} className="text-xs text-gray-300 bg-white/[0.01] p-1.5 rounded border border-white/[0.02]">
                                <span className="text-indigo-400 font-semibold mr-1 text-[10px]">Q{idx + 1}:</span>
                                {q}
                              </div>
                            ))}
                            {(!item.generated_questions || item.generated_questions.length === 0) && (
                              <span className="text-xs text-gray-500 italic">Chưa generate câu hỏi</span>
                            )}
                          </div>
                        </td>
                        <td className="align-top py-4">
                          <div className="space-y-1.5">
                            <div className="flex justify-between items-center">
                              {sourceBadge}
                            </div>
                            <textarea
                              value={editedSignals[item.id] || ''}
                              onChange={(e) => {
                                setEditedSignals(prev => ({ ...prev, [item.id]: e.target.value }));
                                setIsDirty(true);
                              }}
                              placeholder="Nhập mỗi signal trên một dòng..."
                              className="w-full min-h-[90px] bg-white border border-slate-300 focus:border-indigo-500 rounded-lg p-2 text-xs font-mono text-slate-800 outline-none transition-colors"
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* STEP 3: Import answers XLSX */}
      {step === 3 && selectedSetId && (
        <div className="glass-card p-6 animate-fadeIn max-w-2xl mx-auto">
          <h2 className="text-base font-semibold text-white mb-2">3. Tải lên file đáp án khảo sát</h2>
          <p className="text-xs text-gray-400 mb-4">Nhập file Excel kết quả trả lời của ứng viên để chấm điểm.</p>

          <div className="mb-6 p-4 rounded-xl bg-indigo-500/5 border border-indigo-500/10 text-xs text-gray-300 space-y-2">
            <div className="flex items-center gap-2 text-indigo-400 font-semibold">
              <Info className="w-4 h-4" />
              Định dạng file yêu cầu:
            </div>
            <ul className="list-disc list-inside pl-1 space-y-1.5 text-gray-400">
              <li>Có cột chứa Email dạng: <code className="text-indigo-300 bg-white/[0.04] px-1 rounded font-mono">Email FPT của anh, chị:</code></li>
              <li>Các cột câu hỏi dạng: <code className="text-indigo-300 bg-white/[0.04] px-1 rounded font-mono">Câu 1: [Câu hỏi]</code>, <code className="text-indigo-300 bg-white/[0.04] px-1 rounded font-mono">Câu 2: [Câu hỏi]...</code></li>
              <li>Hệ thống sẽ tự động bóc tách prefix "Câu X:" và khớp câu hỏi thông minh.</li>
            </ul>
          </div>

          <div
            className="border-2 border-dashed border-white/[0.08] rounded-xl p-8 text-center hover:border-indigo-500/30 transition-colors cursor-pointer mb-6"
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx, .xls"
              onChange={handleFileSelect}
              className="hidden"
            />
            <Upload className="w-10 h-10 text-gray-500 mx-auto mb-3" />
            {file ? (
              <div>
                <p className="text-sm text-white font-medium">{file.name}</p>
                <p className="text-xs text-gray-500 mt-1">{(file.size / 1024).toFixed(1)} KB</p>
              </div>
            ) : (
              <div>
                <p className="text-sm text-gray-300">Click để chọn file Excel (.xlsx, .xls)</p>
                <p className="text-xs text-gray-500 mt-1">Hỗ trợ định dạng Excel từ Google Forms / Microsoft Forms</p>
              </div>
            )}
          </div>

          {file && (
            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setFile(null);
                  setImportResult(null);
                }}
                disabled={importingAnswers}
                className="btn-secondary text-sm px-4 py-2"
              >
                Hủy
              </button>
              <button
                onClick={importFile}
                disabled={importingAnswers}
                className="btn-primary text-sm flex items-center gap-2 px-4 py-2"
              >
                {importingAnswers ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Đang xử lý...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    Import và Khớp câu hỏi
                  </>
                )}
              </button>
            </div>
          )}

          {importResult && (
            <div className={`mt-6 p-5 rounded-xl border animate-fadeIn ${
              importResult.success
                ? 'bg-green-500/5 border-green-500/10'
                : 'bg-red-500/5 border-red-500/10'
            }`}>
              {importResult.success ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-green-400" />
                    <h3 className="text-sm font-semibold text-green-400">Import thành công!</h3>
                  </div>
                  <p className="text-xs text-gray-300">
                    Đã import thành công <strong>{importResult.candidateCount} ứng viên</strong> và lập bản đồ câu hỏi.
                  </p>

                  {importResult.unmappedColumns.length > 0 && (
                    <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/10">
                      <p className="text-xs text-amber-400 font-semibold mb-1 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Lưu ý: Có {importResult.unmappedColumns.length} cột không tự động khớp được với câu hỏi mẫu:
                      </p>
                      <ul className="text-xs text-gray-400 space-y-0.5 list-disc list-inside pl-1 max-h-24 overflow-y-auto">
                        {importResult.unmappedColumns.map((col, i) => (
                          <li key={i} className="truncate" title={col}>{col}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex justify-end pt-2">
                    <button
                      onClick={() => changeStep(4)}
                      className="btn-primary text-sm flex items-center gap-1.5"
                    >
                      Tiếp tục đến Chấm điểm
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-red-400" />
                    <h3 className="text-sm font-semibold text-red-400">Import thất bại</h3>
                  </div>
                  <ul className="text-xs text-gray-400 space-y-1 pl-5 list-disc">
                    {importResult.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* STEP 4: Go to grading dashboard */}
      {step === 4 && selectedSetId && (
        <div className="glass-card p-8 animate-fadeIn max-w-md mx-auto text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-green-500/10 border border-green-500/20 flex items-center justify-center mx-auto text-green-400">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          
          <div>
            <h2 className="text-lg font-bold text-white">Sẵn sàng chấm điểm!</h2>
            <p className="text-xs text-gray-400 mt-2">
              Bộ câu hỏi đã được cấu hình signals hoàn chỉnh và đáp án khảo sát của ứng viên đã được import thành công vào hệ thống.
            </p>
          </div>

          <div className="pt-2">
            <Link
              href={`/grading/${selectedSetId}`}
              className="btn-primary text-sm w-full inline-flex items-center justify-center gap-2 py-3"
            >
              <Play className="w-4 h-4" />
              Tiến hành chấm điểm tự động
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
