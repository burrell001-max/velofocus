/* VeloFocus — High-Momentum Focus Timer & Flow Workspace
   Vanilla JavaScript. No dependencies, no network calls, no tracking. */
(function () {
  'use strict';

  const I18N = window.VELOFOCUS_I18N || {};
  const DEFAULT_STRINGS = I18N.en || {};
  const PAGE_LANG = (function () {
    const raw = String(document.documentElement.lang || 'en').toLowerCase().split('-')[0];
    return Object.prototype.hasOwnProperty.call(I18N, raw) ? raw : 'en';
  })();
  const STRINGS = I18N[PAGE_LANG] || DEFAULT_STRINGS;
  const LOCALES = { en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR', it: 'it-IT', ja: 'ja-JP', ko: 'ko-KR', zh: 'zh-CN', hi: 'hi-IN' };
  const LOCALE = LOCALES[PAGE_LANG] || 'en-US';

  function tr(key, vars) {
    let str = Object.prototype.hasOwnProperty.call(STRINGS, key) ? STRINGS[key] : DEFAULT_STRINGS[key];
    if (typeof str !== 'string') str = key;
    if (vars) {
      str = str.replace(/\{(\w+)\}/g, function (match, name) {
        return vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : match;
      });
    }
    return str;
  }
  function word(key, count) {
    return tr(key + '.' + (count === 1 ? 'one' : 'other'));
  }

  const STORAGE_KEY = 'velofocus.state.v1';
  const TITLE_DEFAULT = document.title || tr('meta.title');
  const RING_CIRC = 2 * Math.PI * 140;
  const GOAL_CIRC = 2 * Math.PI * 40;
  const CYCLE_LENGTH = 4;
  const TOAST_MS = 2800;
  const STORAGE_VERSION = 3;
  const UNCATEGORIZED = 'Uncategorized';
  const CATEGORY_PRESETS = ['Deep Work', 'Study', 'Admin', 'Creative'];
  const CATEGORY_KEYS = { 'Deep Work': 'cat.deepWork', 'Study': 'cat.study', 'Admin': 'cat.admin', 'Creative': 'cat.creative' };
  const CATEGORY_PRESET_COLORS = {
    'deep work': '#8B5CF6',
    'study': '#3B82F6',
    'admin': '#F59E0B',
    'creative': '#EC4899'
  };
  const CATEGORY_PALETTE = ['#10B981', '#06B6D4', '#EF4444', '#84CC16', '#F97316', '#14B8A6', '#A855F7', '#0EA5E9'];
  const UNCATEGORIZED_COLOR = '#7C8BA1';

  const PRESETS = {
    sprint: { label: 'Velocity Sprint', focusMin: 25, shortBreakMin: 5, longBreakMin: 20 },
    deep: { label: 'Deep Work', focusMin: 50, shortBreakMin: 10, longBreakMin: 25 },
    quick: { label: 'Quick Reset', focusMin: 15, shortBreakMin: 5, longBreakMin: 15 }
  };

  const ICON_PLAY = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7.5 5.6v12.8a.8.8 0 0 0 1.2.7l10.6-6.4a.8.8 0 0 0 0-1.4L8.7 4.9a.8.8 0 0 0-1.2.7Z"/></svg>';
  const ICON_PAUSE = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>';
  const ICON_VOLUME = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M4 9.5v5h3.5l4.5 4V5.5l-4.5 4H4Z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/><path d="M18 6.5a7.6 7.6 0 0 1 0 11"/></svg>';
  const ICON_MUTE = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M4 9.5v5h3.5l4.5 4V5.5l-4.5 4H4Z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/></svg>';
  const ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  const ICON_X = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  const SHORTCUT_FOCUS = tr('shortcut.focus');
  const SHORTCUT_BREAK = tr('shortcut.break');
  const SHORTCUT_FLOW = tr('shortcut.flow');
  const SHORTCUT_OVERTIME = tr('shortcut.overtime');

  /* ── Small helpers ─────────────────────────────────────── */

  function $(id) { return document.getElementById(id); }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function toNum(value) {
    if (typeof value === 'number' && isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() !== '' && isFinite(Number(value))) return Number(value);
    return null;
  }
  function pickNum() {
    for (let i = 0; i < arguments.length; i += 1) {
      const n = toNum(arguments[i]);
      if (n !== null) return n;
    }
    return null;
  }
  function clampInt(value, min, max, fallback) {
    const n = toNum(value);
    if (n === null) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }
  function uid(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function formatTime(totalSeconds) {
    const sec = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return pad2(h) + ':' + pad2(m) + ':' + pad2(s);
    return pad2(m) + ':' + pad2(s);
  }
  function dateKey(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }
  function todayKey() { return dateKey(new Date()); }
  function dayDate(daysAgo) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 12, 0, 0, 0);
  }

  /* ── State, defaults & migration ───────────────────────── */

  function defaultState() {
    return {
      version: STORAGE_VERSION,
      mode: 'sprint',
      custom: { focusMin: 30, shortBreakMin: 8, longBreakMin: 20 },
      autoStartBreaks: true,
      goalMin: 90,
      sound: { brown: 35, rain: 0, chime: 70, muted: false },
      sprintCycle: 0,
      tasks: [],
      activeTaskId: null,
      notes: [],
      templates: [],
      stats: {},
      timer: null
    };
  }

  function normalizeCategoryLabel(value) {
    const raw = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 24) : '';
    if (!raw) return '';
    const lower = raw.toLowerCase();
    for (let i = 0; i < CATEGORY_PRESETS.length; i += 1) {
      const preset = CATEGORY_PRESETS[i];
      if (preset.toLowerCase() === lower || tr(CATEGORY_KEYS[preset]).toLowerCase() === lower) return preset;
    }
    if (lower === UNCATEGORIZED.toLowerCase() || lower === tr('cat.uncategorized').toLowerCase()) return UNCATEGORIZED;
    return raw;
  }

  function categoryDisplayName(name) {
    const canonical = normalizeCategoryLabel(name) || UNCATEGORIZED;
    if (canonical === UNCATEGORIZED) return tr('cat.uncategorized');
    return CATEGORY_KEYS[canonical] ? tr(CATEGORY_KEYS[canonical]) : canonical;
  }

  function categoryColor(name) {
    const label = normalizeCategoryLabel(name) || UNCATEGORIZED;
    if (label === UNCATEGORIZED) return UNCATEGORIZED_COLOR;
    const preset = CATEGORY_PRESET_COLORS[label.toLowerCase()];
    if (preset) return preset;
    let hash = 0;
    for (let i = 0; i < label.length; i += 1) {
      hash = ((hash << 5) - hash) + label.charCodeAt(i);
      hash |= 0;
    }
    return CATEGORY_PALETTE[Math.abs(hash) % CATEGORY_PALETTE.length];
  }

  function normalizeMode(mode) {
    if (mode === 'micro') return 'quick';
    if (mode === 'flow' || mode === 'custom' || PRESETS[mode]) return mode;
    return 'sprint';
  }

  function modeConfig(st) {
    if (st.mode === 'flow') return null;
    if (st.mode === 'custom') return st.custom;
    return PRESETS[st.mode] || PRESETS.sprint;
  }

  function phaseDurationFor(st, phase) {
    if (st.mode === 'flow') return 0;
    const cfg = modeConfig(st);
    if (phase === 'shortBreak') return cfg.shortBreakMin * 60;
    if (phase === 'longBreak') return cfg.longBreakMin * 60;
    return cfg.focusMin * 60;
  }

  function makeIdleTimer(st) {
    if (st.mode === 'flow') {
      return { phase: 'focus', status: 'idle', durationSec: 0, remainingSec: 0, endsAt: null, elapsedSec: 0, flowStartedAt: null };
    }
    const dur = phaseDurationFor(st, 'focus');
    return { phase: 'focus', status: 'idle', durationSec: dur, remainingSec: dur, endsAt: null, elapsedSec: 0, flowStartedAt: null };
  }

  function ensureActive(st) {
    const found = st.tasks.find(function (t) { return t.id === st.activeTaskId && !t.done; });
    if (found) return;
    const first = st.tasks.find(function (t) { return !t.done; });
    st.activeTaskId = first ? first.id : null;
  }

  function restoreTimer(rt, st) {
    const now = Date.now();
    const status = rt.status === 'running' || rt.status === 'paused' ? rt.status : 'idle';
    const hasStart = toNum(rt.flowStartedAt) !== null && isFinite(rt.flowStartedAt);

    if (st.mode === 'flow') {
      const elapsedBase = Math.max(0, toNum(rt.elapsedSec) || 0);
      if (status === 'running' && hasStart) {
        return { phase: 'focus', status: 'running', durationSec: 0, remainingSec: 0, endsAt: null, elapsedSec: elapsedBase, flowStartedAt: rt.flowStartedAt };
      }
      return { phase: 'focus', status: elapsedBase > 0 ? 'paused' : 'idle', durationSec: 0, remainingSec: 0, endsAt: null, elapsedSec: elapsedBase, flowStartedAt: null };
    }

    if (rt.phase === 'overtime') {
      const elapsedBase = Math.max(0, toNum(rt.elapsedSec) || 0);
      if (status === 'running' && hasStart) {
        return { phase: 'overtime', status: 'running', durationSec: 0, remainingSec: 0, endsAt: null, elapsedSec: elapsedBase, flowStartedAt: rt.flowStartedAt };
      }
      if (elapsedBase > 0 || status === 'paused') {
        return { phase: 'overtime', status: 'paused', durationSec: 0, remainingSec: 0, endsAt: null, elapsedSec: elapsedBase, flowStartedAt: null };
      }
      return { phase: 'overtime', status: 'idle', durationSec: 0, remainingSec: 0, endsAt: null, elapsedSec: 0, flowStartedAt: null };
    }

    const phase = rt.phase === 'shortBreak' || rt.phase === 'longBreak' ? rt.phase : 'focus';
    const def = phaseDurationFor(st, phase);
    const duration = toNum(rt.durationSec) > 0 ? Math.round(rt.durationSec) : def;

    if (status === 'running' && toNum(rt.endsAt) !== null) {
      return {
        phase: phase,
        status: 'running',
        durationSec: duration,
        remainingSec: Math.max(0, Math.ceil((rt.endsAt - now) / 1000)),
        endsAt: rt.endsAt,
        elapsedSec: 0,
        flowStartedAt: null
      };
    }

    let rem = clampInt(rt.remainingSec, 0, duration, duration);
    if (rem <= 0) rem = duration;
    return {
      phase: phase,
      status: rem < duration ? 'paused' : 'idle',
      durationSec: duration,
      remainingSec: rem,
      endsAt: null,
      elapsedSec: 0,
      flowStartedAt: null
    };
  }

  function normalizeState(raw) {
    const st = defaultState();
    st.mode = normalizeMode(raw.mode);

    const c = raw.custom && typeof raw.custom === 'object' ? raw.custom : {};
    st.custom = {
      focusMin: clampInt(c.focusMin, 1, 180, 30),
      shortBreakMin: clampInt(c.shortBreakMin !== undefined ? c.shortBreakMin : c.breakMin, 1, 60, 8),
      longBreakMin: clampInt(c.longBreakMin, 1, 90, 20)
    };

    st.autoStartBreaks = typeof raw.autoStartBreaks === 'boolean'
      ? raw.autoStartBreaks
      : (typeof raw.autoStart === 'boolean' ? raw.autoStart : true);

    st.goalMin = clampInt(pickNum(raw.goalMin, raw.goal, raw.dailyGoal, raw.goalMinutes), 5, 720, 90);

    const snd = raw.sound && typeof raw.sound === 'object' ? raw.sound : {};
    st.sound = {
      brown: clampInt(snd.brown, 0, 100, 35),
      rain: clampInt(snd.rain, 0, 100, 0),
      chime: clampInt(snd.chime, 0, 100, 70),
      muted: snd.muted === true
    };

    st.sprintCycle = clampInt(raw.sprintCycle, 0, CYCLE_LENGTH, 0);

    const tasks = [];
    if (Array.isArray(raw.tasks)) {
      raw.tasks.forEach(function (item) {
        if (!item || typeof item !== 'object') return;
        const title = typeof item.title === 'string' ? item.title.trim() : '';
        if (!title) return;
        const estimate = clampInt(pickNum(item.estimate, item.estimateSprints, item.sprintsEstimate), 1, 20, 3);
        let sprints = 0;
        let done = false;
        if (typeof item.completed === 'number' && isFinite(item.completed)) sprints = clampInt(item.completed, 0, 9999, 0);
        if (typeof item.completed === 'boolean' && item.completed) done = true;
        if (toNum(item.sprints) !== null) sprints = clampInt(item.sprints, 0, 9999, sprints);
        if (typeof item.done === 'boolean') done = item.done;
        tasks.push({
          id: item.id !== undefined && item.id !== null ? String(item.id) : uid('t'),
          title: title.slice(0, 100),
          estimate: estimate,
          category: normalizeCategoryLabel(item.category || item.tag || item.categoryName),
          done: done,
          sprints: sprints,
          overtimeMin: clampInt(item.overtimeMin, 0, 99999, 0),
          createdAt: clampInt(item.createdAt, 0, 9000000000000, Date.now())
        });
      });
    }
    const seenTaskIds = {};
    tasks.forEach(function (t) {
      if (seenTaskIds[t.id]) t.id = uid('t');
      seenTaskIds[t.id] = true;
    });
    st.tasks = tasks;
    const rawActive = raw.activeTaskId !== undefined && raw.activeTaskId !== null
      ? String(raw.activeTaskId)
      : (raw.activeTask !== undefined && raw.activeTask !== null ? String(raw.activeTask) : null);
    st.activeTaskId = tasks.some(function (t) { return t.id === rawActive; }) ? rawActive : null;
    ensureActive(st);

    const notes = [];
    if (Array.isArray(raw.notes)) {
      raw.notes.forEach(function (item) {
        let text = '';
        let id = null;
        let createdAt = Date.now();
        if (typeof item === 'string') {
          text = item.trim();
        } else if (item && typeof item === 'object') {
          const rawText = item.text !== undefined ? item.text : (item.note !== undefined ? item.note : item.content);
          text = typeof rawText === 'string' ? rawText.trim() : '';
          if (item.id !== undefined && item.id !== null) id = String(item.id);
          createdAt = clampInt(item.createdAt, 0, 9000000000000, Date.now());
        }
        if (!text) return;
        notes.push({ id: id || uid('n'), text: text.slice(0, 240), createdAt: createdAt });
      });
    }
    const seenNoteIds = {};
    notes.forEach(function (n) {
      if (seenNoteIds[n.id]) n.id = uid('n');
      seenNoteIds[n.id] = true;
    });
    st.notes = notes;

    const stats = {};
    if (raw.stats && typeof raw.stats === 'object' && !Array.isArray(raw.stats)) {
      Object.keys(raw.stats).forEach(function (key) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
        const entry = raw.stats[key];
        if (!entry || typeof entry !== 'object') return;
        const minutes = clampInt(pickNum(entry.minutes, entry.focusMinutes, entry.mins), 0, 1000000, 0);
        const sessions = clampInt(pickNum(entry.sessions, entry.sprints, entry.sprintsCompleted), 0, 1000000, 0);
        const categories = {};
        if (entry.categories && typeof entry.categories === 'object' && !Array.isArray(entry.categories)) {
          Object.keys(entry.categories).forEach(function (rawName) {
            const label = normalizeCategoryLabel(rawName) || UNCATEGORIZED;
            const mins = clampInt(entry.categories[rawName], 0, 1000000, 0);
            if (mins > 0) categories[label] = (categories[label] || 0) + mins;
          });
        }
        if (minutes > 0 || sessions > 0) stats[key] = { minutes: minutes, sessions: sessions, categories: categories };
      });
    }
    st.stats = stats;

    const templates = [];
    if (Array.isArray(raw.templates)) {
      raw.templates.forEach(function (item) {
        if (!item || typeof item !== 'object') return;
        const name = typeof item.name === 'string' ? item.name.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
        if (!name) return;
        const tplTasks = [];
        if (Array.isArray(item.tasks)) {
          item.tasks.forEach(function (task) {
            if (!task || typeof task !== 'object') return;
            const title = typeof task.title === 'string' ? task.title.trim() : '';
            if (!title) return;
            tplTasks.push({
              title: title.slice(0, 100),
              estimate: clampInt(pickNum(task.estimate, task.estimateSprints), 1, 20, 3),
              category: normalizeCategoryLabel(task.category || task.tag || task.categoryName)
            });
          });
        }
        if (!tplTasks.length) return;
        templates.push({
          id: item.id !== undefined && item.id !== null ? String(item.id) : uid('r'),
          name: name,
          tasks: tplTasks,
          createdAt: clampInt(item.createdAt, 0, 9000000000000, Date.now())
        });
      });
    }
    const seenTemplateIds = {};
    templates.forEach(function (tpl) {
      if (seenTemplateIds[tpl.id]) tpl.id = uid('r');
      seenTemplateIds[tpl.id] = true;
    });
    st.templates = templates;

    st.timer = null;
    if ((raw.version === 2 || raw.version === STORAGE_VERSION) && raw.timer && typeof raw.timer === 'object') {
      st.timer = restoreTimer(raw.timer, st);
    }
    if (!st.timer) st.timer = makeIdleTimer(st);
    return st;
  }

  function loadState() {
    let raw = null;
    try {
      raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
    } catch (error) {
      raw = null;
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      const fresh = defaultState();
      fresh.timer = makeIdleTimer(fresh);
      return fresh;
    }
    try {
      return normalizeState(raw);
    } catch (error) {
      const fallback = defaultState();
      fallback.timer = makeIdleTimer(fallback);
      return fallback;
    }
  }

  function save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) { /* storage full or unavailable — the app still works for this visit */ }
  }

  /* ── Synthesized soundscape (Web Audio API, no files) ──── */

  const SoundEngine = (function () {
    const MASTER_LEVEL = 0.9;
    let ctx = null;
    let master = null;
    let layers = {};
    let buffers = {};
    let chimeBuffer = null;
    let impulseBuffer = null;
    let current = { brown: 35, rain: 0, chime: 70 };
    let muted = false;

    function ensureCtx() {
      if (ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : MASTER_LEVEL;
        master.connect(ctx.destination);
      } catch (error) {
        ctx = null;
        master = null;
      }
      return ctx;
    }

    function tryResume() {
      if (!ctx || ctx.state !== 'suspended') return;
      try {
        const result = ctx.resume();
        if (result && typeof result.catch === 'function') result.catch(function () {});
      } catch (error) { /* ignore */ }
    }

    function ramp(param, value, time) {
      if (!ctx) return;
      const now = ctx.currentTime;
      try {
        param.cancelScheduledValues(now);
        param.setTargetAtTime(value, now, time || 0.08);
      } catch (error) {
        param.value = value;
      }
    }

    function noiseGain(volume, max) {
      const x = Math.min(100, Math.max(0, volume)) / 100;
      return Math.pow(x, 1.55) * max;
    }

    function createBrownBuffer() {
      const sr = ctx.sampleRate;
      const len = Math.floor(sr * 6);
      const fade = Math.floor(sr * 0.6);
      const buffer = ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch += 1) {
        const raw = new Float32Array(len + fade);
        let last = 0;
        for (let i = 0; i < raw.length; i += 1) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.02 * white) / 1.02;
          raw[i] = last * 4.0;
        }
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < len; i += 1) {
          let value = raw[i];
          if (i < fade) {
            const t = i / fade;
            value = raw[i] * t + raw[len + i] * (1 - t);
          }
          data[i] = value;
        }
      }
      return buffer;
    }

    function createRainBuffer() {
      const sr = ctx.sampleRate;
      const len = Math.floor(sr * 5);
      const fade = Math.floor(sr * 0.5);
      const buffer = ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch += 1) {
        const raw = new Float32Array(len + fade);
        let low = 0;
        for (let i = 0; i < raw.length; i += 1) {
          const white = Math.random() * 2 - 1;
          low += 0.18 * (white - low);
          raw[i] = low * 0.34;
        }
        const dropCount = Math.floor(130);
        for (let d = 0; d < dropCount; d += 1) {
          const pos = Math.floor(Math.random() * (len - Math.floor(sr * 0.12)));
          const freq = 900 + Math.random() * 2400;
          const amp = 0.05 + Math.random() * 0.13;
          const decay = 0.012 + Math.random() * 0.035;
          const dlen = Math.min(Math.floor(sr * decay * 5), len - pos);
          const phase = Math.random() * Math.PI * 2;
          for (let j = 0; j < dlen; j += 1) {
            const t = j / sr;
            raw[pos + j] += Math.sin(2 * Math.PI * freq * t + phase) * amp * Math.exp(-t / decay);
          }
        }
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < len; i += 1) {
          let value = raw[i];
          if (i < fade) {
            const t = i / fade;
            value = raw[i] * t + raw[len + i] * (1 - t);
          }
          data[i] = Math.max(-1, Math.min(1, value));
        }
      }
      return buffer;
    }

    function createChimeBuffer() {
      const sr = ctx.sampleRate;
      const dur = 6.2;
      const len = Math.floor(sr * dur);
      const buffer = ctx.createBuffer(1, len, sr);
      const data = buffer.getChannelData(0);
      const partials = [
        { f: 392.0, amp: 0.50, decay: 2.3 },
        { f: 392.0 * 2.005, amp: 0.20, decay: 1.55 },
        { f: 392.0 * 2.99, amp: 0.11, decay: 1.05 },
        { f: 392.0 * 4.06, amp: 0.06, decay: 0.68 },
        { f: 392.0 * 5.42, amp: 0.035, decay: 0.44 }
      ];
      for (let i = 0; i < len; i += 1) {
        const t = i / sr;
        const attack = Math.min(1, t / 0.012);
        const tail = Math.min(1, (dur - t) / 0.4);
        let sample = 0;
        for (let p = 0; p < partials.length; p += 1) {
          const part = partials[p];
          sample += part.amp * Math.sin(2 * Math.PI * part.f * t) * Math.exp(-t / part.decay);
        }
        sample += 0.07 * Math.sin(2 * Math.PI * 392.6 * t + 0.3) * Math.exp(-t / 2.0);
        if (t < 0.028) sample += (Math.random() * 2 - 1) * 0.11 * (1 - t / 0.028);
        data[i] = sample * attack * tail * 0.82;
      }
      return buffer;
    }

    function createImpulseBuffer() {
      const sr = ctx.sampleRate;
      const len = Math.floor(sr * 2.4);
      const buffer = ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch += 1) {
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < len; i += 1) {
          const t = i / len;
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * 0.55;
        }
      }
      return buffer;
    }

    function ensureBrown() {
      if (layers.brown || !ctx) return;
      try {
        if (!buffers.brown) buffers.brown = createBrownBuffer();
        const src = ctx.createBufferSource();
        src.buffer = buffers.brown;
        src.loop = true;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 760;
        lp.Q.value = 0.35;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(lp);
        lp.connect(gain);
        gain.connect(master);
        src.start(0);
        layers.brown = gain;
      } catch (error) { /* layer unavailable */ }
    }

    function ensureRain() {
      if (layers.rain || !ctx) return;
      try {
        if (!buffers.rain) buffers.rain = createRainBuffer();
        const src = ctx.createBufferSource();
        src.buffer = buffers.rain;
        src.loop = true;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 420;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 6200;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(hp);
        hp.connect(lp);
        lp.connect(gain);
        gain.connect(master);
        src.start(0);
        layers.rain = gain;
      } catch (error) { /* layer unavailable */ }
    }

    function applyLayers() {
      if (!ctx) return;
      if (current.brown > 0) ensureBrown();
      if (current.rain > 0) ensureRain();
      if (layers.brown) ramp(layers.brown.gain, noiseGain(current.brown, 0.5));
      if (layers.rain) ramp(layers.rain.gain, noiseGain(current.rain, 0.55));
    }

    function unlock() {
      if (!ensureCtx()) return;
      tryResume();
      if (!muted) ramp(master.gain, MASTER_LEVEL, 0.05);
    }

    function activate() {
      if (!ensureCtx()) return;
      tryResume();
      ramp(master.gain, muted ? 0 : MASTER_LEVEL, 0.04);
      applyLayers();
    }

    function setVolume(name, value) {
      current[name] = clampInt(value, 0, 100, current[name] || 0);
      if (ctx) applyLayers();
    }

    function setMuted(value) {
      muted = !!value;
      if (ctx) ramp(master.gain, muted ? 0 : MASTER_LEVEL, 0.05);
      if (ctx && !muted) applyLayers();
    }

    function initMix(mix, isMuted) {
      current = {
        brown: clampInt(mix && mix.brown, 0, 100, 35),
        rain: clampInt(mix && mix.rain, 0, 100, 0),
        chime: clampInt(mix && mix.chime, 0, 100, 70)
      };
      muted = !!isMuted;
    }

    function playChime() {
      if (muted || current.chime <= 0) return;
      unlock();
      if (!ctx) return;
      try {
        if (!chimeBuffer) chimeBuffer = createChimeBuffer();
        if (!impulseBuffer) impulseBuffer = createImpulseBuffer();
        const src = ctx.createBufferSource();
        src.buffer = chimeBuffer;
        const out = ctx.createGain();
        const x = current.chime / 100;
        out.gain.value = Math.pow(x, 1.4) * 0.95;
        const dry = ctx.createGain();
        dry.gain.value = 0.55;
        const wet = ctx.createGain();
        wet.gain.value = 0.5;
        const conv = ctx.createConvolver();
        conv.buffer = impulseBuffer;
        src.connect(dry);
        dry.connect(out);
        src.connect(conv);
        conv.connect(wet);
        wet.connect(out);
        out.connect(master);
        src.start(0);
      } catch (error) { /* audio unavailable */ }
    }

    function shutdown() {
      try {
        if (ctx && typeof ctx.close === 'function') {
          const result = ctx.close();
          if (result && typeof result.catch === 'function') result.catch(function () {});
        }
      } catch (error) { /* ignore */ }
      ctx = null;
      master = null;
      layers = {};
      buffers = {};
      chimeBuffer = null;
      impulseBuffer = null;
    }

    return {
      unlock: unlock,
      activate: activate,
      setVolume: setVolume,
      setMuted: setMuted,
      initMix: initMix,
      playChime: playChime,
      shutdown: shutdown
    };
  })();

  /* ── DOM cache & rendering ─────────────────────────────── */

  let state = null;
  let els = {};
  let tickerId = null;
  let endTimeout = null;
  let toastTimer = null;
  let lastClockSeconds = null;
  let lastTitle = '';
  let lastIcon = '';
  let lastShortcut = '';
  let lastResetKey = '';
  let lastFinishText = '';
  let zenOpen = false;
  let zenReturnFocus = null;
  let wakeLock = null;
  let wakeLockPending = false;

  function cacheEls() {
    els = {
      timerCard: document.querySelector('.timer-card'),
      phaseLabel: $('phaseLabel'),
      cycleMeter: document.querySelector('.cycle-meter'),
      cycleText: $('cycleText'),
      cycleDots: $('cycleDots'),
      modeReadout: $('modeReadout'),
      ringProgress: $('ringProgress'),
      timeDisplay: $('timeDisplay'),
      timeSub: $('timeSub'),
      timerLive: $('timerLive'),
      startPauseBtn: $('startPauseBtn'),
      startPauseIcon: $('startPauseIcon'),
      startPauseLabel: $('startPauseLabel'),
      resetBtn: $('resetBtn'),
      muteBtn: $('muteBtn'),
      muteIcon: $('muteIcon'),
      shortcutLine: $('shortcutLine'),
      nowTask: $('nowTask'),
      taskForm: $('taskForm'),
      taskInput: $('taskInput'),
      taskEstimate: $('taskEstimate'),
      taskCategory: $('taskCategory'),
      taskList: $('taskList'),
      taskEmpty: $('taskEmpty'),
      taskCount: $('taskCount'),
      finishBar: $('finishBar'),
      finishText: $('finishText'),
      saveTemplateBtn: $('saveTemplateBtn'),
      loadTemplateBtn: $('loadTemplateBtn'),
      templatesDialog: $('templatesDialog'),
      templateList: $('templateList'),
      templateCount: $('templateCount'),
      closeTemplates: $('closeTemplates'),
      templatesDoneBtn: $('templatesDoneBtn'),
      saveTemplateDialog: $('saveTemplateDialog'),
      saveTemplateForm: $('saveTemplateForm'),
      templateNameInput: $('templateNameInput'),
      cancelSaveTemplate: $('cancelSaveTemplate'),
      cancelSaveTemplateBtn: $('cancelSaveTemplateBtn'),
      noteForm: $('noteForm'),
      noteInput: $('noteInput'),
      noteList: $('noteList'),
      noteEmpty: $('noteEmpty'),
      noteCount: $('noteCount'),
      brownRange: $('brownRange'),
      rainRange: $('rainRange'),
      chimeRange: $('chimeRange'),
      brownOut: $('brownOut'),
      rainOut: $('rainOut'),
      chimeOut: $('chimeOut'),
      goalRingBox: $('goalRingBox'),
      goalRingProgress: $('goalRingProgress'),
      goalRingText: $('goalRingText'),
      goalCaption: $('goalCaption'),
      goalRingTitle: $('goalRingTitle'),
      weekChart: $('weekChart'),
      weekTotal: $('weekTotal'),
      catBarToday: $('catBarToday'),
      catLegendToday: $('catLegendToday'),
      catTodayTotal: $('catTodayTotal'),
      catBarWeek: $('catBarWeek'),
      catLegendWeek: $('catLegendWeek'),
      catWeekTotal: $('catWeekTotal'),
      exportCsvBtn: $('exportCsvBtn'),
      exportBackupBtn: $('exportBackupBtn'),
      importBackupBtn: $('importBackupBtn'),
      importBackupInput: $('importBackupInput'),
      overtimeBar: $('overtimeBar'),
      overtimeText: $('overtimeText'),
      overtimeBtn: $('overtimeBtn'),
      earnedBreakBadge: $('earnedBreakBadge'),
      earnedBreakValue: $('earnedBreakValue'),
      zenToggleBtn: $('zenToggleBtn'),
      zenOverlay: $('zenOverlay'),
      zenExitBtn: $('zenExitBtn'),
      zenMuteBtn: $('zenMuteBtn'),
      zenMuteIcon: $('zenMuteIcon'),
      zenTimeBtn: $('zenTimeBtn'),
      zenTime: $('zenTime'),
      zenTask: $('zenTask'),
      customPillSub: $('customPillSub'),
      dialog: $('settingsDialog'),
      settingsForm: $('settingsForm'),
      closeSettings: $('closeSettings'),
      focusMinInput: $('focusMinInput'),
      shortBreakInput: $('shortBreakInput'),
      longBreakInput: $('longBreakInput'),
      goalInput: $('goalInput'),
      autoStartInput: $('autoStartInput'),
      resetDataBtn: $('resetDataBtn'),
      saveSettingsBtn: $('saveSettingsBtn'),
      toast: $('toast')
    };
  }

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      els.toast.classList.remove('is-visible');
    }, TOAST_MS);
  }

  function announce(message) {
    if (els.timerLive) els.timerLive.textContent = message;
  }

  function requestNotifyPermission() {
    try {
      if ('Notification' in window && window.Notification.permission === 'default') {
        const result = window.Notification.requestPermission();
        if (result && typeof result.catch === 'function') result.catch(function () {});
      }
    } catch (error) { /* notifications unavailable */ }
  }

  function notify(title, body) {
    try {
      if (!('Notification' in window) || window.Notification.permission !== 'granted') return;
      const note = new window.Notification(title, { body: body, tag: 'velofocus-timer', icon: 'favicon.svg' });
      note.onclick = function () {
        try { window.focus(); note.close(); } catch (error) { /* ignore */ }
      };
    } catch (error) { /* some browsers require a service worker; ignore */ }
  }

  function activeTask() {
    if (!state.activeTaskId) return null;
    return state.tasks.find(function (t) { return t.id === state.activeTaskId && !t.done; }) || null;
  }

  /* ── Screen Wake Lock (graceful fallback) ──────────────── */

  function timerIsRunning() {
    return !!(state && state.timer && state.timer.status === 'running');
  }

  function releaseWakeLock() {
    const lock = wakeLock;
    wakeLock = null;
    if (!lock) return;
    try {
      const result = lock.release();
      if (result && typeof result.catch === 'function') result.catch(function () {});
    } catch (error) { /* lock already released */ }
  }

  function acquireWakeLock() {
    if (wakeLock || wakeLockPending || !timerIsRunning() || document.hidden) return;
    if (!navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') return;
    wakeLockPending = true;
    try {
      const request = navigator.wakeLock.request('screen');
      if (!request || typeof request.then !== 'function') {
        wakeLockPending = false;
        return;
      }
      request.then(function (lock) {
        wakeLockPending = false;
        if (!timerIsRunning() || document.hidden) {
          try { const r = lock.release(); if (r && typeof r.catch === 'function') r.catch(function () {}); } catch (error) { /* ignore */ }
          return;
        }
        wakeLock = lock;
        try {
          lock.addEventListener('release', function () {
            if (wakeLock === lock) wakeLock = null;
          });
        } catch (error) { /* ignore */ }
      }).catch(function () {
        wakeLockPending = false;
      });
    } catch (error) {
      wakeLockPending = false;
    }
  }

  function syncWakeLock() {
    if (timerIsRunning() && !document.hidden) acquireWakeLock();
    else releaseWakeLock();
  }

  function flowElapsedSeconds(now) {
    const t = state.timer;
    let elapsed = toNum(t.elapsedSec) || 0;
    if (t.status === 'running' && toNum(t.flowStartedAt) !== null) {
      elapsed += Math.max(0, now - t.flowStartedAt) / 1000;
    }
    return Math.max(0, elapsed);
  }

  function timerElapsedSeconds(now) {
    const t = state && state.timer;
    if (!t) return 0;
    const at = now || Date.now();
    if (state.mode === 'flow' || t.phase === 'overtime') {
      if (t.status === 'running') return Math.max(0, Math.floor(flowElapsedSeconds(at)));
      return Math.max(0, Math.floor(toNum(t.elapsedSec) || 0));
    }
    const duration = Math.max(0, toNum(t.durationSec) || 0);
    if (!duration) return 0;
    let remaining;
    if (t.status === 'running' && toNum(t.endsAt) !== null) {
      remaining = Math.max(0, Math.ceil((t.endsAt - at) / 1000));
    } else {
      remaining = Math.max(0, toNum(t.remainingSec) || 0);
    }
    return Math.max(0, Math.min(duration, duration - remaining));
  }

  function trackTimerAction(action, elapsedSeconds) {
    try {
      window.dataLayer = window.dataLayer || [];
      if (!Array.isArray(window.dataLayer)) return;
      window.dataLayer.push({
        event: 'timer_action',
        timer_action: action,
        timer_mode: (state && state.mode) ? state.mode : 'sprint',
        elapsed_seconds: Math.max(0, Math.floor(toNum(elapsedSeconds) || 0)),
        page_lang: PAGE_LANG
      });
    } catch (error) {
      /* Analytics must never break the timer. */
    }
  }

  function updateClockDisplay(now, force) {
    const t = state.timer;
    const isCountUp = state.mode === 'flow' || t.phase === 'overtime';
    let seconds;

    if (isCountUp) {
      seconds = Math.floor(flowElapsedSeconds(now));
      if (force || seconds !== lastClockSeconds) {
        const text = formatTime(seconds);
        els.timeDisplay.textContent = text;
        if (els.zenTime) els.zenTime.textContent = text;
        lastClockSeconds = seconds;
      }
      if (state.mode === 'flow' && els.earnedBreakValue) {
        const earnedText = tr('earned.value', { n: Math.floor(seconds / 300) });
        if (els.earnedBreakValue.textContent !== earnedText) els.earnedBreakValue.textContent = earnedText;
      }
    } else {
      let remainingMs;
      if (t.status === 'running' && toNum(t.endsAt) !== null) remainingMs = Math.max(0, t.endsAt - now);
      else remainingMs = Math.max(0, (t.remainingSec || 0) * 1000);
      seconds = Math.ceil(remainingMs / 1000);
      if (force || seconds !== lastClockSeconds) {
        const text = formatTime(seconds);
        els.timeDisplay.textContent = text;
        if (els.zenTime) els.zenTime.textContent = text;
        lastClockSeconds = seconds;
      }
      const totalMs = Math.max(1, (t.durationSec || 1) * 1000);
      const progress = Math.min(1, Math.max(0, 1 - remainingMs / totalMs));
      els.ringProgress.style.strokeDashoffset = (RING_CIRC * (1 - progress)).toFixed(2);
    }

    const timeText = formatTime(seconds);
    const title = (t.status === 'running' || t.status === 'paused') ? timeText + ' — VeloFocus' : TITLE_DEFAULT;
    if (title !== lastTitle) {
      document.title = title;
      lastTitle = title;
    }
    renderFinishBar(now);
  }

  function renderModePills() {
    const pills = document.querySelectorAll('.mode-pill');
    for (let i = 0; i < pills.length; i += 1) {
      const btn = pills[i];
      const isActive = btn.dataset.mode === state.mode;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    }
    if (els.customPillSub) {
      els.customPillSub.textContent = '(' + state.custom.focusMin + '/' + state.custom.shortBreakMin + ')';
    }
  }

  function renderNowTask() {
    const task = activeTask();
    if (task) {
      els.nowTask.textContent = task.title;
      els.nowTask.title = task.title;
      els.nowTask.classList.remove('is-empty');
    } else {
      els.nowTask.textContent = tr('task.noneSelected');
      els.nowTask.removeAttribute('title');
      els.nowTask.classList.add('is-empty');
    }
    if (els.zenTask) {
      if (task) {
        els.zenTask.textContent = task.title;
        els.zenTask.title = task.title;
        els.zenTask.classList.remove('is-empty');
      } else {
        els.zenTask.textContent = tr('task.noneShort');
        els.zenTask.removeAttribute('title');
        els.zenTask.classList.add('is-empty');
      }
    }
  }

  function renderTasks() {
    els.taskList.textContent = '';
    els.taskCount.textContent = String(state.tasks.length);
    els.taskEmpty.hidden = state.tasks.length > 0;

    state.tasks.forEach(function (task) {
      const li = document.createElement('li');
      const isActive = task.id === state.activeTaskId && !task.done;
      li.className = 'task-item' + (isActive ? ' is-active' : '') + (task.done ? ' is-done' : '');
      li.dataset.id = task.id;

      const check = document.createElement('button');
      check.type = 'button';
      check.className = 'task-check';
      check.dataset.action = 'toggle-done';
      check.setAttribute('aria-pressed', String(!!task.done));
      check.setAttribute('aria-label', tr(task.done ? 'task.markNotComplete' : 'task.markComplete', { title: task.title }));
      check.title = task.done ? tr('task.reopen') : tr('task.markDone');
      check.innerHTML = ICON_CHECK;

      const main = document.createElement('button');
      main.type = 'button';
      main.className = 'task-main';
      main.dataset.action = 'set-active';
      main.setAttribute('aria-pressed', String(isActive));
      main.title = task.done ? tr('task.reopenToActivate') : tr('task.makeActive');

      const titleSpan = document.createElement('span');
      titleSpan.className = 'task-title';
      titleSpan.textContent = task.title;

      const meta = document.createElement('span');
      meta.className = 'task-meta';
      const category = normalizeCategoryLabel(task.category);
      if (category) {
        const catSpan = document.createElement('span');
        catSpan.className = 'task-cat';
        const catDot = document.createElement('span');
        catDot.className = 'cat-dot';
        catDot.style.background = categoryColor(category);
        catDot.setAttribute('aria-hidden', 'true');
        catSpan.appendChild(catDot);
        catSpan.appendChild(document.createTextNode(categoryDisplayName(category)));
        meta.appendChild(catSpan);
      }
      const sprintSpan = document.createElement('span');
      sprintSpan.className = 'task-sprints' + (isActive ? ' is-active' : '');
      let metaText = tr('task.meta', { done: task.sprints, total: task.estimate });
      if (task.overtimeMin > 0) metaText = tr('task.metaOt', { base: metaText, min: task.overtimeMin });
      if (task.done) metaText = tr('task.metaDone', { base: metaText });
      else if (isActive) metaText = tr('task.metaActive', { base: metaText });
      sprintSpan.textContent = metaText;
      meta.appendChild(sprintSpan);

      main.appendChild(titleSpan);
      main.appendChild(meta);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'task-remove';
      remove.dataset.action = 'remove';
      remove.setAttribute('aria-label', tr('task.delete', { title: task.title }));
      remove.title = tr('task.deleteTitle');
      remove.innerHTML = ICON_X;

      li.appendChild(check);
      li.appendChild(main);
      li.appendChild(remove);
      els.taskList.appendChild(li);
    });
    renderFinishBar(Date.now());
  }

  function renderNotes() {
    els.noteList.textContent = '';
    els.noteCount.textContent = String(state.notes.length);
    els.noteEmpty.hidden = state.notes.length > 0;

    state.notes.forEach(function (note) {
      const li = document.createElement('li');
      li.className = 'note-item';
      li.dataset.id = note.id;

      const text = document.createElement('p');
      text.className = 'note-text';
      text.textContent = note.text;

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'task-remove';
      remove.dataset.action = 'remove-note';
      remove.setAttribute('aria-label', tr('note.delete', { text: note.text }));
      remove.title = tr('note.deleteTitle');
      remove.innerHTML = ICON_X;

      li.appendChild(text);
      li.appendChild(remove);
      els.noteList.appendChild(li);
    });
  }

  function renderSoundControls() {
    const pairs = [
      ['brown', els.brownRange, els.brownOut],
      ['rain', els.rainRange, els.rainOut],
      ['chime', els.chimeRange, els.chimeOut]
    ];
    pairs.forEach(function (pair) {
      const value = clampInt(state.sound[pair[0]], 0, 100, 0);
      const range = pair[1];
      const out = pair[2];
      range.value = String(value);
      range.style.setProperty('--fill', value + '%');
      range.setAttribute('aria-valuetext', tr('percent', { value: value }));
      out.textContent = value + '%';
    });
  }

  function renderMuteButton() {
    const muted = !!state.sound.muted;
    els.muteBtn.setAttribute('aria-pressed', String(muted));
    els.muteBtn.setAttribute('aria-label', muted ? tr('mute.unmute') : tr('mute.mute'));
    els.muteBtn.title = muted ? tr('mute.titleMuted') : tr('mute.titleUnmuted');
    els.muteIcon.innerHTML = muted ? ICON_MUTE : ICON_VOLUME;
    if (els.zenMuteBtn) {
      els.zenMuteBtn.setAttribute('aria-pressed', String(muted));
      els.zenMuteBtn.setAttribute('aria-label', muted ? tr('mute.unmute') : tr('mute.mute'));
      els.zenMuteBtn.title = muted ? tr('mute.titleMuted') : tr('mute.titleUnmuted');
    }
    if (els.zenMuteIcon) els.zenMuteIcon.innerHTML = muted ? ICON_MUTE : ICON_VOLUME;
  }

  function syncZenUI() {
    if (!els.zenOverlay) return;
    if (els.zenTime) els.zenTime.textContent = els.timeDisplay.textContent;
    const task = activeTask();
    if (els.zenTask) {
      els.zenTask.textContent = task ? task.title : tr('task.noneShort');
      els.zenTask.title = task ? task.title : '';
      els.zenTask.classList.toggle('is-empty', !task);
    }
    renderMuteButton();
  }

  function setZenMode(open) {
    if (!els.zenOverlay) return;
    const next = !!open;
    if (next === zenOpen) return;
    zenOpen = next;
    if (zenOpen) {
      zenReturnFocus = document.activeElement;
      syncZenUI();
      els.zenOverlay.hidden = false;
      document.documentElement.classList.add('zen-open');
      document.body.classList.add('zen-open');
      els.zenToggleBtn.setAttribute('aria-pressed', 'true');
      els.zenToggleBtn.setAttribute('aria-label', tr('zen.exit'));
      els.zenToggleBtn.title = tr('zen.exit');
      try { els.zenTimeBtn.focus(); } catch (error) { /* ignore */ }
    } else {
      els.zenOverlay.hidden = true;
      document.documentElement.classList.remove('zen-open');
      document.body.classList.remove('zen-open');
      els.zenToggleBtn.setAttribute('aria-pressed', 'false');
      els.zenToggleBtn.setAttribute('aria-label', tr('zen.enter'));
      els.zenToggleBtn.title = tr('zen.enter');
      if (zenReturnFocus && typeof zenReturnFocus.focus === 'function') {
        try { zenReturnFocus.focus(); } catch (error) { /* ignore */ }
      }
    }
  }

  function weekData() {
    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = dayDate(i);
      const key = dateKey(d);
      const entry = state.stats[key] || { minutes: 0, sessions: 0 };
      days.push({
        key: key,
        weekday: tr('weekday.' + d.getDay()),
        minutes: entry.minutes || 0,
        sessions: entry.sessions || 0,
        isToday: i === 0
      });
    }
    return days;
  }

  function renderWeekChart() {
    const days = weekData();
    let totalMin = 0;
    let totalSessions = 0;
    let maxVal = 0;
    days.forEach(function (d) {
      totalMin += d.minutes;
      totalSessions += d.sessions;
      if (d.minutes > maxVal) maxVal = d.minutes;
    });
    els.weekTotal.innerHTML = tr(totalSessions === 1 ? 'week.total.one' : 'week.total.other', { min: totalMin, n: totalSessions });

    const maxY = Math.max(30, Math.ceil(maxVal / 30) * 30);
    const W = 220;
    const plotLeft = 4;
    const plotRight = 216;
    const baseY = 88;
    const topY = 16;
    const plotH = baseY - topY;
    const colW = (plotRight - plotLeft) / 7;
    const barW = 15;

    let svg = '<svg viewBox="0 0 ' + W + ' 112" aria-hidden="true" focusable="false">';
    [0, 0.5, 1].forEach(function (f) {
      const y = baseY - plotH * f;
      const cls = f === 0 ? 'chart-axis' : 'chart-grid';
      svg += '<line class="' + cls + '" x1="' + plotLeft + '" y1="' + y.toFixed(1) + '" x2="' + plotRight + '" y2="' + y.toFixed(1) + '"/>';
    });

    days.forEach(function (d, i) {
      const cx = plotLeft + colW * (i + 0.5);
      const value = d.minutes;
      let barH;
      let cls;
      if (value > 0) {
        barH = Math.max(3, (value / maxY) * plotH);
        cls = 'chart-bar' + (d.isToday ? ' is-today' : '');
      } else {
        barH = 3;
        cls = 'chart-bar is-empty';
      }
      const y = baseY - barH;
      svg += '<rect class="' + cls + '" x="' + (cx - barW / 2).toFixed(2) + '" y="' + y.toFixed(2) + '" width="' + barW + '" height="' + barH.toFixed(2) + '" rx="3.5"><title>' + tr('week.tooltip', { weekday: d.weekday, date: d.key, min: value, sprints: d.sessions }) + '</title></rect>';
      if (value > 0) {
        svg += '<text class="chart-val" x="' + cx.toFixed(2) + '" y="' + (y - 5).toFixed(2) + '">' + value + '</text>';
      }
      svg += '<text class="chart-day' + (d.isToday ? ' is-today' : '') + '" x="' + cx.toFixed(2) + '" y="104">' + d.weekday + '</text>';
    });
    svg += '</svg>';
    els.weekChart.innerHTML = svg;

    const summary = days.map(function (d) {
      return tr('week.summaryItem', { day: d.isToday ? tr('week.today') : d.weekday, min: d.minutes });
    }).join(', ');
    els.weekChart.setAttribute('aria-label', tr('week.aria', { summary: summary }));
  }

  function renderStats() {
    renderCategoryBreakdown();
    const today = state.stats[todayKey()] || { minutes: 0, sessions: 0 };
    const minutes = today.minutes || 0;
    const goal = Math.max(1, state.goalMin || 90);
    const pct = Math.min(1, minutes / goal);
    els.goalRingProgress.style.strokeDashoffset = (GOAL_CIRC * (1 - pct)).toFixed(2);
    els.goalRingBox.classList.toggle('is-complete', minutes > 0 && minutes >= goal);

    const ringText = minutes + '/' + goal;
    els.goalRingText.textContent = ringText;
    els.goalRingText.style.fontSize = ringText.length > 6 ? '.66rem' : '';
    els.goalCaption.textContent = tr('stats.goalCaption', { min: minutes, goal: goal });
    els.goalRingTitle.textContent = tr('stats.goalAria', { min: minutes, goal: goal });
    renderWeekChart();
  }

  function addFocusRecord(minutes, sessions, category) {
    const recordMinutes = Math.max(0, Math.round(toNum(minutes) || 0));
    const recordSessions = Math.max(0, Math.round(toNum(sessions) || 0));
    if (recordMinutes === 0 && recordSessions === 0) return;
    const key = todayKey();
    const entry = state.stats[key] || { minutes: 0, sessions: 0, categories: {} };
    if (!entry.categories || typeof entry.categories !== 'object') entry.categories = {};
    entry.minutes += recordMinutes;
    entry.sessions += recordSessions;
    if (recordMinutes > 0) {
      const label = normalizeCategoryLabel(category) || UNCATEGORIZED;
      entry.categories[label] = (entry.categories[label] || 0) + recordMinutes;
    }
    state.stats[key] = entry;
    renderStats();
  }

  function extractCategories(entry) {
    const out = {};
    if (!entry || !entry.minutes) return out;
    let allocated = 0;
    const cats = entry.categories && typeof entry.categories === 'object' ? entry.categories : {};
    Object.keys(cats).forEach(function (rawName) {
      const minutes = Math.max(0, Math.round(toNum(cats[rawName]) || 0));
      if (!minutes) return;
      const label = normalizeCategoryLabel(rawName) || UNCATEGORIZED;
      out[label] = (out[label] || 0) + minutes;
      allocated += minutes;
    });
    if (allocated < entry.minutes) {
      out[UNCATEGORIZED] = (out[UNCATEGORIZED] || 0) + (entry.minutes - allocated);
    }
    return out;
  }

  function categoriesForDays(dayCount) {
    const totals = {};
    for (let i = 0; i < dayCount; i += 1) {
      const key = dateKey(dayDate(i));
      const cats = extractCategories(state.stats[key]);
      Object.keys(cats).forEach(function (name) {
        totals[name] = (totals[name] || 0) + cats[name];
      });
    }
    return Object.keys(totals).map(function (name) {
      return { name: name, minutes: totals[name], color: categoryColor(name) };
    }).sort(function (a, b) { return b.minutes - a.minutes; });
  }

  function renderCategoryRow(barEl, legendEl, totalEl, items) {
    if (!barEl || !legendEl || !totalEl) return;
    const total = items.reduce(function (sum, item) { return sum + item.minutes; }, 0);
    totalEl.textContent = total > 0 ? formatShortMinutes(total) : tr('duration.m', { m: 0 });
    barEl.textContent = '';
    legendEl.textContent = '';
    barEl.classList.toggle('is-empty', total === 0);
    if (total === 0) {
      barEl.setAttribute('aria-label', tr('cat.nonePeriod'));
      const empty = document.createElement('span');
      empty.className = 'cat-empty';
      empty.textContent = tr('cat.none');
      legendEl.appendChild(empty);
      return;
    }
    items.forEach(function (item) {
      const seg = document.createElement('span');
      seg.className = 'cat-seg';
      seg.style.width = ((item.minutes / total) * 100).toFixed(2) + '%';
      seg.style.background = item.color;
      seg.title = categoryDisplayName(item.name) + ': ' + formatShortMinutes(item.minutes);
      barEl.appendChild(seg);

      const chip = document.createElement('span');
      chip.className = 'cat-chip';
      const dot = document.createElement('span');
      dot.className = 'cat-dot';
      dot.style.background = item.color;
      dot.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.textContent = categoryDisplayName(item.name) + ' ' + formatShortMinutes(item.minutes);
      chip.appendChild(dot);
      chip.appendChild(label);
      legendEl.appendChild(chip);
    });
    barEl.setAttribute('aria-label', items.map(function (item) {
      return tr('cat.ariaSeg', { name: categoryDisplayName(item.name), minutes: item.minutes });
    }).join('. ') + '.');
  }

  function renderCategoryBreakdown() {
    if (!els.catBarToday) return;
    const today = extractCategories(state.stats[todayKey()]);
    const todayItems = Object.keys(today).map(function (name) {
      return { name: name, minutes: today[name], color: categoryColor(name) };
    }).sort(function (a, b) { return b.minutes - a.minutes; });
    renderCategoryRow(els.catBarToday, els.catLegendToday, els.catTodayTotal, todayItems);
    renderCategoryRow(els.catBarWeek, els.catLegendWeek, els.catWeekTotal, categoriesForDays(7));
  }

  function formatShortMinutes(minutes) {
    const m = Math.max(0, Math.round(minutes || 0));
    if (m < 60) return tr('duration.m', { m: m });
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem ? tr('duration.hm', { h: h, m: rem }) : tr('duration.h', { h: h });
  }

  function remainingSprintsTotal() {
    let left = 0;
    state.tasks.forEach(function (task) {
      if (task.done) return;
      left += Math.max(0, (task.estimate || 0) - (task.sprints || 0));
    });
    return left;
  }

  function formatFinishClock(date, now) {
    const timeStr = date.toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
    const todayStr = new Date(now).toDateString();
    if (date.toDateString() === todayStr) return tr('finish.today', { time: timeStr });
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (date.toDateString() === tomorrow.toDateString()) return tr('finish.tomorrow', { time: timeStr });
    return tr('finish.weekday', { weekday: date.toLocaleDateString(LOCALE, { weekday: 'short' }), time: timeStr });
  }

  function renderFinishBar(now) {
    if (!els.finishText || !state) return;
    const hasOpenTasks = state.tasks.some(function (task) { return !task.done; });
    const left = remainingSprintsTotal();
    let text;
    let title = '';
    if (!state.tasks.length) {
      text = tr('finish.empty');
    } else if (left === 0) {
      text = hasOpenTasks ? tr('finish.reachedOpen') : tr('finish.allDone');
    } else {
      const cfg = modeConfig(state) || PRESETS.sprint;
      const t = state.timer || {};
      let totalMs = 0;
      let cycle = state.sprintCycle >= CYCLE_LENGTH ? 0 : Math.max(0, state.sprintCycle || 0);
      let firstFocusMs = cfg.focusMin * 60 * 1000;
      if (state.mode !== 'flow' && t.phase === 'focus' && (t.status === 'running' || t.status === 'paused')) {
        let remainingMs;
        if (t.status === 'running' && toNum(t.endsAt) !== null) remainingMs = Math.max(0, t.endsAt - now);
        else remainingMs = Math.max(0, (toNum(t.remainingSec) || 0) * 1000);
        firstFocusMs = remainingMs;
      } else if ((t.phase === 'shortBreak' || t.phase === 'longBreak') && t.status === 'running' && toNum(t.endsAt) !== null) {
        totalMs += Math.max(0, t.endsAt - now);
      }
      for (let i = 0; i < left; i += 1) {
        totalMs += i === 0 ? firstFocusMs : cfg.focusMin * 60 * 1000;
        cycle += 1;
        const isLong = cycle % CYCLE_LENGTH === 0;
        totalMs += (isLong ? cfg.longBreakMin : cfg.shortBreakMin) * 60 * 1000;
        if (isLong) cycle = 0;
      }
      const displayMinutes = Math.max(1, Math.ceil(totalMs / 60000));
      const finishDate = new Date(now + totalMs);
      text = tr(left === 1 ? 'finish.sprintLeft.one' : 'finish.sprintLeft.other', { n: left, duration: formatShortMinutes(displayMinutes), clock: formatFinishClock(finishDate, now) });
      if (state.mode === 'flow') title = tr('finish.tipFlow');
      else title = tr('finish.tipInterval', { focus: cfg.focusMin, short: cfg.shortBreakMin, long: cfg.longBreakMin });
    }
    if (text !== lastFinishText) {
      els.finishText.textContent = text;
      lastFinishText = text;
    }
    if (els.finishBar) els.finishBar.title = title;
  }

  function csvCell(value) {
    const text = String(value);
    return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }

  function buildCsv() {
    const rows = [[tr('csv.date'), tr('csv.focusMinutes'), tr('csv.sprints'), tr('csv.goalMinutes'), tr('csv.goalMet')]];
    Object.keys(state.stats).sort().forEach(function (key) {
      const entry = state.stats[key];
      if (!entry) return;
      rows.push([key, entry.minutes, entry.sessions, state.goalMin, entry.minutes >= state.goalMin ? tr('csv.yes') : tr('csv.no')]);
    });
    return rows.map(function (row) {
      return row.map(csvCell).join(',');
    }).join('\r\n') + '\r\n';
  }

  function exportCsv() {
    try {
      const csv = buildCsv();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'velofocus-focus-history.csv';
      link.rel = 'noopener';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      window.setTimeout(function () {
        try { URL.revokeObjectURL(url); } catch (error) { /* ignore */ }
        if (link.parentNode) link.parentNode.removeChild(link);
      }, 1200);
      const days = Object.keys(state.stats).length;
      showToast(days > 0
        ? tr('csv.exportedDays', { n: days, dayWord: word('word.day', days) })
        : tr('csv.exportedEmpty'));
    } catch (error) {
      showToast(tr('csv.failed'));
    }
  }

  /* ── Timer controls & rendering ────────────────────────── */

  function renderControls() {
    const t = state.timer;
    const isFlow = state.mode === 'flow';
    const isOvertime = !isFlow && t.phase === 'overtime';
    const phaseMode = isFlow ? 'flow' : ((t.phase === 'focus' || isOvertime) ? 'focus' : 'break');
    els.timerCard.dataset.phase = phaseMode;
    els.timerCard.classList.toggle('is-running', t.status === 'running');

    let phaseText = tr('phase.focus');
    let subText = tr('sub.focus');
    if (isFlow) {
      phaseText = tr(t.status === 'paused' ? 'phase.flowPaused' : 'phase.flow');
      subText = tr(t.status === 'running' ? 'sub.flowRunning' : (t.status === 'paused' ? 'sub.flowPaused' : 'sub.flowIdle'));
    } else if (isOvertime) {
      if (t.status === 'running') {
        phaseText = tr('phase.overtime');
        subText = tr('sub.overtimeRunning');
      } else if (t.status === 'paused') {
        phaseText = tr('phase.overtimePaused');
        subText = tr('sub.overtimePaused');
      } else {
        phaseText = tr('phase.focusComplete');
        subText = tr('sub.overtimeIdle');
      }
    } else if (t.phase === 'shortBreak') {
      phaseText = tr('phase.shortBreak');
      subText = tr('sub.shortBreak');
    } else if (t.phase === 'longBreak') {
      phaseText = tr('phase.longBreak');
      subText = tr('sub.longBreak');
    } else if (t.status === 'paused') {
      subText = tr('sub.focusPaused');
    }
    els.phaseLabel.textContent = phaseText;
    els.timeSub.textContent = subText;

    if (isFlow) {
      els.cycleMeter.hidden = true;
    } else {
      els.cycleMeter.hidden = false;
      const cycle = Math.min(CYCLE_LENGTH, Math.max(0, state.sprintCycle));
      let cycleText = tr('cycle.sprintOf', { n: Math.min(CYCLE_LENGTH, cycle + 1) });
      if (isOvertime) {
        if (state.sprintCycle >= CYCLE_LENGTH) cycleText = tr('cycle.longBreakReady');
        else cycleText = t.status === 'idle' ? tr('cycle.sprintLogged') : tr('cycle.overtime');
      } else if (t.phase === 'longBreak') cycleText = tr('cycle.longBreakEarned');
      else if (t.phase === 'shortBreak') cycleText = tr('cycle.breakAfter', { n: cycle });
      els.cycleText.textContent = cycleText;
      const dots = els.cycleDots.children;
      const filled = (t.phase === 'longBreak' || (isOvertime && state.sprintCycle >= CYCLE_LENGTH)) ? CYCLE_LENGTH : cycle;
      for (let i = 0; i < dots.length; i += 1) {
        dots[i].classList.toggle('is-filled', i < filled);
        dots[i].classList.toggle('is-long', (t.phase === 'longBreak' || (isOvertime && state.sprintCycle >= CYCLE_LENGTH)) && i === CYCLE_LENGTH - 1);
      }
    }

    if (isFlow) {
      els.modeReadout.textContent = tr('sub.flowIdle');
    } else {
      const cfg = modeConfig(state);
      els.modeReadout.textContent = cfg.focusMin + ' / ' + cfg.shortBreakMin + ' · ' + cfg.longBreakMin + (isOvertime ? ' · OT' : '');
    }

    if (els.overtimeBar) {
      els.overtimeBar.hidden = !isOvertime;
      if (isOvertime) {
        if (t.status === 'idle') {
          els.overtimeText.textContent = tr('ot.offer');
          els.overtimeBtn.textContent = tr('ot.keep');
          els.overtimeBtn.dataset.overtimeAction = 'start';
        } else {
          els.overtimeText.textContent = tr(t.status === 'paused' ? 'ot.paused' : 'ot.inProgress');
          els.overtimeBtn.textContent = tr('ot.finish');
          els.overtimeBtn.dataset.overtimeAction = 'finish';
        }
      }
    }
    if (els.earnedBreakBadge) els.earnedBreakBadge.hidden = !isFlow;

    let label;
    let icon;
    if (isFlow) {
      label = tr(t.status === 'running' ? 'btn.pause' : (t.status === 'paused' ? 'btn.resumeFlow' : 'btn.startFlow'));
      icon = t.status === 'running' ? 'pause' : 'play';
    } else if (isOvertime) {
      if (t.status === 'running') {
        label = tr('btn.pause');
        icon = 'pause';
      } else if (t.status === 'paused') {
        label = tr('btn.resume');
        icon = 'play';
      } else {
        label = tr('btn.takeBreak');
        icon = 'play';
      }
    } else if (t.status === 'running') {
      label = tr('btn.pause');
      icon = 'pause';
    } else if (t.status === 'paused') {
      label = tr('btn.resume');
      icon = 'play';
    } else if (t.phase === 'focus') {
      label = tr('btn.startFocus');
      icon = 'play';
    } else {
      label = tr('btn.startBreak');
      icon = 'play';
    }
    if (els.startPauseLabel.textContent !== label) els.startPauseLabel.textContent = label;
    if (icon !== lastIcon) {
      els.startPauseIcon.innerHTML = icon === 'pause' ? ICON_PAUSE : ICON_PLAY;
      lastIcon = icon;
    }
    els.startPauseBtn.title = tr('btn.startPauseTitle');

    const resetKey = phaseMode + ':' + (isFlow || isOvertime ? t.status : '');
    if (resetKey !== lastResetKey) {
      if (isFlow) {
        els.resetBtn.setAttribute('aria-label', tr('reset.finishFlow'));
        els.resetBtn.title = tr('reset.finishFlowTitle');
      } else if (isOvertime) {
        if (t.status === 'idle') {
          els.resetBtn.setAttribute('aria-label', tr('reset.skipBreak'));
          els.resetBtn.title = tr('reset.skipBreakTitle');
        } else {
          els.resetBtn.setAttribute('aria-label', tr('reset.finishOvertime'));
          els.resetBtn.title = tr('reset.finishOvertimeTitle');
        }
      } else if (phaseMode === 'break') {
        els.resetBtn.setAttribute('aria-label', tr('reset.skipBreak'));
        els.resetBtn.title = tr('reset.skipBreakTitle');
      } else {
        els.resetBtn.setAttribute('aria-label', tr('reset.reset'));
        els.resetBtn.title = tr('reset.resetTitle');
      }
      lastResetKey = resetKey;
    }

    const shortcut = isFlow ? SHORTCUT_FLOW : (isOvertime ? SHORTCUT_OVERTIME : (phaseMode === 'break' ? SHORTCUT_BREAK : SHORTCUT_FOCUS));
    if (shortcut !== lastShortcut) {
      els.shortcutLine.innerHTML = shortcut;
      lastShortcut = shortcut;
    }
    syncWakeLock();
  }

  function renderTimerAll(now) {
    const time = now || Date.now();
    renderControls();
    updateClockDisplay(time, true);
    renderNowTask();
  }

  /* ── Timer engine ──────────────────────────────────────── */

  function clearEndTimer() {
    if (endTimeout) {
      window.clearTimeout(endTimeout);
      endTimeout = null;
    }
  }

  function scheduleEnd() {
    clearEndTimer();
    const t = state.timer;
    if (!t || t.status !== 'running' || state.mode === 'flow' || t.phase === 'overtime' || toNum(t.endsAt) === null) return;
    const delay = Math.min(2147483647, Math.max(0, t.endsAt - Date.now()) + 40);
    endTimeout = window.setTimeout(function () {
      endTimeout = null;
      tick(false);
    }, delay);
  }

  function tick(restored) {
    if (!state || !state.timer) return;
    const t = state.timer;
    if (t.status !== 'running') {
      updateClockDisplay(Date.now(), false);
      return;
    }
    const now = Date.now();
    if (state.mode === 'flow' || t.phase === 'overtime') {
      updateClockDisplay(now, false);
      return;
    }
    if (t.endsAt - now <= 0) {
      if (t.phase === 'focus') completeFocus(!!restored);
      else completeBreak(!!restored);
      return;
    }
    updateClockDisplay(now, false);
  }

  function completeFocus(restored) {
    const t = state.timer;
    const focusSec = t.durationSec || phaseDurationFor(state, 'focus');
    const focusMin = Math.max(1, Math.round(focusSec / 60));
    const task = activeTask();

    addFocusRecord(focusMin, 1, task ? task.category : '');
    if (task) task.sprints += 1;
    renderTasks();

    const completed = Math.min(CYCLE_LENGTH, Math.max(0, state.sprintCycle) + 1);
    state.sprintCycle = completed;
    const longBreak = completed >= CYCLE_LENGTH;

    state.timer = {
      phase: 'overtime',
      status: 'idle',
      durationSec: 0,
      remainingSec: 0,
      endsAt: null,
      elapsedSec: 0,
      flowStartedAt: null
    };

    save();
    renderTimerAll();
    clearEndTimer();
    trackTimerAction('complete', focusSec);

    if (restored) {
      showToast(tr('focus.restoredToast', { min: focusMin }));
      announce(tr('focus.restoredAnnounce', { min: focusMin, break: tr(longBreak ? 'break.long' : 'break.short') }));
      return;
    }

    SoundEngine.playChime();
    notify(tr('focus.notifyTitle'), tr(longBreak ? 'focus.notifyLong' : 'focus.notifyShort'));
    showToast(tr('focus.toast', { min: focusMin }));
    announce(tr('focus.announce', { min: focusMin, break: tr(longBreak ? 'break.long' : 'break.short') }));
  }

  function startPendingBreak(now) {
    const t = state.timer;
    if (!t || t.phase !== 'overtime' || t.status !== 'idle') return;
    const longBreak = state.sprintCycle >= CYCLE_LENGTH;
    const nextPhase = longBreak ? 'longBreak' : 'shortBreak';
    const breakSec = Math.max(60, phaseDurationFor(state, nextPhase));
    const breakMin = Math.max(1, Math.round(breakSec / 60));
    SoundEngine.activate();
    requestNotifyPermission();
    state.timer = {
      phase: nextPhase,
      status: 'running',
      durationSec: breakSec,
      remainingSec: breakSec,
      endsAt: now + breakSec * 1000,
      elapsedSec: 0,
      flowStartedAt: null
    };
    save();
    renderTimerAll(now);
    scheduleEnd();
    trackTimerAction('start', 0);
    const breakLabel = tr(longBreak ? 'break.typeLong' : 'break.typeShort');
    showToast(tr('break.startToast', { type: breakLabel, min: breakMin }));
    announce(tr('break.startAnnounce', { type: breakLabel, min: breakMin }));
  }

  function startOvertime() {
    const t = state.timer;
    if (!t || t.phase !== 'overtime' || t.status !== 'idle' || state.mode === 'flow') return;
    const now = Date.now();
    SoundEngine.activate();
    requestNotifyPermission();
    t.phase = 'overtime';
    t.status = 'running';
    t.durationSec = 0;
    t.remainingSec = 0;
    t.endsAt = null;
    t.elapsedSec = 0;
    t.flowStartedAt = now;
    save();
    renderTimerAll(now);
    trackTimerAction('start', 0);
    showToast(tr('ot.startedToast'));
    announce(tr('ot.startedAnnounce'));
  }

  function finishOvertime() {
    const t = state.timer;
    if (!t || t.phase !== 'overtime') return;
    const now = Date.now();
    const seconds = Math.floor(flowElapsedSeconds(now));
    const minutes = Math.floor(seconds / 60);
    const task = activeTask();
    if (minutes >= 1) {
      addFocusRecord(minutes, 0, task ? task.category : '');
      if (task) {
        task.overtimeMin = (task.overtimeMin || 0) + minutes;
        renderTasks();
      }
    }
    const longBreak = state.sprintCycle >= CYCLE_LENGTH;
    const nextPhase = longBreak ? 'longBreak' : 'shortBreak';
    const breakSec = Math.max(60, phaseDurationFor(state, nextPhase));
    const autoStart = !!state.autoStartBreaks;
    if (autoStart) {
      state.timer = {
        phase: nextPhase,
        status: 'running',
        durationSec: breakSec,
        remainingSec: breakSec,
        endsAt: now + breakSec * 1000,
        elapsedSec: 0,
        flowStartedAt: null
      };
    } else {
      state.timer = {
        phase: nextPhase,
        status: 'idle',
        durationSec: breakSec,
        remainingSec: breakSec,
        endsAt: null,
        elapsedSec: 0,
        flowStartedAt: null
      };
    }
    save();
    renderTimerAll(now);
    clearEndTimer();
    if (autoStart) {
      scheduleEnd();
      trackTimerAction('start', 0);
    }
    if (minutes >= 1) {
      showToast(tr('ot.savedToast', { min: minutes }));
      announce(tr('ot.savedAnnounce', { min: minutes }));
    } else {
      showToast(tr('ot.underMinToast'));
      announce(tr('ot.underMinAnnounce'));
    }
  }

  function handleOvertimeBtn() {
    const t = state.timer;
    if (!t || t.phase !== 'overtime') return;
    if (t.status === 'idle') startOvertime();
    else finishOvertime();
  }

  function completeBreak(restored) {
    const t = state.timer;
    const wasLong = t.phase === 'longBreak' || state.sprintCycle >= CYCLE_LENGTH;
    const breakSec = t.durationSec || phaseDurationFor(state, t.phase);
    if (wasLong) state.sprintCycle = 0;
    state.timer = makeIdleTimer(state);
    save();
    renderTimerAll();
    clearEndTimer();
    trackTimerAction('complete', breakSec);

    if (restored) {
      showToast(tr('break.restoredToast'));
      announce(tr('break.restoredAnnounce'));
      return;
    }

    SoundEngine.playChime();
    notify(tr('break.notifyTitle'), tr('break.notifyBody'));
    showToast(tr(wasLong ? 'break.longCompleteToast' : 'break.completeToast'));
    announce(tr('break.completeAnnounce'));
  }

  function resetTimer() {
    const t = state.timer;
    const now = Date.now();
    const elapsedBeforeReset = timerElapsedSeconds(now);
    clearEndTimer();

    if (state.mode === 'flow') {
      const seconds = Math.floor(flowElapsedSeconds(now));
      state.timer = makeIdleTimer(state);
      if (seconds >= 1) {
        const minutes = Math.floor(seconds / 60);
        if (minutes >= 1) {
          const task = activeTask();
          addFocusRecord(minutes, 1, task ? task.category : '');
          if (task) task.sprints += 1;
          renderTasks();
          showToast(tr('flow.savedToast', { min: minutes }));
          announce(tr('flow.savedAnnounce', { min: minutes }));
        } else {
          showToast(tr('flow.underMinToast'));
          announce(tr('flow.underMinAnnounce'));
        }
        save();
        renderTimerAll();
        SoundEngine.playChime();
      } else {
        save();
        renderTimerAll();
      }
      trackTimerAction('reset', elapsedBeforeReset);
      return;
    }

    if (t.phase === 'overtime') {
      if (t.status === 'idle') {
        if (state.sprintCycle >= CYCLE_LENGTH) state.sprintCycle = 0;
        state.timer = makeIdleTimer(state);
        save();
        renderTimerAll();
        showToast(tr('break.skippedToast'));
        announce(tr('break.skippedAnnounce'));
        trackTimerAction('reset', elapsedBeforeReset);
      } else {
        trackTimerAction('reset', elapsedBeforeReset);
        finishOvertime();
      }
      return;
    }

    if (t.phase !== 'focus') {
      const wasLong = t.phase === 'longBreak' || state.sprintCycle >= CYCLE_LENGTH;
      if (wasLong) state.sprintCycle = 0;
      state.timer = makeIdleTimer(state);
      save();
      renderTimerAll();
      showToast(tr('break.skippedToast'));
      announce(tr('break.skippedAnnounce'));
      trackTimerAction('reset', elapsedBeforeReset);
      return;
    }

    const wasActive = t.status !== 'idle';
    state.timer = makeIdleTimer(state);
    save();
    renderTimerAll();
    if (wasActive) {
      showToast(tr('timer.resetToast'));
      announce(tr('timer.resetAnnounce', { time: formatTime(state.timer.durationSec) }));
    }
    trackTimerAction('reset', elapsedBeforeReset);
  }

  function toggleTimer() {
    const t = state.timer;
    const now = Date.now();

    if (state.mode === 'flow') {
      if (t.status === 'running') {
        const elapsed = flowElapsedSeconds(now);
        t.elapsedSec = elapsed;
        t.flowStartedAt = null;
        t.status = 'paused';
        save();
        renderTimerAll(now);
        announce(tr('flow.pausedAnnounce', { time: formatTime(Math.floor(elapsed)) }));
        trackTimerAction('pause', elapsed);
        return;
      }
      SoundEngine.activate();
      requestNotifyPermission();
      const elapsedBeforeStart = Math.max(0, toNum(t.elapsedSec) || 0);
      t.flowStartedAt = now;
      if (t.status === 'idle') t.elapsedSec = toNum(t.elapsedSec) || 0;
      t.status = 'running';
      save();
      renderTimerAll(now);
      announce(tr('flow.startedAnnounce'));
      trackTimerAction('start', elapsedBeforeStart);
      return;
    }

    if (t.phase === 'overtime') {
      if (t.status === 'idle') {
        startPendingBreak(now);
        return;
      }
      if (t.status === 'running') {
        const elapsed = flowElapsedSeconds(now);
        t.elapsedSec = elapsed;
        t.flowStartedAt = null;
        t.status = 'paused';
        save();
        renderTimerAll(now);
        announce(tr('ot.pausedAnnounce', { time: formatTime(Math.floor(t.elapsedSec)) }));
        trackTimerAction('pause', elapsed);
        return;
      }
      SoundEngine.activate();
      const elapsedBeforeResume = Math.max(0, toNum(t.elapsedSec) || 0);
      t.flowStartedAt = now;
      t.status = 'running';
      save();
      renderTimerAll(now);
      announce(tr('ot.resumedAnnounce'));
      trackTimerAction('start', elapsedBeforeResume);
      return;
    }

    if (t.status === 'running') {
      const remainingMs = t.endsAt - now;
      if (remainingMs <= 0) {
        tick(false);
        return;
      }
      const elapsed = timerElapsedSeconds(now);
      clearEndTimer();
      t.remainingSec = Math.max(1, Math.ceil(remainingMs / 1000));
      t.endsAt = null;
      t.status = 'paused';
      save();
      renderTimerAll(now);
      announce(tr('timer.pausedAnnounce', { time: formatTime(t.remainingSec) }));
      trackTimerAction('pause', elapsed);
      return;
    }

    const fallbackDur = Math.max(1, t.durationSec || phaseDurationFor(state, t.phase));
    let remaining = clampInt(t.remainingSec, 1, fallbackDur, fallbackDur);
    if (!remaining || remaining < 1) remaining = fallbackDur;
    const elapsedBeforeRun = Math.max(0, fallbackDur - remaining);
    SoundEngine.activate();
    requestNotifyPermission();
    t.durationSec = fallbackDur;
    t.remainingSec = remaining;
    t.endsAt = now + remaining * 1000;
    t.status = 'running';
    save();
    renderTimerAll(now);
    scheduleEnd();
    announce(tr(t.phase === 'focus' ? 'timer.focusStartedAnnounce' : 'timer.breakStartedAnnounce', { time: formatTime(remaining) }));
    trackTimerAction('start', elapsedBeforeRun);
  }

  function switchMode(mode) {
    if (mode !== 'flow' && mode !== 'custom' && !PRESETS[mode]) return;
    if (state.mode === mode) {
      renderModePills();
      return;
    }
    clearEndTimer();
    state.mode = mode;
    state.sprintCycle = 0;
    state.timer = makeIdleTimer(state);
    save();
    renderModePills();
    renderTimerAll();
    const label = mode === 'flow' ? tr('mode.flow') : (mode === 'custom' ? tr('mode.custom') : tr('preset.' + mode));
    showToast(tr('mode.selectedToast', { label: label }));
    announce(tr('mode.selectedAnnounce', { label: label, detail: mode === 'flow' ? tr('mode.flowReady') : tr('mode.intervalReady', { time: formatTime(state.timer.durationSec) }) }));
  }

  function toggleMute() {
    state.sound.muted = !state.sound.muted;
    SoundEngine.setMuted(state.sound.muted);
    if (state.sound.muted) SoundEngine.unlock();
    else SoundEngine.activate();
    renderMuteButton();
    save();
    showToast(tr(state.sound.muted ? 'audio.muted' : 'audio.unmuted'));
    announce(tr(state.sound.muted ? 'audio.muted' : 'audio.unmuted'));
  }

  /* ── Tasks & parking lot actions ───────────────────────── */

  function focusTaskControl(id, action) {
    const items = els.taskList.querySelectorAll('.task-item');
    for (let i = 0; i < items.length; i += 1) {
      if (items[i].dataset.id === id) {
        const target = items[i].querySelector('[data-action="' + action + '"]');
        if (target) target.focus();
        return;
      }
    }
  }

  function addTaskFromForm() {
    const title = els.taskInput.value.trim();
    if (!title) {
      els.taskInput.focus();
      showToast(tr('task.typeFirst'));
      return;
    }
    const estimate = clampInt(els.taskEstimate.value, 1, 20, 3);
    const category = els.taskCategory ? normalizeCategoryLabel(els.taskCategory.value) : '';
    state.tasks.push({
      id: uid('t'),
      title: title.slice(0, 100),
      estimate: estimate,
      category: category,
      done: false,
      sprints: 0,
      overtimeMin: 0,
      createdAt: Date.now()
    });
    ensureActive(state);
    save();
    renderTasks();
    renderNowTask();
    els.taskInput.value = '';
    els.taskInput.focus();
    els.taskList.scrollTop = els.taskList.scrollHeight;
  }

  function handleTaskAction(event) {
    const btn = event.target && event.target.closest ? event.target.closest('[data-action]') : null;
    if (!btn || !els.taskList.contains(btn)) return;
    const item = btn.closest('.task-item');
    if (!item) return;
    const id = item.dataset.id;
    const index = state.tasks.findIndex(function (t) { return t.id === id; });
    if (index === -1) return;
    const action = btn.dataset.action;
    const viaKeyboard = event.detail === 0;

    if (action === 'toggle-done') {
      const task = state.tasks[index];
      task.done = !task.done;
      ensureActive(state);
      save();
      renderTasks();
      renderNowTask();
      if (viaKeyboard) focusTaskControl(id, 'toggle-done');
      showToast(tr(task.done ? 'task.completedToast' : 'task.reopenedToast'));
      return;
    }

    if (action === 'set-active') {
      const task = state.tasks[index];
      if (task.done) {
        showToast(tr('task.reopenBeforeActive'));
        return;
      }
      if (state.activeTaskId !== task.id) {
        state.activeTaskId = task.id;
        save();
        renderTasks();
        renderNowTask();
        if (viaKeyboard) focusTaskControl(id, 'set-active');
      }
      return;
    }

    if (action === 'remove') {
      const wasActive = state.activeTaskId === id;
      state.tasks.splice(index, 1);
      ensureActive(state);
      save();
      renderTasks();
      renderNowTask();
      if (viaKeyboard) {
        const items = els.taskList.querySelectorAll('.task-item');
        if (items.length) {
          const nextBtn = items[Math.min(index, items.length - 1)].querySelector('.task-check');
          if (nextBtn) nextBtn.focus();
        } else {
          els.taskInput.focus();
        }
      }
      if (wasActive) showToast(tr('task.activeRemoved'));
    }
  }

  function addNoteFromForm() {
    const text = els.noteInput.value.trim();
    if (!text) {
      els.noteInput.focus();
      showToast(tr('note.typeFirst'));
      return;
    }
    state.notes.push({ id: uid('n'), text: text.slice(0, 240), createdAt: Date.now() });
    save();
    renderNotes();
    els.noteInput.value = '';
    els.noteInput.focus();
    els.noteList.scrollTop = els.noteList.scrollHeight;
  }

  function handleNoteAction(event) {
    const btn = event.target && event.target.closest ? event.target.closest('[data-action="remove-note"]') : null;
    if (!btn || !els.noteList.contains(btn)) return;
    const item = btn.closest('.note-item');
    if (!item) return;
    const id = item.dataset.id;
    const index = state.notes.findIndex(function (n) { return n.id === id; });
    if (index === -1) return;
    state.notes.splice(index, 1);
    save();
    renderNotes();
    if (event.detail === 0) els.noteInput.focus();
  }

  /* ── Routine templates & JSON backup ───────────────────── */

  function showDialog(dialog, fallbackFocus) {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    if (fallbackFocus) {
      try {
        fallbackFocus.focus();
        if (typeof fallbackFocus.select === 'function') fallbackFocus.select();
      } catch (error) { /* ignore */ }
    }
  }

  function hideDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
  }

  function renderTemplateList() {
    if (!els.templateList) return;
    els.templateList.textContent = '';
    els.templateCount.textContent = tr(state.templates.length === 1 ? 'template.count.one' : 'template.count.other', { n: state.templates.length });
    if (!state.templates.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      const strong = document.createElement('strong');
      strong.textContent = tr('template.emptyTitle');
      empty.appendChild(strong);
      empty.appendChild(document.createTextNode(tr('template.emptyBody')));
      els.templateList.appendChild(empty);
      return;
    }
    state.templates.forEach(function (tpl) {
      const item = document.createElement('article');
      item.className = 'template-item';
      item.dataset.id = tpl.id;
      const head = document.createElement('div');
      head.className = 'template-item-head';
      const info = document.createElement('div');
      info.className = 'template-info';
      const name = document.createElement('h3');
      name.textContent = tpl.name;
      const meta = document.createElement('p');
      meta.className = 'template-meta';
      let totalSprints = 0;
      tpl.tasks.forEach(function (task) { totalSprints += task.estimate || 0; });
      meta.textContent = tr('template.meta', { tasks: tpl.tasks.length, taskWord: word('word.task', tpl.tasks.length), sprints: totalSprints, sprintWord: word('word.sprint', totalSprints) });
      info.appendChild(name);
      info.appendChild(meta);
      const actions = document.createElement('div');
      actions.className = 'template-item-actions';
      const load = document.createElement('button');
      load.type = 'button';
      load.className = 'btn btn-small btn-outline';
      load.dataset.templateAction = 'load';
      load.textContent = tr('template.load');
      load.title = tr('template.loadTitle');
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn-small btn-ghost';
      del.dataset.templateAction = 'delete';
      del.textContent = tr('template.delete');
      del.setAttribute('aria-label', tr('template.deleteAria', { name: tpl.name }));
      actions.appendChild(load);
      actions.appendChild(del);
      head.appendChild(info);
      head.appendChild(actions);
      item.appendChild(head);
      const list = document.createElement('ul');
      list.className = 'template-tasks';
      tpl.tasks.forEach(function (task) {
        const li = document.createElement('li');
        const titleSpan = document.createElement('span');
        titleSpan.className = 'template-task-title';
        titleSpan.textContent = task.title;
        li.appendChild(titleSpan);
        const category = normalizeCategoryLabel(task.category);
        if (category) {
          const catSpan = document.createElement('span');
          catSpan.className = 'task-cat';
          const dot = document.createElement('span');
          dot.className = 'cat-dot';
          dot.style.background = categoryColor(category);
          dot.setAttribute('aria-hidden', 'true');
          catSpan.appendChild(dot);
          catSpan.appendChild(document.createTextNode(categoryDisplayName(category)));
          li.appendChild(catSpan);
        }
        const est = document.createElement('span');
        est.className = 'template-est';
        est.textContent = task.estimate + ' ' + word('word.sprint', task.estimate);
        li.appendChild(est);
        list.appendChild(li);
      });
      item.appendChild(list);
      els.templateList.appendChild(item);
    });
  }

  function openTemplatesDialog() {
    if (!els.templatesDialog) return;
    renderTemplateList();
    showDialog(els.templatesDialog, null);
    try { els.templatesDialog.querySelector('button').focus(); } catch (error) { /* ignore */ }
  }

  function closeTemplatesDialog() {
    hideDialog(els.templatesDialog);
  }

  function loadTemplate(id) {
    const tpl = state.templates.find(function (item) { return item.id === id; });
    if (!tpl) return;
    state.tasks = tpl.tasks.map(function (task) {
      return {
        id: uid('t'),
        title: task.title,
        estimate: task.estimate,
        category: normalizeCategoryLabel(task.category),
        done: false,
        sprints: 0,
        overtimeMin: 0,
        createdAt: Date.now()
      };
    });
    state.activeTaskId = null;
    ensureActive(state);
    save();
    renderTasks();
    renderNowTask();
    closeTemplatesDialog();
    showToast(tr('template.loadedToast', { n: tpl.tasks.length, taskWord: word('word.task', tpl.tasks.length) }));
    announce(tr('template.loadedAnnounce', { name: tpl.name, n: tpl.tasks.length }));
  }

  function deleteTemplate(id) {
    const index = state.templates.findIndex(function (item) { return item.id === id; });
    if (index === -1) return;
    const name = state.templates[index].name;
    let confirmed = false;
    try { confirmed = window.confirm(tr('template.deleteConfirm', { name: name })); } catch (error) { confirmed = false; }
    if (!confirmed) return;
    state.templates.splice(index, 1);
    save();
    renderTemplateList();
    showToast(tr('template.deletedToast', { name: name }));
  }

  function openSaveTemplateDialog() {
    if (!state.tasks.length) {
      showToast(tr('template.needTasksSave'));
      return;
    }
    if (!els.saveTemplateDialog) return;
    els.templateNameInput.value = '';
    els.templateNameInput.setCustomValidity('');
    showDialog(els.saveTemplateDialog, els.templateNameInput);
  }

  function closeSaveTemplateDialog() {
    hideDialog(els.saveTemplateDialog);
  }

  function saveTemplateFromForm() {
    if (!state.tasks.length) {
      showToast(tr('template.needTasks'));
      closeSaveTemplateDialog();
      return;
    }
    const name = els.templateNameInput.value.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!name) {
      els.templateNameInput.setCustomValidity(tr('template.nameRequired'));
      try { els.templateNameInput.reportValidity(); } catch (error) { els.templateNameInput.focus(); }
      return;
    }
    const snapshot = state.tasks.map(function (task) {
      return { title: task.title, estimate: task.estimate, category: normalizeCategoryLabel(task.category) };
    });
    const existing = state.templates.find(function (tpl) { return tpl.name.toLowerCase() === name.toLowerCase(); });
    if (existing) {
      existing.tasks = snapshot;
      existing.createdAt = Date.now();
      showToast(tr('template.updatedToast', { name: existing.name }));
    } else {
      state.templates.push({ id: uid('r'), name: name, tasks: snapshot, createdAt: Date.now() });
      showToast(tr('template.savedToast', { name: name, n: snapshot.length, taskWord: word('word.task', snapshot.length) }));
    }
    save();
    closeSaveTemplateDialog();
    els.saveTemplateBtn.focus();
  }

  function buildBackup() {
    const snapshot = JSON.parse(JSON.stringify(state));
    snapshot.timer = makeIdleTimer(state);
    return {
      app: 'VeloFocus',
      kind: 'velofocus-backup',
      version: STORAGE_VERSION,
      exportedAt: new Date().toISOString(),
      data: snapshot
    };
  }

  function backupSummary() {
    const days = Object.keys(state.stats).length;
    return tr('backup.summary', {
      tasks: state.tasks.length, taskWord: word('word.task', state.tasks.length),
      templates: state.templates.length, templateWord: word('word.template', state.templates.length),
      days: days, dayWord: word('word.day', days)
    });
  }

  function exportBackup() {
    try {
      const payload = buildBackup();
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'velofocus-backup-' + todayKey() + '.json';
      link.rel = 'noopener';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      window.setTimeout(function () {
        try { URL.revokeObjectURL(url); } catch (error) { /* ignore */ }
        if (link.parentNode) link.parentNode.removeChild(link);
      }, 1200);
      showToast(tr('backup.exportedToast', { summary: backupSummary() }));
    } catch (error) {
      showToast(tr('backup.failed'));
    }
  }

  function applyBackup(parsed) {
    let data = null;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      if (parsed.kind === 'velofocus-backup' && parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)) data = parsed.data;
      else if (parsed.app === 'VeloFocus' && parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)) data = parsed.data;
      else if ('version' in parsed || Array.isArray(parsed.tasks) || parsed.stats || Array.isArray(parsed.templates)) data = parsed;
    }
    if (!data) throw new Error('Unsupported backup file');
    const known = ['version', 'mode', 'custom', 'goalMin', 'sound', 'tasks', 'templates', 'notes', 'stats', 'activeTaskId', 'sprintCycle', 'autoStartBreaks'];
    const hasKnown = known.some(function (key) { return Object.prototype.hasOwnProperty.call(data, key); });
    if (!hasKnown) throw new Error('Not a VeloFocus backup');

    const raw = Object.assign({}, data, { version: STORAGE_VERSION, timer: null });
    const next = normalizeState(raw);
    next.timer = makeIdleTimer(next);
    ensureActive(next);

    clearEndTimer();
    SoundEngine.shutdown();
    state = next;
    SoundEngine.initMix(state.sound, state.sound.muted);
    SoundEngine.setMuted(state.sound.muted);
    save();
    closeSettingsDialog();
    lastClockSeconds = null;
    lastTitle = '';
    lastIcon = '';
    lastShortcut = '';
    lastResetKey = '';
    lastFinishText = '';
    renderModePills();
    renderSoundControls();
    renderMuteButton();
    renderTasks();
    renderNotes();
    renderNowTask();
    renderStats();
    renderTimerAll();
    syncZenUI();
    showToast(tr('backup.restoredToast', { summary: backupSummary() }));
    announce(tr('backup.restoredAnnounce'));
  }

  function readBackupFile(file) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showToast(tr('backup.tooLarge'));
      return;
    }
    const reader = new FileReader();
    reader.onload = function () {
      try {
        applyBackup(JSON.parse(String(reader.result || '')));
      } catch (error) {
        showToast(tr('backup.importFailed'));
      }
      try { els.importBackupInput.value = ''; } catch (error) { /* ignore */ }
    };
    reader.onerror = function () {
      showToast(tr('backup.readFailed'));
      try { els.importBackupInput.value = ''; } catch (error) { /* ignore */ }
    };
    reader.readAsText(file);
  }

  /* ── Settings dialog ───────────────────────────────────── */

  function openSettingsDialog() {
    if (!els.dialog) return;
    els.focusMinInput.value = String(state.custom.focusMin);
    els.shortBreakInput.value = String(state.custom.shortBreakMin);
    els.longBreakInput.value = String(state.custom.longBreakMin);
    els.goalInput.value = String(state.goalMin);
    els.autoStartInput.checked = !!state.autoStartBreaks;
    [els.focusMinInput, els.shortBreakInput, els.longBreakInput, els.goalInput].forEach(function (input) {
      input.setCustomValidity('');
    });
    if (typeof els.dialog.showModal === 'function') {
      if (!els.dialog.open) els.dialog.showModal();
    } else {
      els.dialog.setAttribute('open', '');
    }
    try {
      els.focusMinInput.focus();
      els.focusMinInput.select();
    } catch (error) { /* ignore */ }
  }

  function closeSettingsDialog() {
    if (!els.dialog) return;
    [els.focusMinInput, els.shortBreakInput, els.longBreakInput, els.goalInput].forEach(function (input) {
      input.setCustomValidity('');
    });
    if (typeof els.dialog.close === 'function' && els.dialog.open) els.dialog.close();
    else els.dialog.removeAttribute('open');
  }

  function readSettingsField(input, label, min, max, unit) {
    input.setCustomValidity('');
    const raw = input.value.trim();
    const num = raw === '' ? NaN : Number(raw);
    if (!isFinite(num) || num < min || num > max) {
      input.setCustomValidity(tr('settings.invalid', { label: label, min: min, max: max, unit: unit }));
      try { input.reportValidity(); } catch (error) { input.focus(); }
      return null;
    }
    return Math.round(num);
  }

  function saveSettingsFromForm() {
    const unit = tr('settings.unitMinutes');
    const focusMin = readSettingsField(els.focusMinInput, tr('settings.labelFocus'), 1, 180, unit);
    if (focusMin === null) return;
    const shortBreakMin = readSettingsField(els.shortBreakInput, tr('settings.labelShortBreak'), 1, 60, unit);
    if (shortBreakMin === null) return;
    const longBreakMin = readSettingsField(els.longBreakInput, tr('settings.labelLongBreak'), 1, 90, unit);
    if (longBreakMin === null) return;
    const goalMin = readSettingsField(els.goalInput, tr('settings.labelGoal'), 5, 720, unit);
    if (goalMin === null) return;

    state.custom = { focusMin: focusMin, shortBreakMin: shortBreakMin, longBreakMin: longBreakMin };
    state.goalMin = goalMin;
    state.autoStartBreaks = !!els.autoStartInput.checked;

    if (state.mode === 'custom') {
      clearEndTimer();
      state.timer = makeIdleTimer(state);
    }

    save();
    closeSettingsDialog();
    renderModePills();
    renderStats();
    renderTimerAll();
    showToast(tr('settings.savedToast'));
    announce(tr('settings.savedToast'));
  }

  function resetAllData() {
    let confirmed = false;
    try {
      confirmed = window.confirm(tr('settings.resetConfirm'));
    } catch (error) {
      confirmed = false;
    }
    if (!confirmed) return;

    clearEndTimer();
    SoundEngine.shutdown();
    state = defaultState();
    state.timer = makeIdleTimer(state);
    ensureActive(state);
    SoundEngine.initMix(state.sound, state.sound.muted);
    try { window.localStorage.removeItem(STORAGE_KEY); } catch (error) { /* ignore */ }
    save();
    closeSettingsDialog();
    closeTemplatesDialog();
    closeSaveTemplateDialog();
    setZenMode(false);
    lastClockSeconds = null;
    lastTitle = '';
    lastIcon = '';
    lastShortcut = '';
    lastResetKey = '';
    lastFinishText = '';
    renderModePills();
    renderSoundControls();
    renderMuteButton();
    renderTasks();
    renderNotes();
    renderNowTask();
    renderStats();
    renderTimerAll();
    showToast(tr('settings.resetToast'));
    announce(tr('settings.resetAnnounce'));
  }

  /* ── Events & init ─────────────────────────────────────── */

  function handleKeydown(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape' && zenOpen) {
      event.preventDefault();
      setZenMode(false);
      return;
    }
    if ((els.dialog && els.dialog.open) || (els.templatesDialog && els.templatesDialog.open) || (els.saveTemplateDialog && els.saveTemplateDialog.open)) return;
    const target = event.target || {};
    const tag = (target.tagName || '').toLowerCase();
    const key = event.key;
    const isSpace = key === ' ' || key === 'Spacebar' || event.code === 'Space';
    const isR = key === 'r' || key === 'R';
    const isM = key === 'm' || key === 'M';
    if (!isSpace && !isR && !isM) return;
    if (event.repeat) return;

    const isInput = tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable === true;

    if (isSpace) {
      if (isInput) {
        const type = String(target.type || 'text').toLowerCase();
        const isTextEntry = tag === 'textarea' || target.isContentEditable === true || (tag === 'input' && (type === 'text' || type === 'search' || type === 'url' || type === 'tel' || type === 'email'));
        if (isTextEntry && !target.isContentEditable && target.value === '' && (target === els.taskInput || target === els.noteInput)) {
          event.preventDefault();
          toggleTimer();
        }
        return;
      }
      if (tag === 'button' || tag === 'a' || tag === 'summary' || (target.getAttribute && target.getAttribute('role') === 'button')) return;
      event.preventDefault();
      toggleTimer();
      return;
    }

    if (isInput) return;
    if (isR) {
      event.preventDefault();
      resetTimer();
      return;
    }
    if (isM) {
      event.preventDefault();
      toggleMute();
    }
  }

  function bindEvents() {
    const openBtn = $('openSettings');
    if (openBtn) openBtn.addEventListener('click', openSettingsDialog);
    document.querySelectorAll('.mode-pill').forEach(function (btn) {
      btn.addEventListener('click', function () { switchMode(btn.dataset.mode); });
    });

    els.startPauseBtn.addEventListener('click', toggleTimer);
    els.resetBtn.addEventListener('click', resetTimer);
    els.muteBtn.addEventListener('click', toggleMute);
    els.exportCsvBtn.addEventListener('click', exportCsv);
    if (els.overtimeBtn) els.overtimeBtn.addEventListener('click', handleOvertimeBtn);

    if (els.zenToggleBtn) els.zenToggleBtn.addEventListener('click', function () { setZenMode(!zenOpen); });
    if (els.zenExitBtn) els.zenExitBtn.addEventListener('click', function () { setZenMode(false); });
    if (els.zenMuteBtn) els.zenMuteBtn.addEventListener('click', toggleMute);
    if (els.zenTimeBtn) els.zenTimeBtn.addEventListener('click', toggleTimer);

    if (els.exportBackupBtn) els.exportBackupBtn.addEventListener('click', exportBackup);
    if (els.importBackupBtn) els.importBackupBtn.addEventListener('click', function () {
      if (!els.importBackupInput) return;
      els.importBackupInput.value = '';
      els.importBackupInput.click();
    });
    if (els.importBackupInput) els.importBackupInput.addEventListener('change', function () {
      const file = els.importBackupInput.files && els.importBackupInput.files[0];
      if (file) readBackupFile(file);
    });

    if (els.saveTemplateBtn) els.saveTemplateBtn.addEventListener('click', openSaveTemplateDialog);
    if (els.loadTemplateBtn) els.loadTemplateBtn.addEventListener('click', openTemplatesDialog);
    if (els.closeTemplates) els.closeTemplates.addEventListener('click', closeTemplatesDialog);
    if (els.templatesDoneBtn) els.templatesDoneBtn.addEventListener('click', closeTemplatesDialog);
    if (els.templatesDialog) els.templatesDialog.addEventListener('click', function (event) {
      if (event.target !== els.templatesDialog) return;
      const rect = els.templatesDialog.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) closeTemplatesDialog();
    });
    if (els.templateList) els.templateList.addEventListener('click', function (event) {
      const btn = event.target && event.target.closest ? event.target.closest('[data-template-action]') : null;
      if (!btn) return;
      const item = btn.closest('.template-item');
      if (!item) return;
      if (btn.dataset.templateAction === 'load') loadTemplate(item.dataset.id);
      else if (btn.dataset.templateAction === 'delete') deleteTemplate(item.dataset.id);
    });
    if (els.cancelSaveTemplate) els.cancelSaveTemplate.addEventListener('click', closeSaveTemplateDialog);
    if (els.cancelSaveTemplateBtn) els.cancelSaveTemplateBtn.addEventListener('click', closeSaveTemplateDialog);
    if (els.templateNameInput) els.templateNameInput.addEventListener('input', function () { els.templateNameInput.setCustomValidity(''); });
    if (els.saveTemplateForm) els.saveTemplateForm.addEventListener('submit', function (event) {
      event.preventDefault();
      saveTemplateFromForm();
    });
    if (els.saveTemplateDialog) els.saveTemplateDialog.addEventListener('click', function (event) {
      if (event.target !== els.saveTemplateDialog) return;
      const rect = els.saveTemplateDialog.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) closeSaveTemplateDialog();
    });

    els.closeSettings.addEventListener('click', closeSettingsDialog);
    els.settingsForm.addEventListener('submit', function (event) {
      event.preventDefault();
      saveSettingsFromForm();
    });
    els.resetDataBtn.addEventListener('click', resetAllData);
    els.dialog.addEventListener('click', function (event) {
      if (event.target !== els.dialog) return;
      const rect = els.dialog.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) closeSettingsDialog();
    });

    [els.focusMinInput, els.shortBreakInput, els.longBreakInput, els.goalInput].forEach(function (input) {
      input.addEventListener('input', function () { input.setCustomValidity(''); });
    });

    [
      ['brown', els.brownRange, els.brownOut],
      ['rain', els.rainRange, els.rainOut],
      ['chime', els.chimeRange, els.chimeOut]
    ].forEach(function (pair) {
      const name = pair[0];
      const range = pair[1];
      const out = pair[2];
      range.addEventListener('input', function () {
        const value = clampInt(range.value, 0, 100, 0);
        state.sound[name] = value;
        range.style.setProperty('--fill', value + '%');
        range.setAttribute('aria-valuetext', tr('percent', { value: value }));
        out.textContent = value + '%';
        SoundEngine.setVolume(name, value);
        if (name === 'brown' || name === 'rain') SoundEngine.activate();
        else SoundEngine.unlock();
        save();
      });
    });
    els.chimeRange.addEventListener('change', function () {
      if (!state.sound.muted && state.sound.chime > 0) SoundEngine.playChime();
    });

    els.taskForm.addEventListener('submit', function (event) {
      event.preventDefault();
      addTaskFromForm();
    });
    els.taskList.addEventListener('click', handleTaskAction);
    els.noteForm.addEventListener('submit', function (event) {
      event.preventDefault();
      addNoteFromForm();
    });
    els.noteList.addEventListener('click', handleNoteAction);

    document.addEventListener('keydown', handleKeydown);

    // Pointer clicks release focus so Space can always control the timer afterwards.
    document.addEventListener('click', function (event) {
      if (event.detail > 0) {
        const btn = event.target && event.target.closest ? event.target.closest('button') : null;
        if (btn) btn.blur();
      }
    }, true);

    // Prepare audio on the first gesture so the completion chime can play later.
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (evt) {
      document.addEventListener(evt, function () { SoundEngine.unlock(); }, { once: true, passive: true });
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        syncWakeLock();
        return;
      }
      tick(false);
      if (state.timer.status === 'running' && state.mode !== 'flow') scheduleEnd();
      syncWakeLock();
    });
    window.addEventListener('pageshow', function () {
      tick(false);
      if (state.timer.status === 'running' && state.mode !== 'flow') scheduleEnd();
      syncWakeLock();
    });
    window.addEventListener('pagehide', function () {
      if (state && state.timer && state.timer.status === 'running' && state.mode !== 'flow') save();
      releaseWakeLock();
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    let swUrl = './sw.js';
    try {
      const manifestLink = document.querySelector('link[rel="manifest"]');
      const appScript = document.querySelector('script[src$="app.js"]');
      if (manifestLink && manifestLink.href) swUrl = new URL('sw.js', manifestLink.href).href;
      else if (appScript && appScript.src) swUrl = new URL('sw.js', appScript.src).href;
    } catch (error) {
      return;
    }
    function startRegistration() {
      navigator.serviceWorker.register(swUrl).catch(function () { /* offline support is optional */ });
    }
    if (document.readyState === 'complete') startRegistration();
    else window.addEventListener('load', startRegistration, { once: true });
  }

  function init() {
    cacheEls();
    state = loadState();
    registerServiceWorker();
    SoundEngine.initMix(state.sound, state.sound.muted);
    bindEvents();

    lastClockSeconds = null;
    lastTitle = '';
    lastIcon = '';
    lastShortcut = '';
    lastResetKey = '';
    lastFinishText = '';

    renderModePills();
    renderSoundControls();
    renderMuteButton();
    renderTasks();
    renderNotes();
    renderNowTask();
    renderStats();
    renderTimerAll();
    save();

    tick(true);
    if (state.timer.status === 'running' && state.mode !== 'flow') scheduleEnd();
    tickerId = window.setInterval(function () { tick(false); }, 250);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
