import { useCallback, useEffect, useState } from 'react';
import { Copy, Download, Search, Trash2, Volume2 } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { api } from '../services/api';
import type { TranslationRecord } from '../types';

export function HistoryPage() {
  const speech = useSpeechSynthesis();
  const [records, setRecords] = useState<TranslationRecord[]>([]);
  const [mode, setMode] = useState('all');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await api.getHistory({ mode, search, date_from: dateFrom, date_to: dateTo });
      setRecords(rows);
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, mode, search]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleDelete = async (id: number) => {
    await api.deleteHistory(id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
  };

  const handleClearAll = async () => {
    await api.clearHistory();
    setRecords([]);
    setConfirmClear(false);
  };

  const exportCsv = () => {
    if (records.length === 0) return;
    const header = ['ID', 'Mode', 'Input', 'Output', 'Confidence', 'DurationMs', 'CreatedAt'];
    const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = records.map((r) =>
      [
        r.id,
        r.mode,
        escape(r.input_text),
        escape(r.output_text),
        r.confidence ?? '',
        r.duration_ms ?? '',
        r.created_at,
      ].join(','),
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signbridge-history-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportTxt = () => {
    if (records.length === 0) return;
    const lines = records.map(
      (r) =>
        `[${new Date(r.created_at).toLocaleString()}] (${r.mode}) Input: ${r.input_text} -> Output: ${r.output_text}`,
    );
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signbridge-history-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Filters & Exports */}
      <div className="border border-border rounded-lg bg-surface p-4 flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-2.5 items-center flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search translations..."
              aria-label="Search translation history"
              className="w-full pl-9 pr-3 py-1.5 rounded-md border border-border bg-canvas text-xs text-text-primary"
            />
          </div>

          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            aria-label="Filter by translation mode"
            className="border border-border rounded-md bg-canvas px-2.5 py-1.5 text-xs text-text-primary"
          >
            <option value="all">All Modes</option>
            <option value="sign_to_text">Sign to Text</option>
            <option value="text_to_sign">Text to Sign</option>
            <option value="voice_to_sign">Voice to Sign</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="From date"
            className="border border-border rounded-md bg-canvas px-2.5 py-1.5 text-xs text-text-primary"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="To date"
            className="border border-border rounded-md bg-canvas px-2.5 py-1.5 text-xs text-text-primary"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={records.length === 0}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-surface-subtle disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={exportTxt}
            disabled={records.length === 0}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-surface-subtle disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Export TXT
          </button>
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            disabled={records.length === 0}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-red-500/30 text-danger text-xs font-medium hover:bg-red-500/10 disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All
          </button>
        </div>
      </div>

      {/* Confirmation Banner */}
      {confirmClear && (
        <div className="border border-red-500/40 bg-red-500/10 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-text-primary">
            Permanently delete all {records.length} translation records in your session?
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="px-3 py-1.5 rounded-md border border-border bg-surface text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleClearAll()}
              className="px-3 py-1.5 rounded-md bg-danger text-white text-xs font-medium"
            >
              Confirm Clear
            </button>
          </div>
        </div>
      )}

      {/* Records List */}
      <div className="border border-border rounded-lg bg-surface divide-y divide-border">
        {loading ? (
          <div className="p-6 text-xs text-text-secondary">Loading translation history...</div>
        ) : records.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <p className="text-sm font-medium text-text-primary">No translation history found</p>
            <p className="text-xs text-text-secondary">
              Saved translations from Live Translator, Text to Sign, or Voice to Sign appear here.
            </p>
          </div>
        ) : (
          records.map((rec) => (
            <div
              key={rec.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone="accent">{rec.mode.replace(/_/g, ' ')}</StatusBadge>
                  {rec.confidence !== null && (
                    <StatusBadge tone="neutral">
                      {Math.round(rec.confidence * 100)}% confidence
                    </StatusBadge>
                  )}
                  <span className="text-[11px] text-text-secondary">
                    {new Date(rec.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="text-sm font-medium text-text-primary break-words">
                  {rec.output_text || rec.input_text}
                </div>
                {rec.input_text && rec.output_text && rec.input_text !== rec.output_text && (
                  <div className="text-xs text-text-secondary break-words">
                    Input: {rec.input_text}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => speech.speak(rec.output_text || rec.input_text)}
                  disabled={!speech.isSupported}
                  className="p-2 rounded-md border border-border hover:bg-surface-subtle disabled:opacity-40"
                  aria-label="Replay speech"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void navigator.clipboard?.writeText(rec.output_text || rec.input_text)}
                  className="p-2 rounded-md border border-border hover:bg-surface-subtle"
                  aria-label="Copy translation"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(rec.id)}
                  className="p-2 rounded-md border border-border text-danger hover:bg-red-500/10"
                  aria-label="Delete translation record"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
