// ==========================================
// 0. TANGGAL & NAVIGASI TAB
// ==========================================
const dateEl = document.getElementById('currentDate');
if (dateEl) {
  dateEl.textContent = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

const tabButtons = document.querySelectorAll('.tab-btn');
const tabPanels = document.querySelectorAll('.tab-panel');

tabButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const targetId = button.getAttribute('data-tab');
    tabButtons.forEach((b) => b.classList.remove('active'));
    tabPanels.forEach((p) => p.classList.remove('active'));

    button.classList.add('active');
    const targetPanel = document.getElementById(targetId);
    if (targetPanel) {
      targetPanel.classList.add('active');
    }
  });
});

// ==========================================
// 1. AUDIO ENGINE (SUARA TIDUR, FOKUS & CHIME)
// ==========================================
let sharedAudioCtx = null;
let activeNodes = [];

function ensureAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

function playGentleChime(freq) {
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.06, now + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 1.9);
}

function stopAllSounds() {
  activeNodes.forEach((node) => {
    try { node.stop(); } catch (e) {}
    try { node.disconnect(); } catch (e) {}
  });
  activeNodes = [];
}

function playGeneratedSound(mode) {
  stopAllSounds();
  if (mode === 'none') return;

  const ctx = ensureAudioContext();
  if (!ctx) return;

  if (mode === 'drone') {
    const freqs = [174, 261.63];
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.value = 0.035;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      activeNodes.push(osc, gain);
    });
    return;
  }

  const length = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const channel = buffer.getChannelData(0);

  let prev = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    prev = (prev + 0.035 * white) / 1.035;
    channel[i] = prev * 2.4;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  if (mode === 'rain') {
    filter.type = 'lowpass';
    filter.frequency.value = 820;
    gain.gain.value = 0.16;
  } else if (mode === 'ocean') {
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    gain.gain.value = 0.22;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.12;
    lfoGain.gain.value = 0.1;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    lfo.start();
    activeNodes.push(lfo, lfoGain);
  } else {
    filter.type = 'bandpass';
    filter.frequency.value = 320;
    filter.Q.value = 1.8;
    gain.gain.value = 0.22;
  }

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();
  activeNodes.push(source, filter, gain);
}

document.querySelectorAll('.sleep-snd-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sleep-snd-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.amb-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    playGeneratedSound(btn.getAttribute('data-sleep-sound'));
  });
});

document.querySelectorAll('.amb-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.amb-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.sleep-snd-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    playGeneratedSound(btn.getAttribute('data-sound'));
  });
});

// ==========================================
// 2. MINI-GAME: TANGKAP BINTANG & LENTERA TIDUR
// ==========================================
const skyStage = document.getElementById('skyStage');
const nightCanvas = document.getElementById('nightCanvas');
const skyCaption = document.getElementById('skyCaption');
const calmMeter = document.getElementById('calmMeter');
const resetGameBtn = document.getElementById('resetGameBtn');
const worryInput = document.getElementById('worryInput');
const releaseWorryBtn = document.getElementById('releaseWorryBtn');

const lullabyNotes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];

const sleepStages = [
  'Ketuk bintang & lentera yang melayang pelan untuk mendengarkan nada tidur.',
  'Bagus... biarkan bahumu turun sedikit dan napasmu melambat.',
  'Pikiranmu mulai mereda. Tidak ada yang perlu dikejar malam ini.',
  'Suasana makin tenang... mata boleh terasa berat dan siap beristirahat.'
];

const calmSkyMessages = [
  'Bebanmu perlahan melayang jauh... tubuhmu aman untuk beristirahat.',
  'Tidak semua hal harus diselesaikan malam ini.',
  'Satu tarikan napas tenang, satu pikiran berat dilepaskan.',
  'Langit malam menampung ceritamu tanpa menghakimi.'
];

let litStarsCount = 0;

if (nightCanvas && skyStage) {
  const ctx = nightCanvas.getContext('2d');
  let bgStars = [];
  let floatingLanterns = [];
  let sparkles = [];
  let spawnCounter = 0;

  function updateCalmStatus() {
    if (calmMeter) {
      let moodLabel = 'Mode Santai';
      if (litStarsCount >= 15) moodLabel = 'Siap Terlelap';
      else if (litStarsCount >= 7) moodLabel = 'Makin Tenang';
      calmMeter.textContent = `Cahaya: ${litStarsCount} · ${moodLabel}`;
    }

    if (skyCaption && litStarsCount > 0 && litStarsCount % 4 === 0) {
      const stageIdx = Math.min(Math.floor(litStarsCount / 4), sleepStages.length - 1);
      skyCaption.textContent = sleepStages[stageIdx];
    }
  }

  function createLantern() {
    const w = nightCanvas.width || 560;
    const h = nightCanvas.height || 230;
    const noteFreq = lullabyNotes[Math.floor(Math.random() * lullabyNotes.length)];
    return {
      x: 36 + Math.random() * Math.max(80, w - 72),
      y: h + 16,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -(0.32 + Math.random() * 0.28),
      radius: 10 + Math.random() * 4,
      lit: false,
      glow: 0,
      freq: noteFreq,
      wobblePhase: Math.random() * Math.PI * 2
    };
  }

  function resizeCanvas() {
    nightCanvas.width = skyStage.clientWidth;
    nightCanvas.height = skyStage.clientHeight;
    bgStars = [];
    for (let i = 0; i < 42; i++) {
      bgStars.push({
        x: Math.random() * nightCanvas.width,
        y: Math.random() * nightCanvas.height,
        r: Math.random() * 1.5 + 0.5,
        phase: Math.random() * Math.PI * 2,
        speed: 0.012 + Math.random() * 0.018
      });
    }
    if (floatingLanterns.length === 0) {
      for (let i = 0; i < 5; i++) {
        const l = createLantern();
        l.y = Math.random() * nightCanvas.height;
        floatingLanterns.push(l);
      }
    }
  }

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  skyStage.addEventListener('click', (e) => {
    const rect = nightCanvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    let hitLantern = false;
    for (let i = floatingLanterns.length - 1; i >= 0; i--) {
      const l = floatingLanterns[i];
      const dist = Math.hypot(clickX - l.x, clickY - l.y);
      if (dist <= l.radius + 16) {
        hitLantern = true;
        playGentleChime(l.freq);
        if (!l.lit) {
          l.lit = true;
          l.glow = 1;
          litStarsCount += 1;
          updateCalmStatus();
        }
        for (let k = 0; k < 8; k++) {
          const angle = (Math.PI * 2 * k) / 8;
          sparkles.push({
            x: l.x,
            y: l.y,
            vx: Math.cos(angle) * 0.9,
            vy: Math.sin(angle) * 0.9,
            alpha: 0.9
          });
        }
        break;
      }
    }

    if (!hitLantern) {
      sparkles.push({
        x: clickX,
        y: clickY,
        vx: 0,
        vy: 0,
        radius: 3,
        alpha: 0.65,
        isRing: true
      });
    }
  });

  if (resetGameBtn) {
    resetGameBtn.addEventListener('click', () => {
      litStarsCount = 0;
      floatingLanterns = [];
      sparkles = [];
      resizeCanvas();
      updateCalmStatus();
      if (skyCaption) {
        skyCaption.textContent = sleepStages[0];
      }
    });
  }

  function animateSky() {
    ctx.clearRect(0, 0, nightCanvas.width, nightCanvas.height);

    bgStars.forEach((s) => {
      s.phase += s.speed;
      const alpha = 0.2 + (Math.sin(s.phase) + 1) * 0.32;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
      ctx.fill();
    });

    spawnCounter += 1;
    if (spawnCounter % 150 === 0 && floatingLanterns.length < 8) {
      floatingLanterns.push(createLantern());
    }

    for (let i = floatingLanterns.length - 1; i >= 0; i--) {
      const l = floatingLanterns[i];
      l.wobblePhase += 0.015;
      l.x += l.vx + Math.sin(l.wobblePhase) * 0.22;
      l.y += l.vy;

      if (l.lit) {
        l.glow = Math.max(0.45, l.glow - 0.004);
      }

      if (l.y < -28) {
        floatingLanterns.splice(i, 1);
        continue;
      }

      const haloRadius = l.lit ? l.radius * 2.5 : l.radius * 1.6;
      const grad = ctx.createRadialGradient(l.x, l.y, 1, l.x, l.y, haloRadius);
      if (l.lit) {
        grad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
        grad.addColorStop(0.5, 'rgba(122, 162, 247, 0.28)');
        grad.addColorStop(1, 'rgba(122, 162, 247, 0)');
      } else {
        grad.addColorStop(0, 'rgba(122, 162, 247, 0.45)');
        grad.addColorStop(1, 'rgba(122, 162, 247, 0)');
      }

      ctx.beginPath();
      ctx.arc(l.x, l.y, haloRadius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(l.x, l.y, l.lit ? 5.5 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = l.lit ? '#fef08a' : '#cbd5e1';
      ctx.fill();
    }

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      if (sp.isRing) {
        sp.radius += 0.85;
        sp.alpha -= 0.014;
        if (sp.alpha <= 0) {
          sparkles.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(122, 162, 247, ${sp.alpha.toFixed(2)})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.alpha -= 0.02;
        if (sp.alpha <= 0) {
          sparkles.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(254, 240, 138, ${sp.alpha.toFixed(2)})`;
        ctx.fill();
      }
    }

    requestAnimationFrame(animateSky);
  }

  animateSky();
}

function releaseWorryToSky() {
  if (!worryInput || !skyStage) return;
  const text = worryInput.value.trim();
  if (!text) {
    worryInput.focus();
    return;
  }

  playGentleChime(392.0);
  const bubble = document.createElement('div');
  bubble.className = 'floating-worry';
  bubble.textContent = text;
  skyStage.appendChild(bubble);

  worryInput.value = '';
  if (skyCaption) {
    skyCaption.textContent = calmSkyMessages[Math.floor(Math.random() * calmSkyMessages.length)];
  }

  setTimeout(() => {
    bubble.remove();
  }, 4600);
}

if (releaseWorryBtn) {
  releaseWorryBtn.addEventListener('click', releaseWorryToSky);
}

if (worryInput) {
  worryInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      releaseWorryToSky();
    }
  });
}

// Toggle Panduan Tidur Nyenyak Islami
const toggleSleepGuideBtn = document.getElementById('toggleSleepGuideBtn');
const sleepGuideContent = document.getElementById('sleepGuideContent');
if (toggleSleepGuideBtn && sleepGuideContent) {
  toggleSleepGuideBtn.addEventListener('click', () => {
    const isHidden = sleepGuideContent.classList.toggle('hidden');
    toggleSleepGuideBtn.textContent = isHidden ? 'Tampilkan' : 'Sembunyikan';
  });
}

// ==========================================
// 3. PERTANYAAN REFLEKSI & NAPAS 4-4-6
// ==========================================
const reflectionPrompts = [
  'Hal kecil apa yang patut aku syukuri hari ini?',
  'Mana hal yang berada di luar kendaliku hari ini dan perlu kulepaskan?',
  'Kapan aku merasa paling tenang atau hadir sepenuhnya hari ini?',
  'Apa satu kekhawatiran yang sebenarnya belum tentu terjadi esok hari?',
  'Kebaikan sederhana apa yang sudah kulakukan untuk diriku sendiri hari ini?'
];

let promptIdx = 0;
const promptQuestion = document.getElementById('promptQuestion');
const nextPromptBtn = document.getElementById('nextPromptBtn');

if (nextPromptBtn && promptQuestion) {
  nextPromptBtn.addEventListener('click', () => {
    promptIdx = (promptIdx + 1) % reflectionPrompts.length;
    promptQuestion.textContent = `"${reflectionPrompts[promptIdx]}"`;
  });
}

const breathCircle = document.getElementById('breathCircle');
const breathText = document.getElementById('breathText');
const breathToggleBtn = document.getElementById('breathToggleBtn');
let breathingActive = false;
let breathTimeoutIds = [];

function stopBreathTimers() {
  breathTimeoutIds.forEach((id) => clearTimeout(id));
  breathTimeoutIds = [];
}

function startBreathLoop() {
  if (!breathingActive || !breathCircle || !breathText) return;

  breathText.textContent = 'Tarik napas...';
  breathCircle.className = 'breath-circle inhale';

  const id1 = setTimeout(() => {
    if (!breathingActive) return;
    breathText.textContent = 'Tahan perlahan...';
    breathCircle.className = 'breath-circle hold';
  }, 4000);

  const id2 = setTimeout(() => {
    if (!breathingActive) return;
    breathText.textContent = 'Embuskan...';
    breathCircle.className = 'breath-circle exhale';
  }, 8000);

  const id3 = setTimeout(() => {
    if (breathingActive) startBreathLoop();
  }, 14000);

  breathTimeoutIds.push(id1, id2, id3);
}

if (breathToggleBtn) {
  breathToggleBtn.addEventListener('click', () => {
    breathingActive = !breathingActive;
    if (breathingActive) {
      breathToggleBtn.textContent = 'Hentikan Jeda Napas';
      startBreathLoop();
    } else {
      stopBreathTimers();
      if (breathCircle) breathCircle.className = 'breath-circle';
      if (breathText) breathText.textContent = 'Siap bernapas?';
      breathToggleBtn.textContent = 'Mulai Jeda Napas';
    }
  });
}

// Penyimpanan Refleksi
const REFLECTION_STORAGE = 'ruang_tenang_refleksi_v1';
const journalInput = document.getElementById('journalInput');
const saveEntryBtn = document.getElementById('saveEntryBtn');
const entriesList = document.getElementById('entriesList');
const clearAllBtn = document.getElementById('clearAllBtn');

function loadReflections() {
  try {
    return JSON.parse(localStorage.getItem(REFLECTION_STORAGE) || '[]');
  } catch (e) {
    return [];
  }
}

function saveReflections(items) {
  localStorage.setItem(REFLECTION_STORAGE, JSON.stringify(items));
}

function renderReflections() {
  if (!entriesList) return;
  const items = loadReflections();
  entriesList.innerHTML = '';

  if (items.length === 0) {
    entriesList.innerHTML = '<div class="empty-state">Belum ada catatan tersimpan. Tuliskan refleksi pertamamu malam ini.</div>';
    if (clearAllBtn) clearAllBtn.style.display = 'none';
    return;
  }

  if (clearAllBtn) clearAllBtn.style.display = 'inline-block';

  items.forEach((item, idx) => {
    const article = document.createElement('article');
    article.className = 'entry-item';

    const meta = document.createElement('div');
    meta.className = 'entry-meta';

    const dateSpan = document.createElement('span');
    dateSpan.textContent = item.date;

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-text-danger';
    delBtn.textContent = 'Hapus';
    delBtn.addEventListener('click', () => {
      const updated = loadReflections();
      updated.splice(idx, 1);
      saveReflections(updated);
      renderReflections();
    });

    meta.appendChild(dateSpan);
    meta.appendChild(delBtn);

    const promptDiv = document.createElement('div');
    promptDiv.className = 'entry-prompt';
    promptDiv.textContent = item.prompt;

    const textP = document.createElement('p');
    textP.className = 'entry-text';
    textP.textContent = item.text;

    article.appendChild(meta);
    article.appendChild(promptDiv);
    article.appendChild(textP);
    entriesList.appendChild(article);
  });
}

if (saveEntryBtn && journalInput) {
  saveEntryBtn.addEventListener('click', () => {
    const text = journalInput.value.trim();
    if (!text) {
      journalInput.focus();
      return;
    }

    const nowText = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const items = loadReflections();
    items.unshift({
      date: nowText,
      prompt: promptQuestion ? promptQuestion.textContent : '',
      text: text
    });
    saveReflections(items);
    journalInput.value = '';
    renderReflections();
  });
}

if (clearAllBtn) {
  clearAllBtn.addEventListener('click', () => {
    localStorage.removeItem(REFLECTION_STORAGE);
    renderReflections();
  });
}

renderReflections();

// ==========================================
// 4. MODE TOPLES SYUKUR
// ==========================================
const JAR_STORAGE = 'ruang_tenang_toples_v1';
const initialJarNotes = [
  { text: 'Kamu sudah melewati banyak hari berat sebelumnya, dan kamu tetap bertahan sampai detik ini.', date: 'Pengingat Bawaan' },
  { text: 'Tidak semua hal harus selesai malam ini. Istirahat juga bagian dari ikhtiar.', date: 'Pengingat Bawaan' },
  { text: 'Terima kasih sudah berusaha melakukan yang terbaik hari ini, sekecil apa pun langkahnya.', date: 'Pengingat Bawaan' }
];

function loadJarNotes() {
  try {
    const raw = localStorage.getItem(JAR_STORAGE);
    if (!raw) {
      localStorage.setItem(JAR_STORAGE, JSON.stringify(initialJarNotes));
      return initialJarNotes.slice();
    }
    return JSON.parse(raw);
  } catch (e) {
    return initialJarNotes.slice();
  }
}

function saveJarNotes(notes) {
  localStorage.setItem(JAR_STORAGE, JSON.stringify(notes));
}

const jarCountEl = document.getElementById('jarCount');
function refreshJarCount() {
  if (jarCountEl) {
    jarCountEl.textContent = `${loadJarNotes().length} catatan tersimpan`;
  }
}
refreshJarCount();

const jarInput = document.getElementById('jarInput');
const addJarBtn = document.getElementById('addJarBtn');

if (addJarBtn && jarInput) {
  addJarBtn.addEventListener('click', () => {
    const text = jarInput.value.trim();
    if (!text) {
      jarInput.focus();
      return;
    }

    const notes = loadJarNotes();
    const todayStr = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    notes.push({
      text: text,
      date: `Disimpan pada ${todayStr}`
    });
    saveJarNotes(notes);
    jarInput.value = '';
    refreshJarCount();
    addJarBtn.textContent = 'Tersimpan ✓';
    setTimeout(() => {
      addJarBtn.textContent = '+ Masukkan ke Toples';
    }, 1500);
  });
}

let lastPickedIdx = -1;
const drawnNoteBox = document.getElementById('drawnNoteBox');
const drawnNoteText = document.getElementById('drawnNoteText');
const drawnNoteDate = document.getElementById('drawnNoteDate');
const drawJarBtn = document.getElementById('drawJarBtn');

if (drawJarBtn && drawnNoteBox && drawnNoteText && drawnNoteDate) {
  drawJarBtn.addEventListener('click', () => {
    const notes = loadJarNotes();
    if (notes.length === 0) return;

    let picked = Math.floor(Math.random() * notes.length);
    if (notes.length > 1 && picked === lastPickedIdx) {
      picked = (picked + 1) % notes.length;
    }
    lastPickedIdx = picked;

    drawnNoteBox.classList.add('fading');
    setTimeout(() => {
      drawnNoteText.textContent = `"${notes[picked].text}"`;
      drawnNoteDate.textContent = notes[picked].date;
      drawnNoteBox.classList.remove('fading');
    }, 350);
  });
}

// ==========================================
// 5. MODE RUANG FOKUS & ZIKIR / DOA PENENANG
// ==========================================
const goalMessages = {
  'Baca / Belajar': 'Fokus pada satu halaman atau satu baris kode di hadapanmu; pemahaman tumbuh dari ketenangan.',
  'Zikir / Tilawah': 'Tenangkan hati dengan mengingat-Nya; biarkan tergesa-gesa dunia berhenti di luar pintu.',
  'Jeda Tenang': 'Tidak melakukan apa-apa selama beberapa menit adalah hadiah terbaik bagi pikiran yang lelah.'
};

const focusQuote = document.getElementById('focusQuote');
document.querySelectorAll('.goal-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.goal-chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    const goalName = chip.getAttribute('data-goal');
    if (focusQuote && goalMessages[goalName]) {
      focusQuote.textContent = `"${goalMessages[goalName]}"`;
    }
  });
});

let minutesChosen = 15;
let secondsLeft = minutesChosen * 60;
let timerIntervalId = null;

const focusTimerDisplay = document.getElementById('focusTimerDisplay');
const focusStartBtn = document.getElementById('focusStartBtn');
const focusResetBtn = document.getElementById('focusResetBtn');

function renderTimer() {
  if (!focusTimerDisplay) return;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  focusTimerDisplay.textContent = `${mins}:${secs}`;
}

document.querySelectorAll('.dur-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (timerIntervalId) return;
    document.querySelectorAll('.dur-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    minutesChosen = parseInt(btn.getAttribute('data-minutes'), 10) || 15;
    secondsLeft = minutesChosen * 60;
    renderTimer();
  });
});

if (focusStartBtn) {
  focusStartBtn.addEventListener('click', () => {
    if (timerIntervalId) {
      clearInterval(timerIntervalId);
      timerIntervalId = null;
      focusStartBtn.textContent = 'Lanjutkan Sesi';
      return;
    }

    focusStartBtn.textContent = 'Jeda';
    timerIntervalId = setInterval(() => {
      if (secondsLeft > 0) {
        secondsLeft -= 1;
        renderTimer();
      } else {
        clearInterval(timerIntervalId);
        timerIntervalId = null;
        focusStartBtn.textContent = 'Selesai';
      }
    }, 1000);
  });
}

if (focusResetBtn) {
  focusResetBtn.addEventListener('click', () => {
    clearInterval(timerIntervalId);
    timerIntervalId = null;
    secondsLeft = minutesChosen * 60;
    renderTimer();
    if (focusStartBtn) focusStartBtn.textContent = 'Mulai Sesi';
  });
}

// Kalimat Zikir, Tilawah & Doa Penenang Hati
const dhikrList = [
  {
    category: 'Zikir Penenang Hati',
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    latin: "Alaa bidzikrillaahi tathma'innul quluub.",
    meaning: '"Ingatlah, hanya dengan mengingat Allah hati menjadi tenteram." (QS. Ar-Ra\'d: 28)'
  },
  {
    category: 'Doa Kelapangan & Ketenangan',
    arabic: 'اللَّهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلًا',
    latin: "Allaahumma laa sahla illaa maa ja'altahu sahlan wa anta taj'alul hazna idzaa syi'ta sahlan.",
    meaning: '"Ya Allah, tidak ada kemudahan kecuali apa yang Engkau jadikan mudah, dan Engkau menjadikan kesulitan menjadi mudah apabila Engkau kehendaki."'
  },
  {
    category: 'Doa Perlindungan dari Gelisah & Lelah',
    arabic: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ',
    latin: "Allaahumma innii a'uudzu bika minal hammi wal hazan.",
    meaning: '"Ya Allah, sesungguhnya aku berlindung kepada-Mu dari rasa gelisah/cemas dan kesedihan."'
  },
  {
    category: 'Zikir Istighfar & Tawakal',
    arabic: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ',
    latin: "Hasbunallaahu wa ni'mal wakiil.",
    meaning: '"Cukuplah Allah menjadi Penolong kami dan Allah adalah sebaik-baik Pelindung."'
  },
  {
    category: 'Doa Menenangkan Jiwa',
    arabic: 'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِنْ لَدُنْكَ رَحْمَةً',
    latin: "Rabbanaa laa tuzigh quluubanaa ba'da idz hadaitanaa wa hab lanaa mil ladunka rahmah.",
    meaning: '"Ya Tuhan kami, janganlah Engkau jadikan hati kami condong kepada kesesatan setelah Engkau beri petunjuk, dan karuniakanlah kepada kami rahmat dari sisi-Mu."'
  }
];

let dhikrIndex = 0;
let dhikrCount = 0;

const dhikrCategoryBadge = document.getElementById('dhikrCategoryBadge');
const dhikrArabic = document.getElementById('dhikrArabic');
const dhikrLatin = document.getElementById('dhikrLatin');
const dhikrMeaning = document.getElementById('dhikrMeaning');
const dhikrCountLabel = document.getElementById('dhikrCountLabel');
const nextDhikrBtn = document.getElementById('nextDhikrBtn');
const countDhikrBtn = document.getElementById('countDhikrBtn');
const resetDhikrCountBtn = document.getElementById('resetDhikrCountBtn');

function renderDhikr() {
  const item = dhikrList[dhikrIndex];
  if (!item) return;
  if (dhikrCategoryBadge) dhikrCategoryBadge.textContent = item.category;
  if (dhikrArabic) dhikrArabic.textContent = item.arabic;
  if (dhikrLatin) dhikrLatin.textContent = item.latin;
  if (dhikrMeaning) dhikrMeaning.textContent = item.meaning;
  if (dhikrCountLabel) dhikrCountLabel.textContent = `Hitungan bacaan: ${dhikrCount}`;
}

if (nextDhikrBtn) {
  nextDhikrBtn.addEventListener('click', () => {
    dhikrIndex = (dhikrIndex + 1) % dhikrList.length;
    renderDhikr();
  });
}

if (countDhikrBtn) {
  countDhikrBtn.addEventListener('click', () => {
    dhikrCount += 1;
    playGentleChime(329.63);
    renderDhikr();
  });
}

if (resetDhikrCountBtn) {
  resetDhikrCountBtn.addEventListener('click', () => {
    dhikrCount = 0;
    renderDhikr();
  });
}

renderDhikr();

// ==========================================
// 6. MODE RUANG ISLAMI (KISAH ACAK, GAME & KUIS)
// ==========================================
const islamicStories = [
  {
    title: 'Tenang di Tengah Gua Tsur',
    body: 'Ketika hijrah menuju Madinah dan jejak pengejar semakin dekat di mulut Gua Tsur, Abu Bakar merasa cemas memikirkan keselamatan Rasulullah ﷺ. Dengan suara yang lembut dan penuh keyakinan, Rasulullah ﷺ menenangkan sahabatnya bahwa pertolongan Allah selalu menyertai mereka.',
    hikmah: 'Ketenangan batin lahir dari keyakinan bahwa Allah Maha Menjaga, bahkan ketika situasi tampak genting.'
  },
  {
    title: 'Sabda Singkat tentang Marah & Ketenangan',
    body: 'Suatu hari seorang lelaki meminta nasihat kepada Rasulullah ﷺ. Nabi berulang kali berpesan, "Jangan marah." Lelaki itu mengulangi pertanyaannya, dan jawabannya tetap sama: menahan amarah dan menjaga ketenangan diri.',
    hikmah: 'Mengendalikan emosi adalah kunci menjaga hubungan baik sekaligus menenangkan pikiran sebelum beristirahat.'
  },
  {
    title: 'Sedekah Senyum & Kata yang Baik',
    body: 'Dalam ajaran Islam, kebaikan tidak selalu menuntut harta berlimpah. Senyum yang tulus, menyingkirkan duri/gangguan dari jalan, serta ucapan yang menenangkan hati termasuk bentuk kebaikan yang bernilai ibadah.',
    hikmah: 'Hal-hal kecil yang lembut dan bermanfaat di sekitar kita punya dampak besar bagi ketenangan sosial.'
  },
  {
    title: 'Keikhlasan yang Menyembuhkan Gelisah',
    body: 'Banyak kegelisahan muncul ketika hati terlalu terikat pada pujian atau hasil yang berada di luar kendali manusia. Dengan meluruskan niat karena Allah dan mengerjakan bagian terbaik yang mampu dilakukan, hati menjadi lebih ringan.',
    hikmah: 'Melepaskan keterikatan berlebihan pada hasil membuat langkah lebih fokus dan hati lebih damai.'
  }
];

const storyTitle = document.getElementById('storyTitle');
const storyBody = document.getElementById('storyBody');
const storyHikmah = document.getElementById('storyHikmah');
const randomStoryBtn = document.getElementById('randomStoryBtn');
let lastStoryIdx = -1;

function showRandomStory() {
  if (!storyTitle || !storyBody || !storyHikmah) return;
  let idx = Math.floor(Math.random() * islamicStories.length);
  if (islamicStories.length > 1 && idx === lastStoryIdx) {
    idx = (idx + 1) % islamicStories.length;
  }
  lastStoryIdx = idx;

  const st = islamicStories[idx];
  storyTitle.textContent = st.title;
  storyBody.textContent = st.body;
  storyHikmah.textContent = st.hikmah;
}

if (randomStoryBtn) {
  randomStoryBtn.addEventListener('click', showRandomStory);
}

// Acak otomatis setiap kali halaman dibuka
showRandomStory();

// Mini-Game Islamik: Susun Kalimat
const wordChallenges = [
  ['Hanya', 'dengan', 'mengingat', 'Allah', 'hati', 'menjadi', 'tenteram'],
  ['Sebaik-baik', 'manusia', 'adalah', 'yang', 'paling', 'bermanfaat'],
  ['Mohonlah', 'pertolongan', 'dengan', 'sabar', 'dan', 'salat']
];

let roundIdx = 0;
let pickedWords = [];

const wordGameRound = document.getElementById('wordGameRound');
const builtSentenceBox = document.getElementById('builtSentenceBox');
const wordBank = document.getElementById('wordBank');
const wordGameFeedback = document.getElementById('wordGameFeedback');
const resetWordGameBtn = document.getElementById('resetWordGameBtn');
const nextWordGameBtn = document.getElementById('nextWordGameBtn');

function shuffleArray(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function renderWordChallenge() {
  pickedWords = [];
  const target = wordChallenges[roundIdx];
  if (wordGameRound) wordGameRound.textContent = `Ronde ${roundIdx + 1}`;
  if (wordGameFeedback) wordGameFeedback.textContent = '';

  if (builtSentenceBox) {
    builtSentenceBox.innerHTML = '<span class="placeholder-hint">Ketuk kata-kata di bawah ini...</span>';
  }

  if (!wordBank) return;
  wordBank.innerHTML = '';

  const scrambled = shuffleArray(target);
  scrambled.forEach((word) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'word-chip';
    btn.textContent = word;
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      btn.disabled = true;
      pickedWords.push(word);
      updateBuiltBox();
    });
    wordBank.appendChild(btn);
  });
}

function updateBuiltBox() {
  if (!builtSentenceBox) return;
  const target = wordChallenges[roundIdx];

  if (pickedWords.length === 0) {
    builtSentenceBox.innerHTML = '<span class="placeholder-hint">Ketuk kata-kata di bawah ini...</span>';
    return;
  }

  builtSentenceBox.innerHTML = '';
  pickedWords.forEach((w) => {
    const span = document.createElement('span');
    span.className = 'badge';
    span.textContent = w;
    builtSentenceBox.appendChild(span);
  });

  if (pickedWords.length === target.length) {
    const isCorrect = pickedWords.every((w, i) => w === target[i]);
    if (isCorrect) {
      playGentleChime(523.25);
      if (wordGameFeedback) {
        wordGameFeedback.textContent = 'MasyaAllah, susunannya tepat! Kalimat menenangkan telah tersusun.';
      }
    } else {
      if (wordGameFeedback) {
        wordGameFeedback.textContent = 'Urutannya belum pas. Klik "Ulangi Susunan" untuk mencoba lagi.';
      }
    }
  }
}

if (resetWordGameBtn) {
  resetWordGameBtn.addEventListener('click', renderWordChallenge);
}

if (nextWordGameBtn) {
  nextWordGameBtn.addEventListener('click', () => {
    roundIdx = (roundIdx + 1) % wordChallenges.length;
    renderWordChallenge();
  });
}

renderWordChallenge();

// Kuis Islamik
const islamicQuizzes = [
  {
    question: 'Menurut QS. Ar-Ra\'d ayat 28, hati manusia akan menjadi tenteram dengan cara...',
    options: [
      'Mengingat Allah (zikir)',
      'Membandingkan diri dengan orang lain',
      'Menyimpan seluruh beban sendirian'
    ],
    answer: 0,
    explanation: 'Zikir membantu mengarahkan kembali hati kepada Allah sehingga gelisah dan cemas mereda.'
  },
  {
    question: 'Apa adab sederhana yang dianjurkan sebelum merebahkan diri di tempat tidur?',
    options: [
      'Menyalakan layar terang hingga larut malam',
      'Berwudu, membersihkan alas tidur, dan berdoa sebelum tidur',
      'Memikirkan semua masalah besok tanpa jeda'
    ],
    answer: 1,
    explanation: 'Berwudu, mengibaskan tempat tidur, dan berdoa membantu menenangkan jiwa serta tubuh.'
  },
  {
    question: 'Sikap apa yang paling tepat saat menghadapi hal yang berada di luar kendali kita?',
    options: [
      'Marah dan menyalahkan keadaan',
      'Berikhtiar sebatas kemampuan lalu bertawakal kepada Allah',
      'Berputus asa sepenuhnya'
    ],
    answer: 1,
    explanation: 'Tawakal berarti melakukan usaha terbaik lalu menyerahkan hasil akhirnya kepada Allah dengan lapang dada.'
  }
];

let quizIdx = 0;
let quizScore = 0;
let quizAnswered = false;

const quizQuestion = document.getElementById('quizQuestion');
const quizOptions = document.getElementById('quizOptions');
const quizExplanation = document.getElementById('quizExplanation');
const quizScoreText = document.getElementById('quizScoreText');
const quizProgressText = document.getElementById('quizProgressText');
const nextQuizBtn = document.getElementById('nextQuizBtn');

function renderQuiz() {
  quizAnswered = false;
  const q = islamicQuizzes[quizIdx];
  if (!q) return;

  if (quizQuestion) quizQuestion.textContent = q.question;
  if (quizExplanation) quizExplanation.textContent = '';
  if (quizScoreText) quizScoreText.textContent = `Skor: ${quizScore}`;
  if (quizProgressText) quizProgressText.textContent = `Soal ${quizIdx + 1} dari ${islamicQuizzes.length}`;

  if (!quizOptions) return;
  quizOptions.innerHTML = '';

  q.options.forEach((optText, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'quiz-opt-btn';
    btn.textContent = optText;
    btn.addEventListener('click', () => {
      if (quizAnswered) return;
      quizAnswered = true;

      const allOpts = quizOptions.querySelectorAll('.quiz-opt-btn');
      allOpts.forEach((b) => (b.disabled = true));

      if (idx === q.answer) {
        btn.classList.add('correct');
        quizScore += 10;
        playGentleChime(440);
        if (quizExplanation) quizExplanation.textContent = `Tepat! ${q.explanation}`;
      } else {
        btn.classList.add('wrong');
        if (allOpts[q.answer]) allOpts[q.answer].classList.add('correct');
        if (quizExplanation) quizExplanation.textContent = `Belum tepat. ${q.explanation}`;
      }

      if (quizScoreText) quizScoreText.textContent = `Skor: ${quizScore}`;
    });
    quizOptions.appendChild(btn);
  });
}

if (nextQuizBtn) {
  nextQuizBtn.addEventListener('click', () => {
    quizIdx = (quizIdx + 1) % islamicQuizzes.length;
    renderQuiz();
  });
}

renderQuiz();