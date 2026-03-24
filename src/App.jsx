/**
 * AI Daily Journal
 * A complete, production-ready journaling app with mood detection,
 * rule-based summaries, timeline view, and dark/light mode.
 *
 * Stack: React + Tailwind (CDN) + localStorage
 * No external APIs used.
 */

import { useState, useEffect, useRef } from "react";

// ─────────────────────────────────────────────
// MOOD ENGINE — keyword-based detection
// ─────────────────────────────────────────────
const MOOD_MAP = {
  happy: {
    keywords: [
      "happy","joy","excited","great","wonderful","love","amazing","fantastic",
      "grateful","blessed","laugh","smile","celebrate","proud","thrilled",
      "elated","content","cheerful","delight","fun","awesome","perfect",
    ],
    emoji: "😊",
    color: "amber",
    label: "Happy",
    bg: "bg-amber-100 dark:bg-amber-900/30",
    text: "text-amber-700 dark:text-amber-300",
    border: "border-amber-300 dark:border-amber-700",
    dot: "bg-amber-400",
  },
  sad: {
    keywords: [
      "sad","cry","depressed","down","unhappy","miss","lonely","lost","grief",
      "heartbreak","disappointed","upset","terrible","awful","miserable",
      "hopeless","empty","hurt","tired","exhausted","gloomy","blue",
    ],
    emoji: "😔",
    color: "blue",
    label: "Sad",
    bg: "bg-blue-100 dark:bg-blue-900/30",
    text: "text-blue-700 dark:text-blue-300",
    border: "border-blue-300 dark:border-blue-700",
    dot: "bg-blue-400",
  },
  stressed: {
    keywords: [
      "stress","anxious","anxiety","worried","overwhelmed","pressure","deadline",
      "panic","nervous","fear","dread","tense","chaos","busy","rush","hectic",
      "struggle","problem","difficult","hard","frustrated","angry","mad",
    ],
    emoji: "😤",
    color: "red",
    label: "Stressed",
    bg: "bg-red-100 dark:bg-red-900/30",
    text: "text-red-700 dark:text-red-300",
    border: "border-red-300 dark:border-red-700",
    dot: "bg-red-400",
  },
  neutral: {
    keywords: [],
    emoji: "😐",
    color: "slate",
    label: "Neutral",
    bg: "bg-slate-100 dark:bg-slate-800/50",
    text: "text-slate-600 dark:text-slate-400",
    border: "border-slate-300 dark:border-slate-700",
    dot: "bg-slate-400",
  },
};

function detectMood(text) {
  const lower = text.toLowerCase();
  const scores = { happy: 0, sad: 0, stressed: 0 };
  for (const [mood, { keywords }] of Object.entries(MOOD_MAP)) {
    if (mood === "neutral") continue;
    for (const word of keywords) {
      // count occurrences
      const regex = new RegExp(`\\b${word}\\b`, "gi");
      const matches = lower.match(regex);
      if (matches) scores[mood] += matches.length;
    }
  }
  const top = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  return top[1] > 0 ? top[0] : "neutral";
}

// ─────────────────────────────────────────────
// SUMMARY ENGINE — rule-based NLP
// ─────────────────────────────────────────────
function generateSummary(text, mood) {
  if (!text.trim()) return "";

  const sentences = text
    .replace(/\n+/g, " ")
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);

  const wordCount = text.trim().split(/\s+/).length;

  // Pick the longest sentence as the "key moment"
  const keyMoment = sentences.sort((a, b) => b.length - a.length)[0] || "";

  const moodPhrases = {
    happy: "You seem to be in high spirits today.",
    sad: "It sounds like today was an emotional day.",
    stressed: "Today appears to have been quite demanding.",
    neutral: "You had a balanced, reflective day.",
  };

  const lengthNote =
    wordCount < 50
      ? "A brief but meaningful entry."
      : wordCount < 150
      ? "A thoughtful entry."
      : "A detailed, introspective entry.";

  const summary = [
    moodPhrases[mood],
    keyMoment ? `You noted: "${keyMoment.slice(0, 80)}${keyMoment.length > 80 ? "…" : ""}".` : "",
    lengthNote,
  ]
    .filter(Boolean)
    .join(" ");

  return summary;
}

// ─────────────────────────────────────────────
// LOCAL STORAGE HELPERS
// ─────────────────────────────────────────────
const STORAGE_KEY = "ai_daily_journal_entries";

function loadEntries() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

// ─────────────────────────────────────────────
// DATE HELPERS
// ─────────────────────────────────────────────
function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function groupByDate(entries) {
  const groups = {};
  for (const entry of entries) {
    const dateKey = new Date(entry.createdAt).toDateString();
    if (!groups[dateKey]) groups[dateKey] = [];
    groups[dateKey].push(entry);
  }
  return groups;
}

// ─────────────────────────────────────────────
// COMPONENTS
// ─────────────────────────────────────────────

/** Animated word count badge */
function WordCount({ count }) {
  return (
    <span className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums">
      {count} {count === 1 ? "word" : "words"}
    </span>
  );
}

/** Mood badge pill */
function MoodBadge({ mood, size = "md" }) {
  const m = MOOD_MAP[mood];
  const sizes = {
    sm: "text-xs px-2 py-0.5 gap-1",
    md: "text-sm px-3 py-1 gap-1.5",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full font-medium border ${m.bg} ${m.text} ${m.border} ${sizes[size]}`}
    >
      <span>{m.emoji}</span>
      <span>{m.label}</span>
    </span>
  );
}

/** Single journal entry card in the timeline */
function EntryCard({ entry, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const m = MOOD_MAP[entry.mood];
  const isLong = entry.text.length > 200;

  return (
    <div
      className={`relative rounded-2xl border bg-white dark:bg-slate-900 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden`}
      style={{ borderColor: "transparent", outline: "1px solid transparent" }}
    >
      {/* Mood accent bar */}
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${m.dot} rounded-l-2xl`} />

      <div className="pl-5 pr-4 pt-4 pb-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-slate-400 dark:text-slate-500 font-medium tracking-wide uppercase">
              {formatTime(entry.createdAt)}
            </span>
            <MoodBadge mood={entry.mood} size="sm" />
          </div>
          <button
            onClick={() => onDelete(entry.id)}
            className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-400 dark:text-slate-600 dark:hover:text-red-400 transition-all text-lg leading-none cursor-pointer p-1 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
            title="Delete entry"
          >
            ×
          </button>
        </div>

        {/* Entry text */}
        <p
          className={`text-slate-700 dark:text-slate-300 text-sm leading-relaxed whitespace-pre-wrap font-light ${
            !expanded && isLong ? "line-clamp-4" : ""
          }`}
        >
          {entry.text}
        </p>
        {isLong && (
          <button
            onClick={() => setExpanded((x) => !x)}
            className="mt-1 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
          >
            {expanded ? "Show less ↑" : "Read more ↓"}
          </button>
        )}

        {/* Summary */}
        {entry.summary && (
          <div className={`mt-3 p-3 rounded-xl text-xs ${m.bg} ${m.text} leading-relaxed italic`}>
            ✦ {entry.summary}
          </div>
        )}
      </div>
    </div>
  );
}

/** The main composer */
function JournalComposer({ onSave }) {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const textareaRef = useRef(null);

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const mood = text.trim() ? detectMood(text) : null;

  function handleChange(e) {
    setText(e.target.value);
    setPreview(null);
  }

  function handlePreview() {
    if (!text.trim()) return;
    const detectedMood = detectMood(text);
    const summary = generateSummary(text, detectedMood);
    setPreview({ mood: detectedMood, summary });
  }

  function handleSave() {
    if (!text.trim()) return;
    setSaving(true);
    const detectedMood = detectMood(text);
    const summary = generateSummary(text, detectedMood);
    setTimeout(() => {
      onSave({
        id: Date.now().toString(),
        text: text.trim(),
        mood: detectedMood,
        summary,
        createdAt: new Date().toISOString(),
      });
      setText("");
      setPreview(null);
      setSaving(false);
    }, 400);
  }

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [text]);

  const m = mood ? MOOD_MAP[mood] : null;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
      {/* Header */}
      <div className="px-5 pt-5 pb-3 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="font-semibold text-slate-800 dark:text-slate-100 text-base tracking-tight">
            Today's Entry
          </h2>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>
        {mood && <MoodBadge mood={mood} />}
      </div>

      {/* Textarea */}
      <div className="px-5 py-4">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={handleChange}
          placeholder="What's on your mind today? Write freely — your thoughts, feelings, moments…"
          rows={5}
          className="w-full resize-none bg-transparent text-slate-700 dark:text-slate-200 placeholder-slate-300 dark:placeholder-slate-600 text-sm leading-7 focus:outline-none font-light tracking-wide"
          style={{ minHeight: "120px" }}
        />
      </div>

      {/* Preview block */}
      {preview && (
        <div
          className={`mx-5 mb-4 p-4 rounded-xl border text-sm ${MOOD_MAP[preview.mood].bg} ${MOOD_MAP[preview.mood].text} ${MOOD_MAP[preview.mood].border} transition-all duration-300`}
        >
          <div className="flex items-center gap-2 mb-2 font-semibold text-xs uppercase tracking-widest opacity-70">
            ✦ Insight Preview
          </div>
          <p className="leading-relaxed">{preview.summary}</p>
        </div>
      )}

      {/* Footer */}
      <div className="px-5 pb-5 flex items-center justify-between gap-3">
        <WordCount count={wordCount} />
        <div className="flex items-center gap-2">
          {text.trim() && !preview && (
            <button
              onClick={handlePreview}
              className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Preview insight
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={!text.trim() || saving}
            className={`text-sm px-5 py-2 rounded-xl font-medium transition-all duration-200 cursor-pointer ${
              text.trim() && !saving
                ? "bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-700 dark:hover:bg-white shadow-sm hover:shadow-md"
                : "bg-slate-100 dark:bg-slate-800 text-slate-300 dark:text-slate-600 cursor-not-allowed"
            }`}
          >
            {saving ? "Saving…" : "Save Entry"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Mood summary stats bar */
function MoodStats({ entries }) {
  if (!entries.length) return null;
  const counts = { happy: 0, sad: 0, stressed: 0, neutral: 0 };
  for (const e of entries) counts[e.mood]++;
  const total = entries.length;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-4">
      <h3 className="text-xs uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-3 font-semibold">
        Mood Overview
      </h3>
      <div className="flex gap-3 flex-wrap">
        {Object.entries(counts).map(([mood, count]) =>
          count > 0 ? (
            <div key={mood} className="flex flex-col items-center gap-1">
              <div className="text-2xl">{MOOD_MAP[mood].emoji}</div>
              <div className={`text-xs font-semibold ${MOOD_MAP[mood].text}`}>{count}</div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500">
                {Math.round((count / total) * 100)}%
              </div>
            </div>
          ) : null
        )}
      </div>
      {/* Mini bar chart */}
      <div className="mt-4 flex h-1.5 rounded-full overflow-hidden gap-0.5">
        {Object.entries(counts).map(([mood, count]) =>
          count > 0 ? (
            <div
              key={mood}
              className={`${MOOD_MAP[mood].dot} transition-all duration-500 rounded-full`}
              style={{ flex: count }}
              title={`${MOOD_MAP[mood].label}: ${count}`}
            />
          ) : null
        )}
      </div>
    </div>
  );
}

/** Empty state */
function EmptyState() {
  return (
    <div className="text-center py-16 px-8">
      <div className="text-5xl mb-4">📓</div>
      <h3 className="text-slate-600 dark:text-slate-400 font-medium text-base mb-2">
        Your journal awaits
      </h3>
      <p className="text-slate-400 dark:text-slate-600 text-sm max-w-xs mx-auto leading-relaxed">
        Write your first entry above. Your thoughts, captured and reflected back with insight.
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────
// APP ROOT
// ─────────────────────────────────────────────
export default function App() {
  const [entries, setEntries] = useState([]);
  const [dark, setDark] = useState(() => {
    if (typeof window !== "undefined") {
      return (
        localStorage.getItem("ai_journal_dark") === "true" ||
        window.matchMedia("(prefers-color-scheme: dark)").matches
      );
    }
    return false;
  });
  const [search, setSearch] = useState("");
  const [filterMood, setFilterMood] = useState("all");

  // Load entries from localStorage on mount
  useEffect(() => {
    setEntries(loadEntries());
  }, []);

  // Persist dark mode
  useEffect(() => {
    localStorage.setItem("ai_journal_dark", dark);
  }, [dark]);

  function handleSave(entry) {
    const updated = [entry, ...entries];
    setEntries(updated);
    saveEntries(updated);
  }

  function handleDelete(id) {
    const updated = entries.filter((e) => e.id !== id);
    setEntries(updated);
    saveEntries(updated);
  }

  // Filter + search
  const filtered = entries.filter((e) => {
    const matchesMood = filterMood === "all" || e.mood === filterMood;
    const matchesSearch =
      !search.trim() ||
      e.text.toLowerCase().includes(search.toLowerCase().trim());
    return matchesMood && matchesSearch;
  });

  const grouped = groupByDate(filtered);

  return (
    <div className={dark ? "dark" : ""}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-300">
        {/* ── NAV ── */}
        <header className="sticky top-0 z-20 backdrop-blur-md bg-slate-50/80 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-lg">✦</span>
              <span className="font-semibold tracking-tight text-base">AI Daily Journal</span>
            </div>
            <button
              onClick={() => setDark((d) => !d)}
              className="p-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors text-slate-500 dark:text-slate-400 cursor-pointer text-lg"
              title="Toggle dark mode"
            >
              {dark ? "☀️" : "🌙"}
            </button>
          </div>
        </header>

        {/* ── MAIN ── */}
        <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
          {/* Composer */}
          <JournalComposer onSave={handleSave} />

          {/* Stats */}
          {entries.length > 0 && <MoodStats entries={entries} />}

          {/* Search + Filter */}
          {entries.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search entries…"
                className="flex-1 min-w-[140px] text-sm px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 placeholder-slate-300 dark:placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-600 transition"
              />
              <select
                value={filterMood}
                onChange={(e) => setFilterMood(e.target.value)}
                className="text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 focus:outline-none cursor-pointer"
              >
                <option value="all">All moods</option>
                {Object.entries(MOOD_MAP).map(([key, val]) => (
                  <option key={key} value={key}>
                    {val.emoji} {val.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Timeline */}
          {filtered.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="space-y-8">
              {Object.entries(grouped)
                .sort((a, b) => new Date(b[0]) - new Date(a[0]))
                .map(([dateKey, dayEntries]) => (
                  <section key={dateKey}>
                    {/* Date header */}
                    <div className="flex items-center gap-3 mb-4">
                      <span className="text-xs font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                        {formatDate(dayEntries[0].createdAt)}
                      </span>
                      <div className="flex-1 h-px bg-slate-100 dark:bg-slate-800" />
                      <span className="text-xs text-slate-300 dark:text-slate-700">
                        {dayEntries.length} {dayEntries.length === 1 ? "entry" : "entries"}
                      </span>
                    </div>

                    {/* Entries */}
                    <div className="space-y-3 group">
                      {dayEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className="group"
                          style={{
                            animation: "fadeSlideIn 0.3s ease both",
                          }}
                        >
                          <EntryCard entry={entry} onDelete={handleDelete} />
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
            </div>
          )}

          {/* Footer */}
          <footer className="text-center text-xs text-slate-300 dark:text-slate-700 pb-8 pt-4">
            Your thoughts live only on your device · AI Daily Journal
          </footer>
        </main>

        {/* Global animations */}
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,600;1,400&family=DM+Sans:wght@300;400;500;600&display=swap');

          * { font-family: 'DM Sans', sans-serif; }
          h1, h2, .serif { font-family: 'Lora', serif; }

          @keyframes fadeSlideIn {
            from { opacity: 0; transform: translateY(8px); }
            to   { opacity: 1; transform: translateY(0); }
          }

          /* Delete btn appears on card hover */
          .group:hover button[title="Delete entry"] {
            opacity: 1 !important;
          }

          /* Scrollbar */
          ::-webkit-scrollbar { width: 6px; }
          ::-webkit-scrollbar-track { background: transparent; }
          ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
          .dark ::-webkit-scrollbar-thumb { background: #334155; }

          /* Textarea grow animation */
          textarea { transition: height 0.1s ease; }
        `}</style>
      </div>
    </div>
  );
}
