import { useCallback, useEffect, useState } from 'react';
import { Bookmark, Search, VideoOff, X } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { api } from '../services/api';
import type { SignRecord } from '../types';

const ALPHABET = ['all', '#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];

export function DictionaryPage() {
  const [signs, setSigns] = useState<SignRecord[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [letter, setLetter] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [detail, setDetail] = useState<SignRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSigns = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await api.getSigns({
        search,
        category,
        letter,
        favorites_only: favoritesOnly,
      });
      setSigns(rows);
    } finally {
      setLoading(false);
    }
  }, [category, favoritesOnly, letter, search]);

  useEffect(() => {
    void loadSigns();
  }, [loadSigns]);

  const openDetail = async (id: number) => {
    const full = await api.getSign(id);
    setDetail(full);
  };

  const handleToggleFav = async (id: number) => {
    const res = await api.toggleFavorite(id);
    setSigns((prev) => prev.map((s) => (s.id === id ? { ...s, is_favorite: res.is_favorite } : s)));
    if (detail?.id === id) {
      setDetail({ ...detail, is_favorite: res.is_favorite });
    }
  };

  return (
    <div className="space-y-4">
      {/* Search and Category Bar */}
      <div className="border border-border rounded-lg bg-surface p-4 space-y-3">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ISL dictionary by word or description..."
              aria-label="Search ISL dictionary"
              className="w-full pl-9 pr-3 py-2 rounded-md border border-border bg-canvas text-xs text-text-primary"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="border border-border rounded-md bg-canvas px-3 py-2 text-xs text-text-primary"
          >
            <option value="all">All Categories</option>
            <option value="alphabets">Alphabets</option>
            <option value="numbers">Numbers</option>
            <option value="greetings">Greetings</option>
            <option value="common_words">Common Words</option>
            <option value="daily_communication">Daily Communication</option>
            <option value="emergency">Emergency</option>
          </select>

          <label className="inline-flex items-center gap-2 text-xs text-text-secondary px-3 py-2 border border-border rounded-md cursor-pointer">
            <input
              type="checkbox"
              checked={favoritesOnly}
              onChange={(e) => setFavoritesOnly(e.target.checked)}
            />
            Favorites Only
          </label>
        </div>

        {/* Alphabetical Index */}
        <div className="flex flex-wrap gap-1 pt-1">
          {ALPHABET.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setLetter(ch)}
              className={`px-2 py-1 rounded text-[11px] font-medium ${
                letter === ch
                  ? 'bg-accent text-white'
                  : 'bg-canvas border border-border text-text-secondary hover:text-text-primary'
              }`}
            >
              {ch === 'all' ? 'All' : ch}
            </button>
          ))}
        </div>
      </div>

      {/* Dictionary Grid */}
      {loading ? (
        <div className="text-xs text-text-secondary p-6">Loading ISL dictionary...</div>
      ) : signs.length === 0 ? (
        <div className="border border-dashed border-border rounded-lg p-8 text-center text-xs text-text-secondary">
          No signs found for the selected filters.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {signs.map((sign) => (
            <div
              key={sign.id}
              className="border border-border rounded-lg bg-surface p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-text-primary">{sign.word}</h3>
                    <div className="text-[11px] text-text-secondary capitalize">
                      {sign.category.replace(/_/g, ' ')} · {sign.two_handed ? 'Two-handed' : 'One-handed'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleFav(sign.id)}
                    aria-label={sign.is_favorite ? `Remove ${sign.word} from favorites` : `Favorite ${sign.word}`}
                    className={`p-1.5 rounded-md border ${
                      sign.is_favorite
                        ? 'border-accent text-accent bg-accent/10'
                        : 'border-border text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-text-secondary line-clamp-2">{sign.description}</p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border">
                <StatusBadge
                  tone={
                    sign.assets[0]?.verification_status === 'verified' ? 'success' : 'neutral'
                  }
                >
                  {sign.assets[0]?.verification_status === 'verified'
                    ? 'Media Verified'
                    : 'Media Pending'}
                </StatusBadge>
                <button
                  type="button"
                  onClick={() => void openDetail(sign.id)}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  View Details
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detailed Sign Modal */}
      {detail && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sign-detail-title"
        >
          <div className="bg-surface border border-border rounded-lg max-w-lg w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs uppercase tracking-wider text-text-secondary">
                  {detail.language} · {detail.category.replace(/_/g, ' ')}
                </div>
                <h3 id="sign-detail-title" className="text-xl font-bold text-text-primary">
                  {detail.word}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="p-1.5 rounded-md border border-border text-text-secondary hover:text-text-primary"
                aria-label="Close sign details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-text-secondary">{detail.description}</p>
            <div className="text-xs bg-surface-subtle border border-border rounded p-3">
              <span className="font-medium text-text-primary">Hand Shape: </span>
              {detail.hand_shape_notes}
            </div>

            <div className="border border-border rounded-md bg-canvas p-4 text-center">
              {detail.assets[0]?.verification_status === 'verified' && detail.assets[0]?.asset_path ? (
                <video src={detail.assets[0].asset_path} controls className="w-full rounded" />
              ) : (
                <div className="space-y-1 py-3">
                  <VideoOff className="w-5 h-5 text-text-secondary mx-auto" />
                  <div className="text-xs font-medium text-text-primary">
                    Verified ISL Video Asset Not Yet Bundled
                  </div>
                  <div className="text-[11px] text-text-secondary">
                    Source: {detail.assets[0]?.source} · License: {detail.assets[0]?.license}
                  </div>
                </div>
              )}
            </div>

            {detail.related_signs.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-text-secondary">Related Signs</div>
                <div className="flex flex-wrap gap-1.5">
                  {detail.related_signs.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => void openDetail(rel.id)}
                      className="px-2.5 py-1 rounded border border-border bg-canvas text-xs hover:bg-surface-subtle"
                    >
                      {rel.word}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
