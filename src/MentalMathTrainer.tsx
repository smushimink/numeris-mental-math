import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Brain, Timer, Target, Zap, RotateCcw, Play, Trophy, Lightbulb, X, Shield, CalendarDays, Share2, CheckCircle2 } from 'lucide-react';

const STORAGE_KEY = 'numeris_lifetime_v1';

type LifetimeStats = {
  totalAnswered: number;
  totalCorrect: number;
  bestStreak: number;
};

function loadLifetime(): LifetimeStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as LifetimeStats;
  } catch { /* ignore */ }
  return { totalAnswered: 0, totalCorrect: 0, bestStreak: 0 };
}

function saveLifetime(s: LifetimeStats) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

// ── Daily Streak ─────────────────────────────────────────────────────────────
const STREAK_KEY = 'numeris_streak_v1';
type StreakData = { currentStreak: number; lastDate: string };

function loadStreak(): StreakData {
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    if (raw) return JSON.parse(raw) as StreakData;
  } catch { /* ignore */ }
  return { currentStreak: 0, lastDate: '' };
}

function computeStreak(data: StreakData): StreakData {
  const today = getTodayKey_simple();
  const yesterday = getYesterdayKey();
  if (data.lastDate === today) return data; // already logged today
  if (data.lastDate === yesterday) return { currentStreak: data.currentStreak + 1, lastDate: today };
  return { currentStreak: 1, lastDate: today }; // streak broken
}

function getTodayKey_simple(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function saveStreak(s: StreakData) {
  try { localStorage.setItem(STREAK_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

// ── XP & Levels ──────────────────────────────────────────────────────────────
const XP_KEY = 'numeris_xp_v1';

const LEVELS = [
  { level: 1, label: 'Beginner', minXp: 0 },
  { level: 2, label: 'Arithmetician', minXp: 100 },
  { level: 3, label: 'Analyst', minXp: 300 },
  { level: 4, label: 'Trader', minXp: 700 },
  { level: 5, label: 'Quant', minXp: 1500 },
  { level: 6, label: 'Quant Master', minXp: 3000 },
] as const;

function getLevel(xp: number) {
  return [...LEVELS].reverse().find((l) => xp >= l.minXp) ?? LEVELS[0];
}

function getNextLevel(xp: number) {
  const current = getLevel(xp);
  return LEVELS.find((l) => l.level === current.level + 1) ?? null;
}

function loadXp(): number {
  try { return Number(localStorage.getItem(XP_KEY) ?? 0); } catch { return 0; }
}

function saveXp(xp: number) {
  try { localStorage.setItem(XP_KEY, String(xp)); } catch { /* ignore */ }
}

type OperationSymbol = '+' | '−' | '×' | '÷' | '%';

const OPERATION_LABELS: Record<OperationSymbol, string> = {
  '+': 'Addition',
  '−': 'Subtraction',
  '×': 'Multiplication',
  '÷': 'Division',
  '%': 'Percentages',
};

const TIPS: Record<OperationSymbol, { title: string; steps: string[] }[]> = {
  '+': [
    {
      title: 'Round then adjust',
      steps: [
        'Round one number to the nearest 10/100.',
        'Add the rounded number.',
        'Adjust by the difference.',
        'e.g. 48 + 37 → 50 + 37 = 87, minus 2 = 85',
      ],
    },
    {
      title: 'Left-to-right addition',
      steps: [
        'Add the hundreds first, then tens, then units.',
        'e.g. 346 + 278 → 300+200=500, 40+70=110, 6+8=14 → 624',
      ],
    },
  ],
  '−': [
    {
      title: 'Round up and adjust',
      steps: [
        'Round the subtrahend up to the nearest 10.',
        'Subtract, then add back the difference.',
        'e.g. 83 − 47 → 83 − 50 = 33, +3 = 36',
      ],
    },
    {
      title: 'Count up (Austrian method)',
      steps: [
        'Count up from the smaller to the larger.',
        'e.g. 92 − 67: 67→70 (+3), 70→92 (+22) = 25',
      ],
    },
  ],
  '×': [
    {
      title: 'Break into parts (distributive)',
      steps: [
        'Split one factor into friendly pieces.',
        'e.g. 17 × 8 → (10×8) + (7×8) = 80 + 56 = 136',
      ],
    },
    {
      title: 'Multiply by 5 trick',
      steps: [
        'Multiply by 10, then halve.',
        'e.g. 48 × 5 → 480 ÷ 2 = 240',
      ],
    },
    {
      title: 'Near-100 squaring',
      steps: [
        'e.g. 96² → (96−4)(96+4) + 4² = 92×100 + 16 = 9,216',
        'Uses (a−b)(a+b) = a²−b²',
      ],
    },
  ],
  '÷': [
    {
      title: 'Simplify the fraction first',
      steps: [
        'Divide both numbers by a common factor.',
        'e.g. 144 ÷ 16 → 72 ÷ 8 → 36 ÷ 4 = 9',
      ],
    },
    {
      title: 'Multiply the divisor up',
      steps: [
        'Ask: what × divisor = dividend?',
        'e.g. 195 ÷ 15 → 15×10=150, 15×3=45, so 13',
      ],
    },
  ],
  '%': [
    {
      title: '10% anchor method',
      steps: [
        'Find 10% first (move decimal left one), then scale.',
        'e.g. 35% of 240 → 10%=24, 30%=72, 5%=12 → 84',
      ],
    },
    {
      title: 'Flip the percentage',
      steps: [
        'x% of y = y% of x (often easier).',
        'e.g. 7% of 50 = 50% of 7 = 3.5',
      ],
    },
    {
      title: 'Quick market-cap style',
      steps: [
        'Round price to nearest $5/$10, estimate shares in round millions.',
        'e.g. $48.50 × 150M → $50×150M=$7.5B, minus $1.50×150M=$225M → ~$7.275B',
      ],
    },
  ],
};

type Mode = 'addition' | 'subtraction' | 'multiplication' | 'division' | 'percentages' | 'mixed' | 'quant';

type Question = {
  prompt: string;
  answer: number;
  mode: Exclude<Mode, 'mixed'>;
  hint?: string;
};

type Result = {
  correct: boolean;
  timeMs: number;
  question: string;
  userAnswer: string;
  correctAnswer: number;
};

const MODES: { key: Mode; label: string }[] = [
  { key: 'addition', label: 'Addition' },
  { key: 'subtraction', label: 'Subtraction' },
  { key: 'multiplication', label: 'Multiplication' },
  { key: 'division', label: 'Division' },
  { key: 'percentages', label: 'Percentages' },
  { key: 'mixed', label: 'Mixed' },
  { key: 'quant', label: '⚡ Quant' },
];

const DIFFICULTIES = [
  { key: 'easy', label: 'Easy' },
  { key: 'medium', label: 'Medium' },
  { key: 'hard', label: 'Hard' },
] as const;

type Difficulty = (typeof DIFFICULTIES)[number]['key'];

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[randInt(0, arr.length - 1)];
}

function roundIfNeeded(n: number) {
  return Number.isInteger(n) ? n : Number(n.toFixed(2));
}

function generateQuantQuestion(): Question {
  const type = pick([
    'ev', 'ev', 'ev',
    'prob_coin', 'prob_coin',
    'prob_dice',
    'option_payoff', 'option_payoff',
    'market_cap',
    'pct_change', 'pct_change',
    'rule_of_72',
    'margin',
    'pe_implied',
  ] as const);

  if (type === 'ev') {
    // EV = p * gain - (1-p) * loss
    const p = pick([0.3, 0.4, 0.5, 0.6, 0.7]);
    const gain = pick([100, 200, 300, 400, 500, 600]);
    const loss = pick([50, 100, 150, 200, 250]);
    const ev = roundIfNeeded(p * gain - (1 - p) * loss);
    return {
      prompt: `EV: ${p * 100}% chance win $${gain}, else lose $${loss}`,
      answer: ev,
      mode: 'quant',
      hint: `${p}×${gain} − ${roundIfNeeded(1 - p)}×${loss}`,
    };
  }

  if (type === 'prob_coin') {
    const n = pick([2, 3, 4]);
    const k = pick([0, n]); // all heads or all tails
    const prob = roundIfNeeded((0.5 ** n) * 100);
    const label = k === 0 ? 'tails' : 'heads';
    return {
      prompt: `P(${n} ${label} in a row) × 100`,
      answer: prob,
      mode: 'quant',
      hint: `(1/2)^${n} × 100`,
    };
  }

  if (type === 'prob_dice') {
    const faces = 6;
    const target = pick([1, 2, 3, 4, 5, 6]);
    const rolls = pick([1, 2]);
    const prob = roundIfNeeded((1 - (1 - 1 / faces) ** rolls) * 100);
    return {
      prompt: `P(rolling ${target} in ${rolls} ${rolls === 1 ? 'roll' : 'rolls'}) × 100`,
      answer: roundIfNeeded(prob),
      mode: 'quant',
      hint: `1 − (5/6)^${rolls}, × 100`,
    };
  }

  if (type === 'option_payoff') {
    const strike = pick([100, 120, 150, 200, 250]);
    const spot = strike + pick([10, 15, 20, 25, 30, 40, 50]);
    const premium = pick([5, 8, 10, 12, 15]);
    const payoff = spot - strike - premium;
    return {
      prompt: `Call: K=${strike}, spot=${spot}, premium=${premium}. P&L?`,
      answer: payoff,
      mode: 'quant',
      hint: `spot − strike − premium`,
    };
  }

  if (type === 'market_cap') {
    const price = pick([24, 48, 72, 96, 120, 180, 240]);
    const shares = pick([50, 75, 100, 120, 150, 200, 250]); // millions
    const mcap = roundIfNeeded((price * shares) / 1000); // $B
    return {
      prompt: `Market cap ($B): $${price} stock × ${shares}M shares`,
      answer: mcap,
      mode: 'quant',
      hint: `price × shares ÷ 1000`,
    };
  }

  if (type === 'pct_change') {
    const from = pick([80, 100, 120, 150, 200, 250, 400, 500]);
    const to = pick([-40, -30, -25, -20, -15, -10, 10, 15, 20, 25, 30, 40, 50].map((d) => from + (from * d) / 100));
    const chg = roundIfNeeded(((to - from) / from) * 100);
    return {
      prompt: `% change: ${from} → ${to}`,
      answer: chg,
      mode: 'quant',
      hint: `(new − old) / old × 100`,
    };
  }

  if (type === 'rule_of_72') {
    const rate = pick([2, 3, 4, 6, 8, 9, 12]);
    return {
      prompt: `Rule of 72: years to double at ${rate}%/yr?`,
      answer: roundIfNeeded(72 / rate),
      mode: 'quant',
      hint: `72 ÷ ${rate}`,
    };
  }

  if (type === 'margin') {
    const rev = pick([100, 200, 400, 500, 800, 1000]);
    const marginPct = pick([10, 15, 20, 25, 30, 40]);
    const profit = roundIfNeeded((marginPct / 100) * rev);
    return {
      prompt: `Revenue $${rev}M, ${marginPct}% margin. Profit ($M)?`,
      answer: profit,
      mode: 'quant',
      hint: `${rev} × ${marginPct / 100}`,
    };
  }

  // pe_implied: stock price = EPS × P/E
  const eps = pick([1, 2, 2.5, 3, 4, 5, 6, 8, 10]);
  const pe = pick([10, 15, 18, 20, 22, 25, 30]);
  return {
    prompt: `P/E = ${pe}, EPS = $${eps}. Stock price?`,
    answer: roundIfNeeded(eps * pe),
    mode: 'quant',
    hint: `EPS × P/E`,
  };
}

function generateQuestion(mode: Mode, difficulty: Difficulty): Question {
  if (mode === 'quant') return generateQuantQuestion();

  const actualMode: Exclude<Mode, 'mixed'> =
    mode === 'mixed'
      ? pick(['addition', 'subtraction', 'multiplication', 'division', 'percentages'])
      : mode;

  if (actualMode === 'addition') {
    const range = difficulty === 'easy' ? 50 : difficulty === 'medium' ? 500 : 5000;
    const a = randInt(10, range);
    const b = randInt(10, range);
    return { prompt: `${a} + ${b}`, answer: a + b, mode: actualMode };
  }

  if (actualMode === 'subtraction') {
    const range = difficulty === 'easy' ? 50 : difficulty === 'medium' ? 500 : 5000;
    const a = randInt(20, range);
    const b = randInt(10, a);
    return { prompt: `${a} − ${b}`, answer: a - b, mode: actualMode };
  }

  if (actualMode === 'multiplication') {
    const max = difficulty === 'easy' ? 12 : difficulty === 'medium' ? 25 : 99;
    const min = difficulty === 'easy' ? 2 : difficulty === 'medium' ? 5 : 11;
    const a = randInt(min, max);
    const b = randInt(min, max);
    return { prompt: `${a} × ${b}`, answer: a * b, mode: actualMode };
  }

  if (actualMode === 'division') {
    const divisor = difficulty === 'easy' ? randInt(2, 12) : difficulty === 'medium' ? randInt(3, 20) : randInt(7, 25);
    const quotient = difficulty === 'easy' ? randInt(2, 12) : difficulty === 'medium' ? randInt(4, 25) : randInt(8, 40);
    const dividend = divisor * quotient;
    return { prompt: `${dividend} ÷ ${divisor}`, answer: quotient, mode: actualMode };
  }

  const base = difficulty === 'easy' ? pick([50, 100, 200, 500]) : difficulty === 'medium' ? pick([120, 240, 360, 750, 1200]) : pick([1250, 2400, 3600, 8500, 12000]);
  const pct = difficulty === 'easy' ? pick([5, 10, 20, 25, 50]) : difficulty === 'medium' ? pick([12, 15, 18, 35, 40]) : pick([7, 13, 17, 22, 37]);
  const answer = roundIfNeeded((pct / 100) * base);
  return { prompt: `${pct}% of ${base}`, answer, mode: actualMode };
}

// ── Daily Challenge ──────────────────────────────────────────────────────────

const DAILY_STORAGE_KEY = 'numeris_daily_v1';
const CHALLENGE_SIZE = 5;
// Epoch for challenge numbering
const CHALLENGE_EPOCH = new Date('2026-01-01').getTime();

type DailyResult = {
  correct: boolean;
  timeMs: number;
  question: string;
  correctAnswer: number;
  userAnswer: string;
};

type DailySave = {
  dateKey: string;
  results: DailyResult[];
};

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getChallengeNumber(): number {
  return Math.max(1, Math.floor((Date.now() - CHALLENGE_EPOCH) / 86_400_000) + 1);
}

/** Simple seeded pseudo-random number generator (LCG). Returns 0..1. */
function makeSeededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = Math.imul(1664525, s) + 1013904223;
    return (s >>> 0) / 4294967295;
  };
}

function seededPick<T>(rand: () => number, arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}

function seededRandInt(rand: () => number, min: number, max: number): number {
  return Math.floor(rand() * (max - min + 1)) + min;
}

function generateDailyQuestions(): Question[] {
  const dateKey = getTodayKey();
  const seed = dateKey.split('-').reduce((acc, p) => acc * 100 + Number(p), 0);
  const rand = makeSeededRand(seed);

  const questions: Question[] = [];

  // 1. Multiplication — interview-range numbers
  const ma = seededRandInt(rand, 12, 35);
  const mb = seededRandInt(rand, 11, 30);
  questions.push({ prompt: `${ma} × ${mb}`, answer: ma * mb, mode: 'multiplication' });

  // 2. Percentage — finance-style
  const pct = seededPick(rand, [7, 10, 12, 15, 17, 18, 20, 22, 25, 35, 40]);
  const base = seededPick(rand, [120, 240, 360, 480, 750, 800, 1200, 2400, 4800]);
  const pctAns = roundIfNeeded((pct / 100) * base);
  questions.push({ prompt: `${pct}% of ${base}`, answer: pctAns, mode: 'percentages' });

  // 3. Addition — multi-digit
  const aa = seededRandInt(rand, 150, 9999);
  const ab = seededRandInt(rand, 150, 9999);
  questions.push({ prompt: `${aa} + ${ab}`, answer: aa + ab, mode: 'addition' });

  // 4. Division — clean quotient
  const divisor = seededPick(rand, [4, 5, 6, 7, 8, 9, 11, 12, 15, 16, 20, 25]);
  const quotient = seededRandInt(rand, 8, 45);
  const dividend = divisor * quotient;
  questions.push({ prompt: `${dividend} ÷ ${divisor}`, answer: quotient, mode: 'division' });

  // 5. Subtraction — larger numbers
  const sa = seededRandInt(rand, 400, 9999);
  const sb = seededRandInt(rand, 100, sa - 50);
  questions.push({ prompt: `${sa} − ${sb}`, answer: sa - sb, mode: 'subtraction' });

  return questions;
}

function loadDailySave(): DailySave | null {
  try {
    const raw = localStorage.getItem(DAILY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DailySave;
    if (parsed.dateKey !== getTodayKey()) return null; // expired
    return parsed;
  } catch { return null; }
}

function saveDailyRecord(results: DailyResult[]) {
  try {
    const record: DailySave = { dateKey: getTodayKey(), results };
    localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(record));
  } catch { /* ignore */ }
}

function buildShareText(results: DailyResult[]): string {
  const num = getChallengeNumber();
  const correct = results.filter((r) => r.correct).length;
  const emojis = results.map((r) => (r.correct ? '🟩' : '🟥')).join('');
  const avgSec = results.length
    ? (results.reduce((s, r) => s + r.timeMs, 0) / results.length / 1000).toFixed(1)
    : '—';
  return `Numeris Daily #${num}\n${emojis} ${correct}/${results.length}\nAvg ${avgSec}s\nnumerismentalmath.com`;
}

export default function MentalMathTrainerApp() {
  const [mode, setMode] = useState<Mode>('mixed');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [sessionLength, setSessionLength] = useState(10);
  const [started, setStarted] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [question, setQuestion] = useState<Question | null>(null);
  const [answerInput, setAnswerInput] = useState('');
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [questionStartedAt, setQuestionStartedAt] = useState<number>(Date.now());
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [dailyGoal, setDailyGoal] = useState(20);
  const [lifetime, setLifetime] = useState<LifetimeStats>(loadLifetime);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [dailyStreak, setDailyStreak] = useState<StreakData>(loadStreak);
  const [xp, setXp] = useState(loadXp);
  const [xpPop, setXpPop] = useState<number | null>(null);
  const [sprintActive, setSprintActive] = useState(false);
  const [sprintSecondsLeft, setSprintSecondsLeft] = useState(60);
  const [sprintCount, setSsprintCount] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Daily Challenge
  const dailyQuestions = useMemo(() => generateDailyQuestions(), []);
  const [dailyStatus, setDailyStatus] = useState<'idle' | 'active' | 'done'>(() =>
    loadDailySave() ? 'done' : 'idle'
  );
  const [dailySave, setDailySave] = useState<DailySave | null>(() => loadDailySave());
  const [dailyQIndex, setDailyQIndex] = useState(0);
  const [dailyResults, setDailyResults] = useState<DailyResult[]>([]);
  const [dailyInput, setDailyInput] = useState('');
  const [dailyFeedback, setDailyFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [dailyQStartedAt, setDailyQStartedAt] = useState(Date.now());
  const [copied, setCopied] = useState(false);
  const dailyInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsElapsed((s) => (started ? s + 1 : s));
      if (sprintActive) {
        setSprintSecondsLeft((s) => {
          if (s <= 1) {
            setSprintActive(false);
            setStarted(false);
            return 0;
          }
          return s - 1;
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [started, sprintActive]);

  useEffect(() => {
    if (started && question) {
      inputRef.current?.focus();
    }
  }, [started, question]);

  const totalAnswered = results.length;
  const accuracy = totalAnswered === 0 ? 0 : Math.round((score / totalAnswered) * 100);
  const avgTime = totalAnswered === 0 ? 0 : Math.round(results.reduce((sum, r) => sum + r.timeMs, 0) / totalAnswered / 1000);
  const progress = totalAnswered === 0 ? 0 : Math.min(100, Math.round((totalAnswered / dailyGoal) * 100));

  const isFinished = started && questionIndex >= sessionLength;

  const { statsByMode, weakestOp } = useMemo(() => {
    const grouped: Record<string, { total: number; correct: number }> = {};
    for (const r of results) {
      const matchedMode = (['+', '−', '×', '÷', '%'] as OperationSymbol[]).find((symbol) => r.question.includes(symbol));
      const key = matchedMode ?? 'other';
      grouped[key] = grouped[key] || { total: 0, correct: 0 };
      grouped[key].total += 1;
      grouped[key].correct += r.correct ? 1 : 0;
    }

    // Find the op with lowest accuracy (min 2 attempts)
    let weakest: OperationSymbol | null = null;
    let lowestAcc = Infinity;
    for (const [key, val] of Object.entries(grouped)) {
      if (key === 'other' || val.total < 2) continue;
      const acc = val.correct / val.total;
      if (acc < lowestAcc) {
        lowestAcc = acc;
        weakest = key as OperationSymbol;
      }
    }

    return { statsByMode: grouped, weakestOp: weakest };
  }, [results]);

  function startSession() {
    const q = generateQuestion(mode, difficulty);
    setStarted(true);
    setSprintActive(false);
    setQuestionIndex(0);
    setQuestion(q);
    setAnswerInput('');
    setScore(0);
    setStreak(0);
    setResults([]);
    setFeedback(null);
    setQuestionStartedAt(Date.now());
    setSecondsElapsed(0);
  }

  function startSprint() {
    const q = generateQuestion(mode, difficulty);
    setStarted(true);
    setSprintActive(true);
    setSprintSecondsLeft(60);
    setSsprintCount(0);
    setQuestionIndex(0);
    setQuestion(q);
    setAnswerInput('');
    setScore(0);
    setStreak(0);
    setResults([]);
    setFeedback(null);
    setQuestionStartedAt(Date.now());
    setSecondsElapsed(0);
  }

  function resetAll() {
    setStarted(false);
    setSprintActive(false);
    setSprintSecondsLeft(60);
    setSsprintCount(0);
    setQuestionIndex(0);
    setQuestion(null);
    setAnswerInput('');
    setScore(0);
    setStreak(0);
    setResults([]);
    setFeedback(null);
    setSecondsElapsed(0);
  }

  function awardXp(earned: number) {
    setXp((prev) => {
      const next = prev + earned;
      saveXp(next);
      return next;
    });
    setXpPop(earned);
    setTimeout(() => setXpPop(null), 1200);
    // update daily streak on first answer of the day
    setDailyStreak((prev) => {
      const next = computeStreak(prev);
      saveStreak(next);
      return next;
    });
  }

  function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!question || (isFinished && !sprintActive)) return;

    const parsed = Number(answerInput.trim());
    const isCorrect = !Number.isNaN(parsed) && Math.abs(parsed - question.answer) < 0.001;
    const timeMs = Date.now() - questionStartedAt;

    setResults((prev) => [
      ...prev,
      {
        correct: isCorrect,
        timeMs,
        question: question.prompt,
        userAnswer: answerInput,
        correctAnswer: question.answer,
      },
    ]);

    if (isCorrect) {
      setScore((s) => s + 1);
      if (sprintActive) setSsprintCount((c) => c + 1);
      setStreak((s) => {
        const next = s + 1;
        setBestStreak((b) => Math.max(b, next));
        const next_lt: LifetimeStats = {
          totalAnswered: lifetime.totalAnswered + 1,
          totalCorrect: lifetime.totalCorrect + 1,
          bestStreak: Math.max(lifetime.bestStreak, next),
        };
        setLifetime(next_lt);
        saveLifetime(next_lt);
        const xpEarned = next >= 5 ? 20 : 10; // streak bonus
        awardXp(xpEarned);
        return next;
      });
      setFeedback('correct');
    } else {
      setStreak(0);
      const next_lt: LifetimeStats = {
        totalAnswered: lifetime.totalAnswered + 1,
        totalCorrect: lifetime.totalCorrect,
        bestStreak: lifetime.bestStreak,
      };
      setLifetime(next_lt);
      saveLifetime(next_lt);
      setFeedback('wrong');
    }

    const nextIndex = questionIndex + 1;
    setQuestionIndex(nextIndex);
    setAnswerInput('');

    if (sprintActive || nextIndex < sessionLength) {
      setTimeout(() => {
        setQuestion(generateQuestion(mode, difficulty));
        setQuestionStartedAt(Date.now());
        setFeedback(null);
      }, 350);
    }
  }

  function startDailyChallenge() {
    setDailyStatus('active');
    setDailyQIndex(0);
    setDailyResults([]);
    setDailyInput('');
    setDailyFeedback(null);
    setDailyQStartedAt(Date.now());
    setTimeout(() => dailyInputRef.current?.focus(), 50);
  }

  function handleDailySubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const q = dailyQuestions[dailyQIndex];
    if (!q) return;
    const parsed = Number(dailyInput.trim());
    const isCorrect = !Number.isNaN(parsed) && Math.abs(parsed - q.answer) < 0.001;
    const timeMs = Date.now() - dailyQStartedAt;
    const result: DailyResult = {
      correct: isCorrect,
      timeMs,
      question: q.prompt,
      correctAnswer: q.answer,
      userAnswer: dailyInput,
    };
    const nextResults = [...dailyResults, result];
    setDailyResults(nextResults);
    setDailyFeedback(isCorrect ? 'correct' : 'wrong');
    setDailyInput('');

    const nextIndex = dailyQIndex + 1;
    if (nextIndex >= CHALLENGE_SIZE) {
      setTimeout(() => {
        saveDailyRecord(nextResults);
        setDailySave({ dateKey: getTodayKey(), results: nextResults });
        setDailyStatus('done');
        setDailyFeedback(null);
      }, 500);
    } else {
      setTimeout(() => {
        setDailyQIndex(nextIndex);
        setDailyFeedback(null);
        setDailyQStartedAt(Date.now());
        dailyInputRef.current?.focus();
      }, 350);
    }
  }

  async function handleShare(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  }

  function buildSessionShareText(): string {
    const emojis = results.map((r) => (r.correct ? '🟩' : '🟥')).join('');
    const avgSec = results.length
      ? (results.reduce((s, r) => s + r.timeMs, 0) / results.length / 1000).toFixed(1)
      : '—';
    return `Numeris Training\n${emojis}\n${score}/${sessionLength} · Avg ${avgSec}s\nnumerismentalmath.com`;
  }

  const motivationalLine = useMemo(() => {
    if (accuracy >= 90) return 'Elite accuracy. Now push speed.';
    if (accuracy >= 75) return 'Strong base. Keep sharpening.';
    if (totalAnswered === 0) return 'Train a little daily. Compounding works here too.';
    return 'Accuracy first, then speed. Consistency beats intensity.';
  }, [accuracy, totalAnswered]);

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      {/* Privacy Modal */}
      <AnimatePresence>
        {showPrivacy && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Privacy Policy"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative max-h-[80vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-8 shadow-xl"
            >
              <button
                onClick={() => setShowPrivacy(false)}
                className="absolute right-4 top-4 rounded-full p-2 hover:bg-slate-100"
                aria-label="Close privacy policy"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2 mb-4">
                <Shield className="h-5 w-5 text-slate-700" />
                <h2 className="text-xl font-bold text-slate-900">Privacy Policy</h2>
              </div>
              <div className="space-y-4 text-sm text-slate-600">
                <p><strong className="text-slate-800">No data leaves your device.</strong> All progress (answers, streaks, accuracy) is stored locally in your browser and never sent to any server.</p>
                <p><strong className="text-slate-800">No account required.</strong> You can use the full app without signing up or providing any personal information.</p>
                <p><strong className="text-slate-800">No ads.</strong> The app contains no advertising and does not share data with advertising networks.</p>
                <p><strong className="text-slate-800">No tracking.</strong> We do not use analytics, cookies, or any third-party tracking SDKs.</p>
                <p><strong className="text-slate-800">Clearing data.</strong> You can erase all locally stored data at any time by clearing your browser or app storage.</p>
                <p className="text-slate-400 text-xs pt-2">Questions? <a href="mailto:support@numerismentalmath.com" className="underline">support@numerismentalmath.com</a> · Last updated: March 2026</p>
              </div>
              <Button onClick={() => setShowPrivacy(false)} className="mt-6 w-full rounded-2xl">Got it</Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Numeris</h1>
            <p className="mt-1 text-slate-600">Mental math for trading, finance, and quant interviews.</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <Badge className="rounded-full px-3 py-1 text-sm">{motivationalLine}</Badge>
              <button
                onClick={() => setShowPrivacy(true)}
                aria-label="Privacy policy"
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <Shield className="h-4 w-4" />
              </button>
            </div>
            {/* XP + Level + Streak bar */}
            {(() => {
              const level = getLevel(xp);
              const next = getNextLevel(xp);
              const xpInLevel = xp - level.minXp;
              const xpNeeded = next ? next.minXp - level.minXp : 1;
              const pct = next ? Math.min(100, Math.round((xpInLevel / xpNeeded) * 100)) : 100;
              return (
                <div className="flex items-center gap-3 rounded-2xl border bg-white px-4 py-2.5 shadow-sm">
                  <div className="text-center">
                    <p className="text-xs text-slate-400">Streak</p>
                    <p className="text-sm font-bold text-orange-500">🔥 {dailyStreak.currentStreak}</p>
                  </div>
                  <div className="h-8 w-px bg-slate-100" />
                  <div className="min-w-[120px]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">Lv {level.level} · {level.label}</span>
                      <span className="text-slate-400">{xp} XP</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-slate-900 transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <AnimatePresence>
                    {xpPop !== null && (
                      <motion.span
                        initial={{ opacity: 1, y: 0 }}
                        animate={{ opacity: 0, y: -16 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 1 }}
                        className="absolute text-xs font-bold text-green-600 pointer-events-none"
                      >
                        +{xpPop} XP
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
              );
            })()}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="flex items-center gap-3 p-5">
              <Brain className="h-5 w-5" />
              <div>
                <p className="text-sm text-slate-500">Accuracy</p>
                <p className="text-2xl font-semibold">{accuracy}%</p>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="flex items-center gap-3 p-5">
              <Zap className="h-5 w-5" />
              <div>
                <p className="text-sm text-slate-500">Current Streak</p>
                <p className="text-2xl font-semibold">{streak}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="flex items-center gap-3 p-5">
              <Timer className="h-5 w-5" />
              <div>
                <p className="text-sm text-slate-500">Avg Time</p>
                <p className="text-2xl font-semibold">{avgTime}s</p>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="flex items-center gap-3 p-5">
              <Target className="h-5 w-5" />
              <div>
                <p className="text-sm text-slate-500">Daily Goal</p>
                <p className="text-2xl font-semibold">{totalAnswered}/{dailyGoal}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ── Daily Challenge ── */}
        <Card className="rounded-3xl shadow-sm border-2 border-slate-900/10 bg-white">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <CalendarDays className="h-5 w-5 text-slate-700" />
              Daily Challenge
              <span className="ml-auto text-xs font-normal text-slate-400">#{getChallengeNumber()}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {dailyStatus === 'idle' && (
              <div className="flex flex-col items-start gap-4 md:flex-row md:items-center md:justify-between">
                <div className="space-y-1">
                  <p className="text-sm text-slate-600">5 questions · Same for everyone today · Share your result.</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {dailyQuestions.map((q, i) => (
                      <span key={i} className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-sm font-medium text-slate-500 blur-[3px] select-none">
                        {q.prompt}
                      </span>
                    ))}
                  </div>
                </div>
                <Button onClick={startDailyChallenge} className="shrink-0 rounded-2xl px-6 py-5">
                  <Play className="mr-2 h-4 w-4" /> Start
                </Button>
              </div>
            )}

            {dailyStatus === 'active' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between text-sm text-slate-500">
                  <span>Question {dailyQIndex + 1} / {CHALLENGE_SIZE}</span>
                  <div className="flex gap-1">
                    {dailyQuestions.map((_, i) => (
                      <span key={i} className={`h-2 w-6 rounded-full ${i < dailyQIndex ? (dailyResults[i]?.correct ? 'bg-green-500' : 'bg-red-400') : i === dailyQIndex ? 'bg-slate-900' : 'bg-slate-200'}`} />
                    ))}
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={dailyQIndex}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="rounded-3xl border bg-slate-50 p-8 text-center"
                  >
                    <p className="mb-2 text-xs uppercase tracking-[0.2em] text-slate-400">Solve mentally</p>
                    <div className="text-4xl font-bold tracking-tight text-slate-900 md:text-5xl">
                      {dailyQuestions[dailyQIndex].prompt}
                    </div>
                  </motion.div>
                </AnimatePresence>

                <form onSubmit={handleDailySubmit} className="flex gap-3">
                  <Input
                    ref={dailyInputRef}
                    value={dailyInput}
                    onChange={(e) => setDailyInput(e.target.value)}
                    placeholder="Answer"
                    className="h-12 rounded-2xl text-center text-lg"
                    aria-label="Daily challenge answer"
                    inputMode="decimal"
                    autoComplete="off"
                  />
                  <Button type="submit" className="rounded-2xl px-6">Submit</Button>
                </form>

                {dailyFeedback && (
                  <div className={`rounded-2xl p-3 text-sm font-medium ${dailyFeedback === 'correct' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                    {dailyFeedback === 'correct' ? 'Correct.' : `Not quite — answer was ${dailyQuestions[dailyQIndex - 1]?.answer}.`}
                  </div>
                )}
              </div>
            )}

            {dailyStatus === 'done' && (() => {
              const res = dailySave?.results ?? dailyResults;
              const correct = res.filter((r) => r.correct).length;
              const avgSec = res.length ? (res.reduce((s, r) => s + r.timeMs, 0) / res.length / 1000).toFixed(1) : '—';
              return (
                <div className="space-y-4">
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-2xl font-bold text-slate-900">{correct}/{CHALLENGE_SIZE} correct</p>
                      <p className="text-sm text-slate-500">Avg time: {avgSec}s</p>
                      <div className="mt-2 flex gap-1.5">
                        {res.map((r, i) => (
                          <span key={i} className={`flex h-8 w-8 items-center justify-center rounded-full text-base ${r.correct ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                            {r.correct ? '✓' : '✗'}
                          </span>
                        ))}
                      </div>
                    </div>
                    <Button
                      onClick={() => handleShare(buildShareText(res))}
                      variant="outline"
                      className="shrink-0 rounded-2xl px-5 py-5 font-semibold"
                    >
                      {copied ? <><CheckCircle2 className="mr-2 h-4 w-4 text-green-600" /> Copied!</> : <><Share2 className="mr-2 h-4 w-4" /> Share result</>}
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {res.map((r, i) => (
                      <div key={i} className={`flex items-center justify-between rounded-2xl px-4 py-2.5 text-sm ${r.correct ? 'bg-green-50' : 'bg-red-50'}`}>
                        <span className="font-medium text-slate-800">{r.question}</span>
                        <span className="text-slate-500">{r.correct ? `✓ ${r.correctAnswer}` : `✗ ${r.correctAnswer} (you: ${r.userAnswer || '—'})`}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <Card className="rounded-3xl shadow-sm">
            <CardHeader>
              <CardTitle>Training Arena</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {!started && (
                <div className="space-y-6">
                  <div>
                    <p className="mb-3 text-sm font-medium text-slate-700">Mode</p>
                    <div className="flex flex-wrap gap-2">
                      {MODES.map((m) => (
                        <Button
                          key={m.key}
                          variant={mode === m.key ? 'default' : 'outline'}
                          onClick={() => setMode(m.key)}
                          className="rounded-full"
                        >
                          {m.label}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-3 text-sm font-medium text-slate-700">Difficulty</p>
                    <div className="flex gap-2">
                      {DIFFICULTIES.map((d) => (
                        <Button
                          key={d.key}
                          variant={difficulty === d.key ? 'default' : 'outline'}
                          onClick={() => setDifficulty(d.key)}
                          className="rounded-full"
                        >
                          {d.label}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">Questions per session</label>
                      <Input
                        type="number"
                        min={5}
                        max={50}
                        value={sessionLength}
                        onChange={(e) => setSessionLength(Math.max(5, Math.min(50, Number(e.target.value) || 10)))}
                        className="rounded-2xl"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">Daily goal</label>
                      <Input
                        type="number"
                        min={10}
                        max={200}
                        value={dailyGoal}
                        onChange={(e) => setDailyGoal(Math.max(10, Math.min(200, Number(e.target.value) || 20)))}
                        className="rounded-2xl"
                      />
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Button onClick={startSession} className="flex-1 rounded-2xl py-6 text-base">
                      <Play className="mr-2 h-4 w-4" /> Start Training
                    </Button>
                    <Button onClick={startSprint} variant="outline" className="rounded-2xl py-6 px-5 font-semibold text-orange-600 border-orange-200 hover:bg-orange-50" title="60-second sprint: answer as many as possible">
                      ⚡ 60s Sprint
                    </Button>
                  </div>
                </div>
              )}

              {started && question && (sprintActive || !isFinished) && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between text-sm text-slate-500">
                    {sprintActive
                      ? <span className="font-semibold text-orange-600">⚡ Sprint · {sprintCount} correct</span>
                      : <span>Question {questionIndex + 1} / {sessionLength}</span>
                    }
                    {sprintActive
                      ? <span className={`font-bold tabular-nums ${sprintSecondsLeft <= 10 ? 'text-red-500' : 'text-slate-700'}`}>{sprintSecondsLeft}s</span>
                      : <span>{secondsElapsed}s elapsed</span>
                    }
                  </div>
                  <Progress value={sprintActive ? ((60 - sprintSecondsLeft) / 60) * 100 : ((questionIndex + 1) / sessionLength) * 100} />

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={question.prompt + questionIndex}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.2 }}
                      className="rounded-3xl border bg-white p-8 text-center shadow-sm"
                    >
                      <p className="mb-3 text-sm uppercase tracking-[0.2em] text-slate-400">Solve mentally</p>
                      <div className="text-4xl font-bold tracking-tight text-slate-900 md:text-6xl">{question.prompt}</div>
                    </motion.div>
                  </AnimatePresence>

                  <form onSubmit={handleSubmit} className="space-y-3">
                    <Input
                      ref={inputRef}
                      value={answerInput}
                      onChange={(e) => setAnswerInput(e.target.value)}
                      placeholder="Type your answer"
                      className="h-14 rounded-2xl text-center text-xl"
                      aria-label="Your answer"
                      inputMode="decimal"
                      autoComplete="off"
                    />
                    <div className="flex gap-3">
                      <Button type="submit" className="flex-1 rounded-2xl py-6 text-base">Submit</Button>
                      <Button type="button" variant="outline" onClick={resetAll} className="rounded-2xl py-6">
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                    </div>
                  </form>

                  {feedback && (
                    <div className={`rounded-2xl p-4 text-sm font-medium ${feedback === 'correct' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                      {feedback === 'correct'
                        ? 'Correct. Keep the tempo.'
                        : <span>Not quite — answer: <strong>{question.answer}</strong>{question.hint ? <span className="ml-2 font-normal opacity-80">· {question.hint}</span> : null}</span>
                      }
                    </div>
                  )}
                </div>
              )}

              {isFinished && !sprintActive && (
                <div className="space-y-5">
                  <div className="rounded-3xl border bg-white p-8 text-center shadow-sm">
                    <Trophy className="mx-auto mb-3 h-8 w-8" />
                    <h2 className="text-2xl font-bold text-slate-900">Session Complete</h2>
                    <p className="mt-2 text-slate-600">You got {score} out of {sessionLength} correct.</p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-3">
                    <Card className="rounded-2xl"><CardContent className="p-5"><p className="text-sm text-slate-500">Accuracy</p><p className="text-2xl font-semibold">{accuracy}%</p></CardContent></Card>
                    <Card className="rounded-2xl"><CardContent className="p-5"><p className="text-sm text-slate-500">Best Streak</p><p className="text-2xl font-semibold">{bestStreak}</p></CardContent></Card>
                    <Card className="rounded-2xl"><CardContent className="p-5"><p className="text-sm text-slate-500">Average Time</p><p className="text-2xl font-semibold">{avgTime}s</p></CardContent></Card>
                  </div>

                  <div className="flex gap-3">
                    <Button onClick={startSession} className="flex-1 rounded-2xl py-6">Train Again</Button>
                    <Button variant="outline" onClick={resetAll} className="rounded-2xl py-6">Change Settings</Button>
                    <Button
                      variant="outline"
                      onClick={() => handleShare(buildSessionShareText())}
                      className="rounded-2xl py-6 px-4"
                      aria-label="Share result"
                    >
                      {copied ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <Share2 className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              )}

              {/* Sprint done */}
              {!sprintActive && sprintSecondsLeft === 0 && (
                <div className="space-y-5">
                  <div className="rounded-3xl border bg-white p-8 text-center shadow-sm">
                    <p className="text-4xl mb-2">⚡</p>
                    <h2 className="text-2xl font-bold text-slate-900">Sprint Done!</h2>
                    <p className="mt-2 text-slate-600">You answered <strong>{sprintCount}</strong> questions in 60 seconds.</p>
                    <p className="text-sm text-slate-400 mt-1">Avg: {sprintCount > 0 ? (60 / sprintCount).toFixed(1) : '—'}s per question</p>
                  </div>
                  <div className="flex gap-3">
                    <Button onClick={startSprint} className="flex-1 rounded-2xl py-6">Go Again</Button>
                    <Button variant="outline" onClick={resetAll} className="rounded-2xl py-6">Exit Sprint</Button>
                    <Button
                      variant="outline"
                      onClick={() => handleShare(`Numeris ⚡ Sprint\n${sprintCount} correct in 60s\nAvg ${sprintCount > 0 ? (60 / sprintCount).toFixed(1) : '—'}s per question\nnumerismentalmath.com`)}
                      className="rounded-2xl py-6 px-4"
                      aria-label="Share sprint result"
                    >
                      {copied ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <Share2 className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card className="rounded-3xl shadow-sm">
              <CardHeader>
                <CardTitle>All-Time Stats</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-slate-50 p-3 text-center">
                  <p className="text-xs text-slate-500">Answered</p>
                  <p className="text-xl font-bold text-slate-900">{lifetime.totalAnswered}</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-3 text-center">
                  <p className="text-xs text-slate-500">Accuracy</p>
                  <p className="text-xl font-bold text-slate-900">
                    {lifetime.totalAnswered === 0 ? '—' : `${Math.round((lifetime.totalCorrect / lifetime.totalAnswered) * 100)}%`}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-3 text-center">
                  <p className="text-xs text-slate-500">Best Streak</p>
                  <p className="text-xl font-bold text-slate-900">{lifetime.bestStreak}</p>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-3xl shadow-sm">
              <CardHeader>
                <CardTitle>Daily Progress</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-sm text-slate-500">
                  <span>Goal completion</span>
                  <span>{progress}%</span>
                </div>
                <Progress value={progress} />
                <p className="text-sm text-slate-600">Set a number of questions to solve each day and compound your speed.</p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl shadow-sm">
              <CardHeader>
                <CardTitle>Why this helps</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-600">
                <p>Trains fast arithmetic for trading, valuation, probability, and interviews.</p>
                <p>Builds automatic recall under mild time pressure.</p>
                <p>Improves accuracy before you move into harder quant work.</p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl shadow-sm">
              <CardHeader>
                <CardTitle>Recent Answers</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {results.length === 0 && <p className="text-sm text-slate-500">No answers yet. Start a session.</p>}
                  {results.slice(-6).reverse().map((r, idx) => (
                    <div key={`${r.question}-${idx}`} className="rounded-2xl border p-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-medium text-slate-800">{r.question}</p>
                        <Badge variant={r.correct ? 'default' : 'outline'}>{r.correct ? 'Correct' : 'Wrong'}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-slate-500">You: {r.userAnswer || '—'} · Answer: {r.correctAnswer} · {Math.round(r.timeMs / 100) / 10}s</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-3xl shadow-sm">
              <CardHeader>
                <CardTitle>Focus Guide</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-slate-600">
                <p>Start with addition and percentages.</p>
                <p>Then move to mixed mode on hard.</p>
                <p>Target under 4 seconds average for interview-style drills.</p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-amber-500" />
                  Quick Methods
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {!weakestOp && (
                  <p className="text-sm text-slate-500">Complete at least 2 questions per type to see your weak spot and targeted tips.</p>
                )}
                {weakestOp && (() => {
                  const opStats = statsByMode[weakestOp];
                  const acc = opStats ? Math.round((opStats.correct / opStats.total) * 100) : 0;
                  const tips = TIPS[weakestOp];
                  return (
                    <div className="space-y-4">
                      <div className="rounded-2xl bg-amber-50 px-4 py-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">Weak spot</p>
                        <p className="mt-0.5 text-lg font-bold text-amber-900">{OPERATION_LABELS[weakestOp]}</p>
                        <p className="text-sm text-amber-700">{acc}% accuracy · {opStats?.total ?? 0} attempts</p>
                      </div>
                      {tips.map((tip) => (
                        <div key={tip.title} className="space-y-1.5">
                          <p className="text-sm font-semibold text-slate-800">{tip.title}</p>
                          <ul className="space-y-1">
                            {tip.steps.map((step, i) => (
                              <li key={i} className="text-sm text-slate-600 leading-snug">
                                {step}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-center gap-4 border-t border-slate-200 pt-6 text-xs text-slate-400">
          <span>© 2026 Numeris</span>
          <span>·</span>
          <a href="https://numerismentalmath.com" className="hover:text-slate-600">numerismentalmath.com</a>
          <span>·</span>
          <span>All data stored on-device only</span>
          <span>·</span>
          <button
            onClick={() => setShowPrivacy(true)}
            className="underline hover:text-slate-600"
            aria-label="View privacy policy"
          >
            Privacy Policy
          </button>
        </footer>
      </div>
    </div>
  );
}
