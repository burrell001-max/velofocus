/* Velofocus — vanilla JS focus timer. No dependencies, no build step. */
(() => {
  'use strict';

  /* ── Small utilities ─────────────────────────────────────── */

  const $ = (selector, root = document) => root.querySelector(selector);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const toInt = (value, fallback) => {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const pad2 = (value) => String(value).padStart(2, '0');
  const uid = () => {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  };

  const MINUTE = 60000;
  const RING_RADIUS = 140;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
  const STORAGE = {
    state: 'velofocus.state.v1',
    theme: 'velofocus.theme.v1'
  };

  function readJSON(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  /* ── Mode definitions and stored data ────────────────────── */

  const MODES = {
    sprint: { id: 'sprint', name: 'Sprint', focusMin: 25, breakMin: 5, flow: false, note: 'Classic Pomodoro rhythm' },
    deep: { id: 'deep', name: 'Deep Work', focusMin: 50, breakMin: 10, flow: false, note: 'A longer runway for complex work' },
    micro: { id: 'micro', name: 'Micro', focusMin: 15, breakMin: 5, flow: false, note: 'A small start for busy or low-energy days' },
    flow: { id: 'flow', name: 'Flow', focusMin: 0, breakMin: 0, flow: true, note: 'Count up with no deadline. Log when you stop.' },
    custom: { id: 'custom', name: 'Custom', focusMin: 45, breakMin: 10, flow: false, note: 'Your own focus and break lengths' }
  };
  const MODE_ORDER = ['sprint', 'deep', 'micro', 'flow', 'custom'];

  function loadData() {
    const parsed = readJSON(STORAGE.state, {});
    const source = parsed && typeof parsed === 'object' ? parsed : {};
    const next = {
      mode: 'sprint',
      custom: { focusMin: 45, breakMin: 10 },
      tasks: [],
      activeTaskId: null,
      notes: [],
      sound: { brown: 0, rain: 0, chime: 65, muted: false },
      stats: {},
      goal: 90
    };

    if (typeof source.mode === 'string' && MODES[source.mode]) next.mode = source.mode;

    if (source.custom && typeof source.custom === 'object') {
      next.custom.focusMin = clamp(toInt(source.custom.focusMin, 45), 1, 180);
      next.custom.breakMin = clamp(toInt(source.custom.breakMin, 10), 1, 60);
    }

    if (source.sound && typeof source.sound === 'object') {
      next.sound.brown = clamp(toInt(source.sound.brown, 0), 0, 100);
      next.sound.rain = clamp(toInt(source.sound.rain, 0), 0, 100);
      next.sound.chime = clamp(toInt(source.sound.chime, 65), 0, 100);
      next.sound.muted = Boolean(source.sound.muted);
    }

    if (Array.isArray(source.tasks)) {
      const seenIds = new Set();
      source.tasks.slice(0, 200).forEach((task) => {
        if (!task || typeof task !== 'object') return;
        const title = typeof task.title === 'string' ? task.title.trim().slice(0, 60) : '';
        if (!title) return;
        let id = typeof task.id === 'string' && task.id ? task.id : uid();
        if (seenIds.has(id)) id = uid();
        seenIds.add(id);
        next.tasks.push({
          id,
          title,
          estimate: clamp(toInt(task.estimate, 1), 1, 12),
          completed: clamp(toInt(task.completed, 0), 0, 999),
          createdAt: typeof task.createdAt === 'number' ? task.createdAt : Date.now()
        });
      });
    }

    if (typeof source.activeTaskId === 'string' && next.tasks.some((task) => task.id === source.activeTaskId)) {
      next.activeTaskId = source.activeTaskId;
    } else if (next.tasks.length) {
      next.activeTaskId = next.tasks[0].id;
    }

    if (Array.isArray(source.notes)) {
      source.notes.slice(0, 300).forEach((note) => {
        if (!note || typeof note !== 'object') return;
        const text = typeof note.text === 'string' ? note.text.trim().slice(0, 160) : '';
        if (!text) return;
        next.notes.push({
          id: typeof note.id === 'string' && note.id ? note.id : uid(),
          text,
          createdAt: typeof note.createdAt === 'number' ? note.createdAt : Date.now()
        });
      });
    }

    if (source.stats && typeof source.stats === 'object') {
      Object.entries(source.stats).forEach(([key, value]) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !value || typeof value !== 'object') return;
        const minutes = Math.max(0, toInt(value.minutes, 0));
        const sessions = Math.max(0, toInt(value.sessions, 0));
        if (minutes > 0 || sessions > 0) next.stats[key] = { minutes, sessions };
      });
    }

    next.goal = clamp(toInt(source.goal, 90), 15, 480);
    return next;
  }

  const data = loadData();

  function saveData() {
    writeJSON(STORAGE.state, data);
  }

  function localDateKey(date = new Date()) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  /* ── DOM references ──────────────────────────────────────── */

  const el = {
    html: document.documentElement,
    metaTheme: $('#metaThemeColor'),
    muteBtn: $('#muteBtn'),
    muteLabel: $('#muteLabel'),
    muteIconOn: $('#muteIconOn'),
    muteIconOff: $('#muteIconOff'),
    themeToggle: $('#themeToggle'),
    modePills: $('#modePills'),
    modeNote: $('#modeNote'),
    customEditor: $('#customEditor'),
    customFocus: $('#customFocus'),
    customBreak: $('#customBreak'),
    customError: $('#customError'),
    timerCard: $('#timer'),
    phaseChip: $('#phaseChip'),
    phaseLabel: $('#phaseLabel'),
    modeReadout: $('#modeReadout'),
    ringProgress: $('#ringProgress'),
    timeDisplay: $('#timeDisplay'),
    timeSub: $('#timeSub'),
    startBtn: $('#startBtn'),
    resetBtn: $('#resetBtn'),
    skipBtn: $('#skipBtn'),
    finishBtn: $('#finishBtn'),
    nowTaskTitle: $('#nowTaskTitle'),
    taskForm: $('#taskForm'),
    taskInput: $('#taskInput'),
    taskEstimate: $('#taskEstimate'),
    taskList: $('#taskList'),
    taskCount: $('#taskCount'),
    taskEmpty: $('#taskEmpty'),
    noteForm: $('#noteForm'),
    noteInput: $('#noteInput'),
    noteList: $('#noteList'),
    noteCount: $('#noteCount'),
    noteEmpty: $('#noteEmpty'),
    soundPanel: $('#soundPanel'),
    soundEq: $('#soundEq'),
    soundNote: $('#soundNote'),
    brownVol: $('#brownVol'),
    rainVol: $('#rainVol'),
    chimeVol: $('#chimeVol'),
    brownVal: $('#brownVal'),
    rainVal: $('#rainVal'),
    chimeVal: $('#chimeVal'),
    testChimeBtn: $('#testChimeBtn'),
    todayMin: $('#todayMin'),
    goalInput: $('#goalInput'),
    goalTrack: $('#goalTrack'),
    goalFill: $('#goalFill'),
    goalCaption: $('#goalCaption'),
    chartWrap: $('#chartWrap'),
    weekTotal: $('#weekTotal'),
    csvBtn: $('#csvBtn'),
    toast: $('#toast'),
    srAnnounce: $('#srAnnounce')
  };

  const ICON = {
    play: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.3v13.4L19 12 8 5.3Z" fill="currentColor"/></svg>',
    pause: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/></svg>',
    trash: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5"/></svg>'
  };

  /* ── Toast, announcements and theme ──────────────────────── */

  let toastTimer = 0;

  function toast(message, duration = 3400) {
    if (!message) return;
    el.toast.textContent = message;
    el.toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.toast.classList.remove('is-visible'), duration);
  }

  function srAnnounce(message) {
    if (!message) return;
    el.srAnnounce.textContent = '';
    window.setTimeout(() => { el.srAnnounce.textContent = message; }, 30);
  }

  function applyTheme(theme, persist) {
    const next = theme === 'light' ? 'light' : 'dark';
    const isDark = next === 'dark';
    el.html.dataset.theme = next;
    el.html.style.colorScheme = next;
    el.metaTheme.setAttribute('content', isDark ? '#071022' : '#F2EBDD');
    el.themeToggle.setAttribute('aria-checked', String(isDark));
    el.themeToggle.setAttribute('aria-label', 'Dark mode');
    el.themeToggle.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
    if (persist) {
      try { window.localStorage.setItem(STORAGE.theme, next); } catch (error) { /* storage unavailable */ }
    }
  }

  function toggleTheme() {
    const next = el.html.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next, true);
    srAnnounce(next === 'dark' ? 'Dark mode on.' : 'Light mode on.');
  }

  /* ── Web Audio soundscape (all sounds generated in JS) ───── */

  const AudioEngine = (() => {
    const AC = window.AudioContext || window.webkitAudioContext;
    let ctx = null;
    let master = null;
    let brownGain = null;
    let rainGain = null;
    let chimeGain = null;
    let convolver = null;
    let failed = false;

    const supported = () => Boolean(AC) && !failed;

    function buildBrownBuffer(c) {
      const sr = c.sampleRate;
      const mainLen = Math.floor(sr * 8);
      const fadeLen = Math.floor(sr * 0.35);
      const total = mainLen + fadeLen;
      const raw = new Float32Array(total);
      let last = 0;
      for (let i = 0; i < total; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        raw[i] = last;
      }
      let mean = 0;
      for (let i = 0; i < total; i += 1) mean += raw[i];
      mean /= total;
      let peak = 0;
      for (let i = 0; i < total; i += 1) {
        raw[i] -= mean;
        peak = Math.max(peak, Math.abs(raw[i]));
      }
      const scale = 1 / (peak || 1);
      const out = new Float32Array(mainLen);
      for (let i = 0; i < mainLen; i += 1) {
        if (i < fadeLen) {
          const t = i / fadeLen;
          out[i] = (raw[i] * t + raw[mainLen + i] * (1 - t)) * scale;
        } else {
          out[i] = raw[i] * scale;
        }
      }
      const buffer = c.createBuffer(1, mainLen, sr);
      buffer.getChannelData(0).set(out);
      return buffer;
    }

    function buildRainBuffer(c) {
      const sr = c.sampleRate;
      const mainLen = Math.floor(sr * 7);
      const fadeLen = Math.floor(sr * 0.35);
      const total = mainLen + fadeLen;
      const raw = new Float32Array(total);
      let lp1 = 0;
      let lp2 = 0;
      for (let i = 0; i < total; i += 1) {
        const white = Math.random() * 2 - 1;
        lp1 += 0.3 * (white - lp1);
        raw[i] = (white - lp1) * 0.6;
        lp2 += 0.035 * (white - lp2);
        raw[i] += lp2 * 1.7;
      }
      const dropCount = Math.floor((total / sr) * 24);
      for (let k = 0; k < dropCount; k += 1) {
        const start = Math.floor(Math.random() * (total - Math.floor(sr * 0.03)));
        const len = Math.floor(sr * (0.004 + Math.random() * 0.016));
        const freq = 900 + Math.random() * 3200;
        const amp = 0.05 + Math.random() * 0.14;
        for (let j = 0; j < len; j += 1) {
          const env = Math.exp(-j / (len * 0.3));
          raw[start + j] += Math.sin(2 * Math.PI * freq * (j / sr)) * env * amp;
        }
      }
      let peak = 0;
      for (let i = 0; i < total; i += 1) peak = Math.max(peak, Math.abs(raw[i]));
      const scale = 0.85 / (peak || 1);
      const out = new Float32Array(mainLen);
      for (let i = 0; i < mainLen; i += 1) {
        if (i < fadeLen) {
          const t = i / fadeLen;
          out[i] = (raw[i] * t + raw[mainLen + i] * (1 - t)) * scale;
        } else {
          out[i] = raw[i] * scale;
        }
      }
      const buffer = c.createBuffer(1, mainLen, sr);
      buffer.getChannelData(0).set(out);
      return buffer;
    }

    function buildImpulse(c) {
      const len = Math.floor(c.sampleRate * 2.4);
      const buffer = c.createBuffer(2, len, c.sampleRate);
      for (let channel = 0; channel < 2; channel += 1) {
        const samples = buffer.getChannelData(channel);
        for (let i = 0; i < len; i += 1) {
          const t = i / len;
          samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.8);
        }
      }
      return buffer;
    }

    const curve = (value, exponent) => Math.pow(clamp(value, 0, 100) / 100, exponent);

    function applyVolumes(immediate) {
      if (!ctx || !master) return;
      const now = ctx.currentTime;
      const set = (param, value) => {
        if (!param) return;
        if (immediate) {
          param.cancelScheduledValues(now);
          param.setValueAtTime(value, now);
        } else {
          param.setTargetAtTime(value, now, 0.08);
        }
      };
      set(brownGain.gain, curve(data.sound.brown, 1.65) * 0.5);
      set(rainGain.gain, curve(data.sound.rain, 1.65) * 0.44);
      set(chimeGain.gain, curve(data.sound.chime, 1.5) * 0.62);
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(data.sound.muted ? 0 : 1, now, immediate ? 0.001 : 0.025);
    }

    function init() {
      if (ctx || !supported()) return ctx;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = data.sound.muted ? 0 : 1;
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 16;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.006;
        compressor.release.value = 0.25;
        master.connect(compressor);
        compressor.connect(ctx.destination);

        // Brown noise: integrated white noise, low-passed for a warm rumble.
        const brownSource = ctx.createBufferSource();
        brownSource.buffer = buildBrownBuffer(ctx);
        brownSource.loop = true;
        const brownHp = ctx.createBiquadFilter();
        brownHp.type = 'highpass';
        brownHp.frequency.value = 28;
        const brownLp = ctx.createBiquadFilter();
        brownLp.type = 'lowpass';
        brownLp.frequency.value = 760;
        brownLp.Q.value = 0.35;
        brownGain = ctx.createGain();
        brownGain.gain.value = 0;
        brownSource.connect(brownHp);
        brownHp.connect(brownLp);
        brownLp.connect(brownGain);
        brownGain.connect(master);
        brownSource.start(0);

        // Rain: shaped hiss, a quiet body and sparse high droplets, with a slow swell.
        const rainSource = ctx.createBufferSource();
        rainSource.buffer = buildRainBuffer(ctx);
        rainSource.loop = true;
        const rainHp = ctx.createBiquadFilter();
        rainHp.type = 'highpass';
        rainHp.frequency.value = 520;
        rainHp.Q.value = 0.5;
        const rainLp = ctx.createBiquadFilter();
        rainLp.type = 'lowpass';
        rainLp.frequency.value = 6800;
        rainLp.Q.value = 0.4;
        const rainShelf = ctx.createBiquadFilter();
        rainShelf.type = 'highshelf';
        rainShelf.frequency.value = 3200;
        rainShelf.gain.value = -3;
        const rainMod = ctx.createGain();
        rainMod.gain.value = 1;
        rainGain = ctx.createGain();
        rainGain.gain.value = 0;
        rainSource.connect(rainHp);
        rainHp.connect(rainLp);
        rainLp.connect(rainShelf);
        rainShelf.connect(rainMod);
        rainMod.connect(rainGain);
        rainGain.connect(master);
        const swell = ctx.createOscillator();
        swell.frequency.value = 0.085;
        const swellDepth = ctx.createGain();
        swellDepth.gain.value = 0.09;
        swell.connect(swellDepth);
        swellDepth.connect(rainMod.gain);
        swell.start(0);
        rainSource.start(0);

        // Singing bowl bus, with a short synthetic reverb tail.
        chimeGain = ctx.createGain();
        chimeGain.gain.value = 0;
        chimeGain.connect(master);
        convolver = ctx.createConvolver();
        convolver.buffer = buildImpulse(ctx);
        const wet = ctx.createGain();
        wet.gain.value = 0.3;
        const wetLp = ctx.createBiquadFilter();
        wetLp.type = 'lowpass';
        wetLp.frequency.value = 2800;
        convolver.connect(wetLp);
        wetLp.connect(wet);
        wet.connect(chimeGain);

        applyVolumes(true);
      } catch (error) {
        failed = true;
        try { if (ctx && ctx.close) ctx.close(); } catch (closeError) { /* ignore */ }
        ctx = null;
        master = null;
        brownGain = null;
        rainGain = null;
        chimeGain = null;
        convolver = null;
        handleAudioUnsupported();
      }
      return ctx;
    }

    function ensure() {
      if (!supported()) return null;
      const c = init();
      if (c && c.state === 'suspended') {
        try { c.resume().catch(() => {}); } catch (error) { /* ignore */ }
      }
      return c;
    }

    function playChime() {
      if (data.sound.muted || data.sound.chime <= 0) return false;
      const c = ensure();
      if (!c) return false;
      try {
        const t0 = c.currentTime + 0.04;
        const base = 392;
        const partials = [
          { ratio: 1, gain: 0.5, decay: 6.4 },
          { ratio: 1.003, gain: 0.2, decay: 5.8 },
          { ratio: 2.01, gain: 0.14, decay: 4.0 },
          { ratio: 2.71, gain: 0.18, decay: 3.2 },
          { ratio: 4.1, gain: 0.08, decay: 2.1 },
          { ratio: 5.43, gain: 0.05, decay: 1.4 }
        ];
        const bus = c.createGain();
        bus.gain.value = 0.34;
        bus.connect(chimeGain);
        bus.connect(convolver);
        partials.forEach((partial, index) => {
          const osc = c.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = base * partial.ratio;
          const gain = c.createGain();
          const attack = index === 0 ? 0.018 : 0.035;
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, partial.gain), t0 + attack);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + partial.decay);
          osc.connect(gain);
          gain.connect(bus);
          osc.start(t0);
          osc.stop(t0 + attack + partial.decay + 0.05);
        });

        const tapLen = Math.floor(c.sampleRate * 0.06);
        const tapBuffer = c.createBuffer(1, tapLen, c.sampleRate);
        const tapData = tapBuffer.getChannelData(0);
        for (let i = 0; i < tapLen; i += 1) {
          tapData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / tapLen, 3);
        }
        const tap = c.createBufferSource();
        tap.buffer = tapBuffer;
        const tapFilter = c.createBiquadFilter();
        tapFilter.type = 'bandpass';
        tapFilter.frequency.value = base * 3.1;
        tapFilter.Q.value = 0.9;
        const tapGain = c.createGain();
        tapGain.gain.value = 0.07;
        tap.connect(tapFilter);
        tapFilter.connect(tapGain);
        tapGain.connect(bus);
        tap.start(t0);
        return true;
      } catch (error) {
        return false;
      }
    }

    return { supported, ensure, playChime, applyVolumes };
  })();

  /* ── Timer state ─────────────────────────────────────────── */

  const timer = {
    mode: data.mode,
    phase: 'focus',
    running: false,
    remainingMs: 0,
    elapsedMs: 0,
    elapsedBase: 0,
    endAt: 0,
    startAt: 0
  };

  let renderedDay = localDateKey();
  let popTask = null;
  let justAddedTaskId = null;
  let justAddedNoteId = null;
  let lastStartSignature = '';
  let lastTitle = '';
  let notifyPrompted = false;

  function modeDef(id = timer.mode) {
    if (id === 'custom') {
      return {
        id: 'custom',
        name: 'Custom',
        focusMin: clamp(toInt(data.custom.focusMin, 45), 1, 180),
        breakMin: clamp(toInt(data.custom.breakMin, 10), 1, 60),
        flow: false,
        note: MODES.custom.note
      };
    }
    return MODES[id] || MODES.sprint;
  }

  function phaseDurationMs(phase) {
    const mode = modeDef(timer.mode);
    return (phase === 'break' ? mode.breakMin : mode.focusMin) * MINUTE;
  }

  function resetRuntime() {
    const mode = modeDef(timer.mode);
    timer.phase = 'focus';
    timer.running = false;
    timer.endAt = 0;
    timer.startAt = 0;
    timer.elapsedMs = 0;
    timer.elapsedBase = 0;
    timer.remainingMs = mode.flow ? 0 : mode.focusMin * MINUTE;
  }

  /* ── Desktop notifications ───────────────────────────────── */

  function maybeAskNotify() {
    if (notifyPrompted || !('Notification' in window) || Notification.permission !== 'default') return;
    notifyPrompted = true;
    try {
      const request = Notification.requestPermission();
      if (request && typeof request.then === 'function') request.catch(() => {});
    } catch (error) { /* notifications unavailable */ }
  }

  function notify(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const note = new Notification(title, { body, tag: 'velofocus-timer', silent: true });
      note.onclick = () => {
        try { window.focus(); } catch (error) { /* ignore */ }
        note.close();
      };
    } catch (error) { /* some browsers need a service worker; the toast still shows */ }
  }

  /* ── Session logging ─────────────────────────────────────── */

  function logFocusSession(minutes) {
    const key = localDateKey();
    const entry = data.stats[key] || { minutes: 0, sessions: 0 };
    entry.minutes += minutes;
    entry.sessions += 1;
    data.stats[key] = entry;

    const task = activeTask();
    if (task) {
      task.completed = Math.min(999, task.completed + 1);
      popTask = { id: task.id, completed: task.completed };
    }
    saveData();
    renderTasks();
    renderStats();
  }

  /* ── Timer controls ──────────────────────────────────────── */

  function startTimer() {
    if (timer.running) return;
    const mode = modeDef(timer.mode);
    if (!data.sound.muted) AudioEngine.ensure();
    maybeAskNotify();
    const now = Date.now();
    if (mode.flow) {
      timer.elapsedBase = timer.elapsedMs;
      timer.startAt = now;
    } else {
      if (timer.remainingMs <= 0) timer.remainingMs = phaseDurationMs(timer.phase);
      timer.endAt = now + timer.remainingMs;
    }
    timer.running = true;
    renderTimer();
    srAnnounce(timer.phase === 'break' ? 'Break timer started.' : mode.flow ? 'Flow timer started.' : 'Focus timer started.');
  }

  function pauseTimer() {
    if (!timer.running) return;
    const now = Date.now();
    const mode = modeDef(timer.mode);
    if (mode.flow) {
      timer.elapsedMs = timer.elapsedBase + Math.max(0, now - timer.startAt);
      timer.elapsedBase = timer.elapsedMs;
      timer.startAt = 0;
      timer.running = false;
      renderTimer();
      srAnnounce('Flow timer paused.');
      return;
    }
    const remaining = timer.endAt - now;
    timer.running = false;
    timer.endAt = 0;
    if (remaining <= 0) {
      timer.remainingMs = 0;
      finishCountdownPhase(now);
      return;
    }
    timer.remainingMs = remaining;
    renderTimer();
    srAnnounce(timer.phase === 'break' ? 'Break paused.' : 'Focus paused.');
  }

  function toggleTimer() {
    if (timer.running) pauseTimer();
    else startTimer();
  }

  function resetTimer(options = {}) {
    resetRuntime();
    renderTimer();
    if (!options.silent) srAnnounce('Timer reset.');
  }

  function skipPhase() {
    const mode = modeDef(timer.mode);
    if (mode.flow) return;
    timer.running = false;
    timer.endAt = 0;
    timer.startAt = 0;
    if (timer.phase === 'focus') {
      timer.phase = 'break';
      timer.remainingMs = mode.breakMin * MINUTE;
      srAnnounce(`Focus skipped. Break ready for ${mode.breakMin} minutes.`);
    } else {
      timer.phase = 'focus';
      timer.remainingMs = mode.focusMin * MINUTE;
      srAnnounce(`Break skipped. Focus ready for ${mode.focusMin} minutes.`);
    }
    renderTimer();
  }

  function finishFlow() {
    const mode = modeDef(timer.mode);
    if (!mode.flow) return;
    let elapsed = timer.elapsedMs;
    if (timer.running) elapsed = timer.elapsedBase + Math.max(0, Date.now() - timer.startAt);
    if (elapsed < MINUTE) return;
    const minutes = Math.max(1, Math.round(elapsed / MINUTE));
    timer.running = false;
    timer.startAt = 0;
    timer.endAt = 0;
    timer.elapsedMs = 0;
    timer.elapsedBase = 0;
    timer.phase = 'focus';
    logFocusSession(minutes);
    AudioEngine.playChime();
    notify('Flow session logged', `${minutes} min of focused work saved.`);
    toast(`Flow session logged: ${minutes} min.`);
    srAnnounce(`Flow session logged for ${minutes} minutes.`);
    renderTimer();
  }

  function finishCountdownPhase(now) {
    const mode = modeDef(timer.mode);
    if (timer.phase === 'focus') {
      const focusedMinutes = mode.focusMin;
      timer.running = false;
      timer.endAt = 0;
      if (mode.breakMin > 0) {
        timer.phase = 'break';
        timer.remainingMs = mode.breakMin * MINUTE;
        timer.running = true;
        timer.endAt = now + timer.remainingMs;
        logFocusSession(focusedMinutes);
        AudioEngine.playChime();
        notify('Focus session complete', `${focusedMinutes} min logged. Your ${mode.breakMin}-minute break has started.`);
        toast(`Focus logged: ${focusedMinutes} min. Break started.`);
        srAnnounce(`Focus session complete and logged. Break started for ${mode.breakMin} minutes.`);
      } else {
        logFocusSession(focusedMinutes);
        AudioEngine.playChime();
        notify('Focus session complete', `${focusedMinutes} min logged.`);
        toast(`Focus logged: ${focusedMinutes} min.`);
        resetRuntime();
        srAnnounce('Focus session complete and logged.');
      }
    } else {
      timer.phase = 'focus';
      timer.remainingMs = mode.focusMin * MINUTE;
      timer.running = false;
      timer.endAt = 0;
      AudioEngine.playChime();
      notify('Break complete', 'Your next focus block is ready when you are.');
      toast('Break complete. Next focus block is ready.');
      srAnnounce('Break complete. Your next focus block is ready.');
    }
    renderTimer();
  }

  function tick() {
    const now = Date.now();
    if (timer.running) {
      const mode = modeDef(timer.mode);
      if (mode.flow) {
        timer.elapsedMs = timer.elapsedBase + Math.max(0, now - timer.startAt);
        renderTimer();
      } else {
        const remaining = timer.endAt - now;
        if (remaining <= 0) {
          timer.remainingMs = 0;
          finishCountdownPhase(now);
        } else {
          timer.remainingMs = remaining;
          renderTimer();
        }
      }
    }
    const today = localDateKey(new Date(now));
    if (today !== renderedDay) {
      renderedDay = today;
      renderStats();
      renderNotes();
    }
  }

  /* ── Timer rendering ─────────────────────────────────────── */

  const IDLE_TITLE = 'Velofocus — Free Pomodoro & Flow Focus Timer';

  function formatClock(totalSeconds) {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const minutes = Math.floor(seconds / 60);
    return `${pad2(minutes)}:${pad2(seconds % 60)}`;
  }

  function renderTimer() {
    const mode = modeDef(timer.mode);
    const flow = mode.flow;
    const phase = flow ? 'flow' : timer.phase;
    const phaseMs = flow ? 0 : phaseDurationMs(timer.phase);
    let seconds;
    let progress = 0;

    if (flow) {
      seconds = Math.floor(timer.elapsedMs / 1000);
    } else {
      seconds = Math.max(0, Math.ceil(timer.remainingMs / 1000));
      progress = phaseMs > 0 ? clamp(1 - timer.remainingMs / phaseMs, 0, 1) : 0;
    }
    const clock = formatClock(seconds);

    el.timeDisplay.textContent = clock;
    if (flow) {
      el.timeSub.textContent = timer.running ? 'counting up · no limit' : timer.elapsedMs > 0 ? 'paused · log when ready' : 'count up · no limit';
    } else {
      el.timeSub.textContent = `of ${formatClock(phaseMs / 1000)}`;
    }

    el.timerCard.dataset.phase = phase;
    el.timerCard.classList.toggle('is-running', timer.running);

    if (flow) {
      el.ringProgress.style.removeProperty('stroke-dasharray');
      el.ringProgress.style.removeProperty('stroke-dashoffset');
    } else {
      el.ringProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);
      el.ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - progress));
    }

    const phaseText = flow ? 'Flow' : timer.phase === 'break' ? 'Break' : 'Focus';
    el.phaseLabel.textContent = phaseText;
    el.modeReadout.textContent = flow ? 'Flow · Count up' : `${mode.name} · ${mode.focusMin} / ${mode.breakMin}`;

    let primaryLabel;
    if (timer.running) primaryLabel = 'Pause';
    else if (flow) primaryLabel = timer.elapsedMs > 0 ? 'Resume flow' : 'Start flow';
    else if (timer.phase === 'break') primaryLabel = timer.remainingMs < phaseMs ? 'Resume break' : 'Start break';
    else primaryLabel = timer.remainingMs < phaseMs ? 'Resume focus' : 'Start focus';

    const primaryIcon = timer.running ? 'pause' : 'play';
    const startSignature = `${primaryIcon}|${primaryLabel}`;
    if (startSignature !== lastStartSignature) {
      lastStartSignature = startSignature;
      el.startBtn.innerHTML = `${ICON[primaryIcon]}<span>${primaryLabel}</span>`;
      el.startBtn.setAttribute('aria-label', timer.running ? 'Pause timer' : primaryLabel);
    }

    el.skipBtn.hidden = flow;
    const skipLabel = timer.phase === 'focus' ? 'Skip focus and move to break' : 'Skip break and move to focus';
    el.skipBtn.setAttribute('aria-label', skipLabel);
    el.skipBtn.title = skipLabel;

    el.finishBtn.hidden = !flow;
    el.finishBtn.disabled = !flow || timer.elapsedMs < MINUTE;
    el.finishBtn.title = flow && timer.elapsedMs < MINUTE
      ? 'Log & stop becomes available after one minute'
      : 'Log this flow session and stop';

    let title = IDLE_TITLE;
    if (timer.running) {
      title = flow ? `${clock} · Flow — Velofocus` : `${clock} · ${timer.phase === 'break' ? 'Break' : 'Focus'} — Velofocus`;
    } else if (flow ? timer.elapsedMs > 0 : (timer.phase === 'break' || timer.remainingMs < phaseMs)) {
      title = `${clock} · Paused — Velofocus`;
    }
    if (title !== lastTitle) {
      lastTitle = title;
      document.title = title;
    }
  }

  /* ── Task queue ──────────────────────────────────────────── */

  function activeTask() {
    return data.tasks.find((task) => task.id === data.activeTaskId) || null;
  }

  function renderNowTask() {
    const task = activeTask();
    if (task) {
      el.nowTaskTitle.textContent = task.title;
      el.nowTaskTitle.classList.remove('is-empty');
      el.nowTaskTitle.title = task.title;
    } else {
      el.nowTaskTitle.textContent = 'No task selected yet';
      el.nowTaskTitle.classList.add('is-empty');
      el.nowTaskTitle.removeAttribute('title');
    }
  }

  function renderTasks() {
    el.taskList.innerHTML = '';
    el.taskCount.textContent = String(data.tasks.length);
    const hasTasks = data.tasks.length > 0;
    el.taskList.hidden = !hasTasks;
    el.taskEmpty.hidden = hasTasks;

    data.tasks.forEach((task) => {
      const active = task.id === data.activeTaskId;
      const item = document.createElement('li');
      item.className = 'task-item';
      item.dataset.id = task.id;
      if (active) item.classList.add('is-active');
      if (task.id === justAddedTaskId) item.classList.add('is-new');

      const select = document.createElement('button');
      select.type = 'button';
      select.className = 'task-select';
      select.dataset.action = 'select';
      select.setAttribute('aria-pressed', String(active));
      select.title = active ? 'Active task' : 'Make this the active task';

      const radio = document.createElement('span');
      radio.className = 'task-radio';
      radio.setAttribute('aria-hidden', 'true');

      const main = document.createElement('span');
      main.className = 'task-main';
      const title = document.createElement('span');
      title.className = 'task-title';
      title.textContent = task.title;

      const meta = document.createElement('span');
      meta.className = 'task-meta';
      const dots = document.createElement('span');
      dots.className = 'dots';
      dots.setAttribute('aria-hidden', 'true');
      const slotCount = Math.min(16, Math.max(task.estimate, task.completed));
      for (let index = 0; index < slotCount; index += 1) {
        const dot = document.createElement('span');
        dot.className = 'dot';
        if (index < task.completed) dot.classList.add(index < task.estimate ? 'is-done' : 'is-over');
        if (popTask && popTask.id === task.id && index === popTask.completed - 1) dot.classList.add('just-filled');
        dots.appendChild(dot);
      }
      const count = document.createElement('span');
      count.className = 'task-count';
      count.textContent = `${task.completed}/${task.estimate} ${task.estimate === 1 ? 'session' : 'sessions'}`;
      meta.append(dots, count);
      main.append(title, meta);
      select.append(radio, main);
      select.setAttribute('aria-label', `${task.title}. ${task.completed} of ${task.estimate} sessions done. ${active ? 'Active task.' : 'Select as active task.'}`);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'row-del';
      remove.dataset.action = 'delete';
      remove.title = 'Delete task';
      remove.setAttribute('aria-label', `Delete task: ${task.title}`);
      remove.innerHTML = ICON.trash;

      item.append(select, remove);
      el.taskList.appendChild(item);
    });

    if (justAddedTaskId) el.taskList.scrollTop = el.taskList.scrollHeight;
    justAddedTaskId = null;
    popTask = null;
    renderNowTask();
  }

  function handleTaskSubmit(event) {
    event.preventDefault();
    const title = el.taskInput.value.trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!title) {
      el.taskInput.focus();
      return;
    }
    const estimate = clamp(toInt(el.taskEstimate.value, 1), 1, 12);
    const task = { id: uid(), title, estimate, completed: 0, createdAt: Date.now() };
    data.tasks.push(task);
    if (!activeTask()) data.activeTaskId = task.id;
    saveData();
    justAddedTaskId = task.id;
    el.taskInput.value = '';
    el.taskEstimate.value = '1';
    renderTasks();
    el.taskInput.focus();
    srAnnounce(`Task added: ${title}. Estimated ${estimate} ${estimate === 1 ? 'session' : 'sessions'}.`);
  }

  function handleTaskListClick(event) {
    const target = event.target instanceof Element ? event.target.closest('button[data-action]') : null;
    if (!target) return;
    const item = target.closest('.task-item');
    if (!item) return;
    const id = item.dataset.id;
    const index = data.tasks.findIndex((task) => task.id === id);
    if (index < 0) return;

    if (target.dataset.action === 'delete') {
      const removed = data.tasks.splice(index, 1)[0];
      if (data.activeTaskId === id) {
        data.activeTaskId = data.tasks.length ? data.tasks[Math.min(index, data.tasks.length - 1)].id : null;
      }
      saveData();
      renderTasks();
      srAnnounce(`Task deleted: ${removed.title}.`);
      window.requestAnimationFrame(() => {
        const nextFocus = el.taskList.querySelector('.task-select') || el.taskInput;
        if (nextFocus) nextFocus.focus({ preventScroll: true });
      });
    } else if (target.dataset.action === 'select' && data.activeTaskId !== id) {
      data.activeTaskId = id;
      saveData();
      renderTasks();
      const task = activeTask();
      if (task) srAnnounce(`Active task: ${task.title}.`);
    }
  }

  /* ── Parking lot ─────────────────────────────────────────── */

  function formatNoteTime(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const sameDay = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
    if (sameDay) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (date.getFullYear() === now.getFullYear()) return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    return date.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function renderNotes() {
    el.noteList.innerHTML = '';
    el.noteCount.textContent = String(data.notes.length);
    const hasNotes = data.notes.length > 0;
    el.noteList.hidden = !hasNotes;
    el.noteEmpty.hidden = hasNotes;

    data.notes.forEach((note) => {
      const item = document.createElement('li');
      item.className = 'note-item';
      item.dataset.id = note.id;
      if (note.id === justAddedNoteId) item.classList.add('is-new');

      const text = document.createElement('span');
      text.className = 'note-text';
      text.textContent = note.text;

      const side = document.createElement('span');
      side.className = 'note-side';
      const time = document.createElement('time');
      time.className = 'note-time';
      time.dateTime = new Date(note.createdAt).toISOString();
      time.textContent = formatNoteTime(note.createdAt);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'row-del';
      remove.dataset.action = 'delete';
      remove.title = 'Delete note';
      remove.setAttribute('aria-label', `Delete note: ${note.text}`);
      remove.innerHTML = ICON.trash;
      side.append(time, remove);
      item.append(text, side);
      el.noteList.appendChild(item);
    });

    if (justAddedNoteId) el.noteList.scrollTop = 0;
    justAddedNoteId = null;
  }

  function handleNoteSubmit(event) {
    event.preventDefault();
    const text = el.noteInput.value.trim().slice(0, 160);
    if (!text) {
      el.noteInput.focus();
      return;
    }
    const note = { id: uid(), text, createdAt: Date.now() };
    data.notes.unshift(note);
    if (data.notes.length > 300) data.notes.length = 300;
    saveData();
    justAddedNoteId = note.id;
    el.noteInput.value = '';
    renderNotes();
    el.noteInput.focus();
    srAnnounce('Thought parked.');
  }

  function handleNoteListClick(event) {
    const target = event.target instanceof Element ? event.target.closest('button[data-action="delete"]') : null;
    if (!target) return;
    const item = target.closest('.note-item');
    if (!item) return;
    const index = data.notes.findIndex((note) => note.id === item.dataset.id);
    if (index < 0) return;
    data.notes.splice(index, 1);
    saveData();
    renderNotes();
    srAnnounce('Note deleted.');
  }

  /* ── Modes and custom durations ──────────────────────────── */

  function renderModes() {
    MODE_ORDER.forEach((id) => {
      const button = el.modePills.querySelector(`.mode-pill[data-mode="${id}"]`);
      if (!button) return;
      const mode = modeDef(id);
      const active = data.mode === id;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
      const detail = mode.flow ? 'Count-Up' : `${mode.focusMin}/${mode.breakMin}`;
      button.innerHTML = `${mode.name} <span class="pill-sub">(${detail})</span>`;
    });
    el.modeNote.textContent = modeDef(data.mode).note;

    const showCustom = data.mode === 'custom';
    const wasHidden = el.customEditor.hidden;
    el.customEditor.hidden = !showCustom;
    if (showCustom && wasHidden) {
      el.customFocus.value = String(data.custom.focusMin);
      el.customBreak.value = String(data.custom.breakMin);
      clearCustomError();
    }
  }

  function selectMode(id) {
    if (!MODES[id]) return;
    const wasBusy = timer.running;
    data.mode = id;
    saveData();
    timer.mode = id;
    resetRuntime();
    renderModes();
    renderTimer();
    const mode = modeDef(id);
    if (wasBusy) toast(`Timer reset. ${mode.name} is ready.`);
    srAnnounce(`${mode.name} selected. ${mode.flow ? 'Count up with no limit.' : `Focus ${mode.focusMin} minutes, break ${mode.breakMin} minutes.`}`);
  }

  function clearCustomError() {
    el.customError.hidden = true;
    el.customError.textContent = '';
    el.customFocus.removeAttribute('aria-invalid');
    el.customBreak.removeAttribute('aria-invalid');
  }

  function handleCustomSubmit(event) {
    event.preventDefault();
    clearCustomError();
    const focus = Number(el.customFocus.value);
    const rest = Number(el.customBreak.value);
    const focusOk = Number.isInteger(focus) && focus >= 1 && focus <= 180;
    const restOk = Number.isInteger(rest) && rest >= 1 && rest <= 60;
    if (!focusOk || !restOk) {
      const parts = [];
      if (!focusOk) parts.push('Focus must be a whole number from 1 to 180.');
      if (!restOk) parts.push('Break must be a whole number from 1 to 60.');
      el.customError.textContent = parts.join(' ');
      el.customError.hidden = false;
      if (!focusOk) el.customFocus.setAttribute('aria-invalid', 'true');
      if (!restOk) el.customBreak.setAttribute('aria-invalid', 'true');
      (focusOk ? el.customBreak : el.customFocus).focus();
      return;
    }
    data.custom.focusMin = focus;
    data.custom.breakMin = rest;
    saveData();
    if (data.mode === 'custom') {
      timer.mode = 'custom';
      resetRuntime();
    }
    el.customFocus.value = String(focus);
    el.customBreak.value = String(rest);
    renderModes();
    renderTimer();
    toast(`Custom rhythm saved: ${focus} min focus, ${rest} min break.`);
    srAnnounce(`Custom rhythm saved. Focus ${focus} minutes, break ${rest} minutes.`);
  }

  /* ── Local stats and 7-day chart ─────────────────────────── */

  function svgNode(name, attributes, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    if (attributes) {
      Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
    }
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function niceMax(value) {
    if (value <= 0) return 60;
    const step = value <= 120 ? 30 : value <= 300 ? 60 : 120;
    return Math.ceil(value / step) * step;
  }

  function dayLabelFull(day) {
    return day.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }

  function drawChart(days, maxValue) {
    el.chartWrap.innerHTML = '';
    const W = 320;
    const H = 108;
    const left = 10;
    const right = 10;
    const baseY = 82;
    const topY = 18;
    const plotH = baseY - topY;
    const colW = (W - left - right) / 7;
    const barW = 18;
    const summary = days.map((day) => `${dayLabelFull(day)}: ${day.minutes} minutes`).join('; ');
    const svg = svgNode('svg', {
      viewBox: `0 0 ${W} ${H}`,
      role: 'img',
      'aria-label': `Focus minutes over the last 7 days. ${summary}.`
    });

    [0.5, 1].forEach((fraction) => {
      const y = baseY - plotH * fraction;
      svg.appendChild(svgNode('line', { x1: left, x2: W - right, y1: y, y2: y, class: 'chart-grid' }));
    });
    svg.appendChild(svgNode('line', { x1: left, x2: W - right, y1: baseY, y2: baseY, class: 'chart-base' }));

    days.forEach((day, index) => {
      const cx = left + colW * (index + 0.5);
      if (day.minutes > 0) {
        const height = Math.max(3, (day.minutes / maxValue) * plotH);
        const y = baseY - height;
        const bar = svgNode('rect', {
          x: cx - barW / 2,
          y,
          width: barW,
          height,
          rx: 5,
          class: `chart-bar${day.isToday ? ' is-today' : ''}`
        });
        bar.appendChild(svgNode('title', {}, `${dayLabelFull(day)}: ${day.minutes} min, ${day.sessions} ${day.sessions === 1 ? 'session' : 'sessions'}`));
        svg.appendChild(bar);
        svg.appendChild(svgNode('text', { x: cx, y: Math.max(8, y - 5), class: 'chart-val' }, String(day.minutes)));
      } else {
        svg.appendChild(svgNode('rect', {
          x: cx - 6,
          y: baseY - 3,
          width: 12,
          height: 3,
          rx: 1.5,
          class: 'chart-bar is-empty'
        }));
      }
      const label = day.isToday ? 'Today' : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day.date.getDay()];
      svg.appendChild(svgNode('text', { x: cx, y: 99, class: `chart-day${day.isToday ? ' is-today' : ''}` }, label));
    });

    el.chartWrap.appendChild(svg);
  }

  function renderStats() {
    renderedDay = localDateKey();
    const now = new Date();
    const todayEntry = data.stats[renderedDay] || { minutes: 0, sessions: 0 };
    const goal = data.goal;
    el.todayMin.textContent = String(todayEntry.minutes);
    if (document.activeElement !== el.goalInput) el.goalInput.value = String(goal);

    const percent = goal > 0 ? Math.min(100, Math.round((todayEntry.minutes / goal) * 100)) : 0;
    el.goalFill.style.width = `${percent}%`;
    el.goalTrack.classList.toggle('is-complete', todayEntry.minutes >= goal);
    el.goalTrack.setAttribute('aria-valuenow', String(percent));
    el.goalTrack.setAttribute('aria-valuetext', `${todayEntry.minutes} of ${goal} minutes, ${percent} percent`);

    if (todayEntry.minutes <= 0) {
      el.goalCaption.textContent = `No focus logged yet today. Daily goal: ${goal} min.`;
    } else if (todayEntry.minutes >= goal) {
      el.goalCaption.textContent = `Daily goal reached with ${todayEntry.minutes} min. ${todayEntry.sessions} ${todayEntry.sessions === 1 ? 'session' : 'sessions'} logged today.`;
    } else {
      const left = goal - todayEntry.minutes;
      el.goalCaption.textContent = `${left} min to go. ${todayEntry.sessions} ${todayEntry.sessions === 1 ? 'session' : 'sessions'} logged today.`;
    }

    const days = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const key = localDateKey(date);
      const entry = data.stats[key] || { minutes: 0, sessions: 0 };
      days.push({ key, date, minutes: entry.minutes, sessions: entry.sessions, isToday: offset === 0 });
    }
    const maxMinutes = Math.max(...days.map((day) => day.minutes), 0);
    drawChart(days, niceMax(maxMinutes));

    const totalMinutes = days.reduce((sum, day) => sum + day.minutes, 0);
    const totalSessions = days.reduce((sum, day) => sum + day.sessions, 0);
    el.weekTotal.textContent = `${totalMinutes} min · ${totalSessions} ${totalSessions === 1 ? 'session' : 'sessions'}`;
    el.weekTotal.title = 'Total for the last 7 days';
  }

  function handleGoalChange() {
    const value = clamp(toInt(el.goalInput.value, data.goal), 15, 480);
    data.goal = value;
    el.goalInput.value = String(value);
    saveData();
    renderStats();
    srAnnounce(`Daily focus goal set to ${value} minutes.`);
  }

  /* ── CSV export ──────────────────────────────────────────── */

  function csvCell(value) {
    const text = String(value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function downloadCSV() {
    const entries = Object.entries(data.stats)
      .filter(([, entry]) => entry && (entry.minutes > 0 || entry.sessions > 0))
      .sort(([a], [b]) => a.localeCompare(b));
    const lines = [['Date', 'Focus minutes', 'Sessions', 'Goal minutes', 'Goal met'].map(csvCell).join(',')];
    entries.forEach(([date, entry]) => {
      lines.push([
        date,
        entry.minutes,
        entry.sessions,
        data.goal,
        entry.minutes >= data.goal ? 'yes' : 'no'
      ].map(csvCell).join(','));
    });
    const csv = `\uFEFF${lines.join('\r\n')}\r\n`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `velofocus-focus-log-${localDateKey()}.csv`;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast(entries.length
      ? `CSV downloaded with ${entries.length} ${entries.length === 1 ? 'day' : 'days'} of focus.`
      : 'CSV downloaded with the column headers. Log a session to add rows.');
    srAnnounce('CSV download started.');
  }

  /* ── Sound controls ──────────────────────────────────────── */

  const rangeInputs = { brown: el.brownVol, rain: el.rainVol, chime: el.chimeVol };
  const rangeOutputs = { brown: el.brownVal, rain: el.rainVal, chime: el.chimeVal };

  function paintRange(input) {
    const min = Number(input.min) || 0;
    const max = Number(input.max) || 100;
    const value = Number(input.value) || 0;
    const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--fill', `${percent}%`);
  }

  function updateEq() {
    const live = !data.sound.muted && AudioEngine.supported() && (data.sound.brown > 0 || data.sound.rain > 0);
    el.soundEq.classList.toggle('is-live', live);
  }

  function syncSoundUI() {
    rangeInputs.brown.value = String(data.sound.brown);
    rangeInputs.rain.value = String(data.sound.rain);
    rangeInputs.chime.value = String(data.sound.chime);
    rangeOutputs.brown.textContent = `${data.sound.brown}%`;
    rangeOutputs.rain.textContent = `${data.sound.rain}%`;
    rangeOutputs.chime.textContent = `${data.sound.chime}%`;
    paintRange(rangeInputs.brown);
    paintRange(rangeInputs.rain);
    paintRange(rangeInputs.chime);
    updateEq();

    const muted = data.sound.muted;
    el.muteBtn.classList.toggle('is-muted', muted);
    el.muteBtn.setAttribute('aria-pressed', String(muted));
    el.muteBtn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    el.muteBtn.title = muted ? 'Unmute sound (M)' : 'Mute sound (M)';
    el.muteLabel.textContent = muted ? 'Muted' : 'Sound on';
    el.muteIconOn.hidden = muted;
    el.muteIconOff.hidden = !muted;
  }

  function handleAudioUnsupported() {
    if (!el.soundPanel) return;
    el.soundPanel.classList.add('is-unsupported');
    [el.brownVol, el.rainVol, el.chimeVol, el.testChimeBtn].forEach((control) => { control.disabled = true; });
    el.soundEq.classList.remove('is-live');
    el.soundNote.textContent = 'Web Audio is not available in this browser, so the soundscape and chime are off. The timer still works.';
  }

  function handleSoundInput(name) {
    const input = rangeInputs[name];
    const value = clamp(toInt(input.value, 0), 0, 100);
    data.sound[name] = value;
    rangeOutputs[name].textContent = `${value}%`;
    paintRange(input);
    saveData();
    if (!data.sound.muted && value > 0) AudioEngine.ensure();
    AudioEngine.applyVolumes(false);
    updateEq();
  }

  function toggleMute() {
    data.sound.muted = !data.sound.muted;
    saveData();
    if (!data.sound.muted) AudioEngine.ensure();
    AudioEngine.applyVolumes(false);
    syncSoundUI();
    const muted = data.sound.muted;
    toast(muted ? 'Sound muted.' : 'Sound on.');
    srAnnounce(muted ? 'Sound muted.' : 'Sound unmuted.');
  }

  function testChime() {
    if (data.sound.muted) {
      toast('Sound is muted. Unmute it first to hear the chime.');
      return;
    }
    if (data.sound.chime <= 0) {
      toast('Turn up the singing bowl slider to hear the chime.');
      return;
    }
    if (!AudioEngine.playChime()) toast('Audio is not available in this browser.');
  }

  /* ── Keyboard shortcuts ──────────────────────────────────── */

  function isTypingTarget(target) {
    if (!(target instanceof Element)) return false;
    if (target.isContentEditable) return true;
    const tag = target.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (tag === 'INPUT') {
      const type = (target.getAttribute('type') || 'text').toLowerCase();
      return !['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'color'].includes(type);
    }
    return false;
  }

  function handleKeydown(event) {
    if (event.defaultPrevented || event.isComposing) return;
    if (event.key === 'Escape' && isTypingTarget(event.target) && typeof event.target.blur === 'function') {
      event.target.blur();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTypingTarget(event.target)) return;

    if (event.code === 'Space' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) toggleTimer();
      return;
    }
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'r') {
      event.preventDefault();
      resetTimer();
    } else if (key === 'm') {
      event.preventDefault();
      toggleMute();
    }
  }

  /* ── Wiring and start ────────────────────────────────────── */

  function init() {
    applyTheme(el.html.dataset.theme === 'light' ? 'light' : 'dark', false);

    el.modePills.addEventListener('click', (event) => {
      const button = event.target instanceof Element ? event.target.closest('.mode-pill') : null;
      if (button) selectMode(button.dataset.mode);
    });
    el.customEditor.addEventListener('submit', handleCustomSubmit);
    [el.customFocus, el.customBreak].forEach((input) => {
      input.addEventListener('input', () => { if (!el.customError.hidden) clearCustomError(); });
    });

    el.taskForm.addEventListener('submit', handleTaskSubmit);
    el.taskList.addEventListener('click', handleTaskListClick);
    el.taskEstimate.addEventListener('change', () => {
      el.taskEstimate.value = String(clamp(toInt(el.taskEstimate.value, 1), 1, 12));
    });
    el.noteForm.addEventListener('submit', handleNoteSubmit);
    el.noteList.addEventListener('click', handleNoteListClick);

    el.startBtn.addEventListener('click', toggleTimer);
    el.resetBtn.addEventListener('click', () => resetTimer());
    el.skipBtn.addEventListener('click', skipPhase);
    el.finishBtn.addEventListener('click', finishFlow);

    el.themeToggle.addEventListener('click', toggleTheme);
    el.muteBtn.addEventListener('click', toggleMute);
    el.testChimeBtn.addEventListener('click', testChime);
    Object.entries(rangeInputs).forEach(([name, input]) => {
      input.addEventListener('input', () => handleSoundInput(name));
    });

    el.goalInput.addEventListener('change', handleGoalChange);
    el.goalInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        el.goalInput.blur();
      }
    });
    el.csvBtn.addEventListener('click', downloadCSV);
    document.addEventListener('keydown', handleKeydown);

    timer.mode = data.mode;
    resetRuntime();

    syncSoundUI();
    if (!AudioEngine.supported()) handleAudioUnsupported();
    renderModes();
    renderTasks();
    renderNotes();
    renderStats();
    renderTimer();

    window.setInterval(tick, 200);
  }

  init();
})();
