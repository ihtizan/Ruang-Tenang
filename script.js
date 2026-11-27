// --- NAVIGASI TAB ---
const tabButtons = document.querySelectorAll('.tab-btn');
const tabPanels = document.querySelectorAll('.tab-panel');

tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
    tabPanels.forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${target}`);
    });
  });
});

// --- AUDIO GENERATOR (CHIME, POP & SUARA PENGANTAR TIDUR) ---
let audioCtx = null;
let activeNoiseNode = null;
let activeGainNode = null;
let currentSoundType = null;

function ensureAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playChime(freq = 523.25) {
  ensureAudioContext();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.12, audioCtx.currentTime + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 1.15);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 1.2);
}

function playPopSound() {
  ensureAudioContext();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(240, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(80, audioCtx.currentTime + 0.12);
  gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.13);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.14);
}

function stopAmbientSound() {
  if (activeNoiseNode) {
    try {
      activeNoiseNode.stop();
      activeNoiseNode.disconnect();
    } catch (_) {}
    activeNoiseNode = null;
  }
  if (activeGainNode) {
    try {
      activeGainNode.disconnect();
    } catch (_) {}
    activeGainNode = null;
  }
  currentSoundType = null;
  document.querySelectorAll('.sound-btn').forEach((b) => b.classList.remove('active'));
  const sleepStatus = document.getElementById('sleepSoundStatus');
  if (sleepStatus) sleepStatus.textContent = 'Suara pengantar tidur dimatikan.';
}

function startAmbientSound(type) {
  stopAmbientSound();
  ensureAudioContext();
  currentSoundType = type;

  const gainNode = audioCtx.createGain();
  gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);
  gainNode.connect(audioCtx.destination);
  activeGainNode = gainNode;

  if (type === 'warm') {
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(174, audioCtx.currentTime);
    osc2.frequency.setValueAtTime(261.63, audioCtx.currentTime);
    gainNode.gain.setValueAtTime(0.04, audioCtx.currentTime);
    osc1.connect(gainNode);
    osc2.connect(gainNode);
    osc1.start();
    osc2.start();
    activeNoiseNode = {
      stop() {
        osc1.stop();
        osc2.stop();
      },
      disconnect() {
        osc1.disconnect();
        osc2.disconnect();
      }
    };
  } else {
    const bufferSize = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.5;
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = type === 'rain' ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime(type === 'rain' ? 900 : 320, audioCtx.currentTime);

    noise.connect(filter);
    filter.connect(gainNode);
    noise.start();
    activeNoiseNode = noise;
  }

  document.querySelectorAll(`.sound-btn[data-sound="${type}"]`).forEach((b) => b.classList.add('active'));
  const labelMap = {
    rain: 'Hujan Malam sedang diputar.',
    wave: 'Ombak Pelan sedang diputar.',
    warm: 'Nada Hangat sedang diputar.'
  };
  const sleepStatus = document.getElementById('sleepSoundStatus');
  if (sleepStatus) sleepStatus.textContent = labelMap[type] || 'Suara aktif.';
}

document.querySelectorAll('.sound-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const sound = btn.dataset.sound;
    if (currentSoundType === sound) {
      stopAmbientSound();
    } else {
      startAmbientSound(sound);
    }
  });
});

document.getElementById('stopSleepSoundBtn')?.addEventListener('click', stopAmbientSound);
document.getElementById('stopFocusSoundBtn')?.addEventListener('click', stopAmbientSound);

// --- JEDA NAPAS 4-4-6 ---
const breathCircle = document.getElementById('breathCircle');
const breathPhase = document.getElementById('breathPhase');
const breathTimer = document.getElementById('breathTimer');
let breathInterval = null;

function stopBreathing() {
  clearInterval(breathInterval);
  breathInterval = null;
  if (breathCircle) {
    breathCircle.className = 'breath-circle';
    breathCircle.textContent = 'Siap';
  }
  if (breathPhase) breathPhase.textContent = 'Tekan mulai untuk latihan napas';
  if (breathTimer) breathTimer.textContent = '0s';
}

document.getElementById('startBreathBtn')?.addEventListener('click', () => {
  stopBreathing();
  const steps = [
    { label: 'Tarik napas perlahan', badge: 'Tarik', duration: 4, cls: 'expand' },
    { label: 'Tahan napas dengan tenang', badge: 'Tahan', duration: 4, cls: 'expand' },
    { label: 'Hembuskan perlahan', badge: 'Hembus', duration: 6, cls: 'contract' }
  ];
  let stepIndex = 0;
  let remaining = steps[0].duration;

  function applyStep() {
    const current = steps[stepIndex];
    breathCircle.textContent = current.badge;
    breathCircle.className = `breath-circle ${current.cls}`;
    breathPhase.textContent = current.label;
    breathTimer.textContent = `${remaining}s`;
  }

  applyStep();
  breathInterval = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      stepIndex = (stepIndex + 1) % steps.length;
      remaining = steps[stepIndex].duration;
    }
    applyStep();
  }, 1000);
});

document.getElementById('stopBreathBtn')?.addEventListener('click', stopBreathing);

// --- REFLEKSI STOIK & JURNAL PRIVAT ---
const stoicPrompts = [
  'Apa yang berada di luar kendaliku hari ini, dan bagaimana aku bisa melepaskannya dengan ikhlas?',
  'Satu hal kecil apa yang sudah aku lakukan dengan cukup baik hari ini?',
  'Kebaikan apa yang bisa aku berikan kepada diriku sendiri malam ini sebelum tidur?',
  'Pikiran apa yang hanya menguras tenaga tanpa memberi manfaat nyata saat ini?'
];

const stoicPromptEl = document.getElementById('stoicPrompt');
const journalInput = document.getElementById('journalInput');
const journalStatus = document.getElementById('journalStatus');
const journalList = document.getElementById('journalList');
const JOURNAL_KEY = 'ruangTenang_jurnal_v1';

document.getElementById('newPromptBtn')?.addEventListener('click', () => {
  const randomPrompt = stoicPrompts[Math.floor(Math.random() * stoicPrompts.length)];
  stoicPromptEl.textContent = randomPrompt;
});

function renderJournals() {
  if (!journalList) return;
  const items = JSON.parse(localStorage.getItem(JOURNAL_KEY)) || [];
  journalList.innerHTML = '';
  items.slice(0, 5).forEach((entry) => {
    const div = document.createElement('div');
    div.className = 'journal-item';
    div.innerHTML = `<div class="muted" style="font-size:0.78rem; margin-bottom:0.2rem;">${entry.waktu}</div><div>${entry.teks}</div>`;
    journalList.appendChild(div);
  });
}

document.getElementById('saveJournalBtn')?.addEventListener('click', () => {
  const teks = journalInput.value.trim();
  if (!teks) {
    journalStatus.textContent = 'Tuliskan catatan terlebih dahulu.';
    return;
  }
  const items = JSON.parse(localStorage.getItem(JOURNAL_KEY)) || [];
  items.unshift({
    teks,
    waktu: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
  });
  localStorage.setItem(JOURNAL_KEY, JSON.stringify(items));
  journalInput.value = '';
  journalStatus.textContent = 'Tersimpan di perangkat ini.';
  renderJournals();
});

renderJournals();

// --- MINI-GAME LENTERA BINTANG ---
const lanternSky = document.getElementById('lanternSky');
const lanternCountEl = document.getElementById('lanternCount');
const chimeNotes = [523.25, 587.33, 659.25, 783.99, 880.0];
let litCount = 0;

function buildLanternSky() {
  if (!lanternSky) return;
  lanternSky.innerHTML = '';
  litCount = 0;
  lanternCountEl.textContent = '0';

  const positions = [
    [14, 24], [30, 62], [48, 22], [67, 56], [85, 28],
    [22, 78], [55, 74], [78, 76], [38, 42], [90, 58]
  ];

  positions.forEach(([x, y], idx) => {
    const star = document.createElement('button');
    star.type = 'button';
    star.className = 'star-btn';
    star.style.left = `${x}%`;
    star.style.top = `${y}%`;
    star.setAttribute('aria-label', `Bintang ${idx + 1}`);
    star.addEventListener('click', () => {
      if (!star.classList.contains('lit')) {
        star.classList.add('lit');
        litCount += 1;
        lanternCountEl.textContent = String(litCount);
      }
      playChime(chimeNotes[idx % chimeNotes.length]);
    });
    lanternSky.appendChild(star);
  });
}

document.getElementById('resetLanternBtn')?.addEventListener('click', buildLanternSky);
buildLanternSky();

// --- TOPLES SYUKUR + DAFTAR ISI TOPLES + TOMBOL LIHAT CATATAN ---
const JAR_KEY = 'ruangTenang_toples_v1';
const defaultJarNotes = [
  'Alhamdulillah, kamu sudah bertahan dan berusaha sejauh ini.',
  'Tidak apa-apa berjalan pelan, yang penting terus melangkah ke arah yang baik.',
  'Setiap malam selalu membawa kesempatan untuk menenangkan hati dan memulai ulang.'
];

const jarInput = document.getElementById('jarInput');
const jarCountLabel = document.getElementById('jarCountLabel');
const jarRandomDisplay = document.getElementById('jarRandomDisplay');
const jarListCard = document.getElementById('jarListCard');
const jarListContainer = document.getElementById('jarListContainer');
const toggleJarListBtn = document.getElementById('toggleJarListBtn');
const viewJarNotesBtn = document.getElementById('viewJarNotesBtn');

function getJarNotes() {
  const saved = localStorage.getItem(JAR_KEY);
  if (saved === null) {
    localStorage.setItem(JAR_KEY, JSON.stringify(defaultJarNotes));
    return [...defaultJarNotes];
  }
  try {
    return JSON.parse(saved) || [];
  } catch (_) {
    return [];
  }
}

function saveJarNotes(list) {
  localStorage.setItem(JAR_KEY, JSON.stringify(list));
}

function updateJarCount() {
  const list = getJarNotes();
  if (jarCountLabel) {
    jarCountLabel.textContent = `${list.length} catatan tersimpan`;
  }
}

function renderJarList() {
  if (!jarListContainer) return;
  const list = getJarNotes();
  jarListContainer.innerHTML = '';

  if (list.length === 0) {
    jarListContainer.innerHTML = '<p class="muted">Belum ada catatan di dalam toples.</p>';
    return;
  }

  list.forEach((note, index) => {
    const row = document.createElement('div');
    row.className = 'jar-item';

    const textSpan = document.createElement('span');
    textSpan.textContent = note;

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'jar-delete-btn';
    delBtn.textContent = 'Hapus';
    delBtn.addEventListener('click', () => {
      const updated = getJarNotes();
      updated.splice(index, 1);
      saveJarNotes(updated);
      updateJarCount();
      renderJarList();
    });

    row.appendChild(textSpan);
    row.appendChild(delBtn);
    jarListContainer.appendChild(row);
  });
}

document.getElementById('addJarNoteBtn')?.addEventListener('click', () => {
  const text = jarInput.value.trim();
  if (!text) return;
  const list = getJarNotes();
  list.unshift(text);
  saveJarNotes(list);
  jarInput.value = '';
  updateJarCount();
  renderJarList();
});

document.getElementById('pickJarNoteBtn')?.addEventListener('click', () => {
  const list = getJarNotes();
  if (list.length === 0) {
    jarRandomDisplay.textContent = 'Toples masih kosong. Tambahkan catatan syukur terlebih dahulu.';
    return;
  }
  const randomNote = list[Math.floor(Math.random() * list.length)];
  jarRandomDisplay.textContent = `"${randomNote}"`;
});

function showJarListSection() {
  if (!jarListContainer || !toggleJarListBtn || !jarListCard) return;
  jarListContainer.style.display = 'flex';
  toggleJarListBtn.textContent = 'Sembunyikan Daftar';
  renderJarList();
  jarListCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  jarListCard.classList.add('highlight-card');
  setTimeout(() => jarListCard.classList.remove('highlight-card'), 1200);
}

viewJarNotesBtn?.addEventListener('click', showJarListSection);

toggleJarListBtn?.addEventListener('click', () => {
  const isHidden = jarListContainer.style.display === 'none';
  jarListContainer.style.display = isHidden ? 'flex' : 'none';
  toggleJarListBtn.textContent = isHidden ? 'Sembunyikan Daftar' : 'Lihat Semua Isi Toples';
});

updateJarCount();
renderJarList();

// --- TIMER FOKUS & ZIKIR PENENANG ---
const focusTimerDisplay = document.getElementById('focusTimerDisplay');
let focusSeconds = 25 * 60;
let focusInterval = null;

function formatTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function updateFocusDisplay() {
  if (focusTimerDisplay) focusTimerDisplay.textContent = formatTime(focusSeconds);
}

document.querySelectorAll('.focus-preset').forEach((btn) => {
  btn.addEventListener('click', () => {
    clearInterval(focusInterval);
    focusInterval = null;
    focusSeconds = Number(btn.dataset.minutes) * 60;
    updateFocusDisplay();
  });
});

document.getElementById('startFocusBtn')?.addEventListener('click', () => {
  if (focusInterval) return;
  focusInterval = setInterval(() => {
    if (focusSeconds > 0) {
      focusSeconds -= 1;
      updateFocusDisplay();
    } else {
      clearInterval(focusInterval);
      focusInterval = null;
      playChime(659.25);
    }
  }, 1000);
});

document.getElementById('pauseFocusBtn')?.addEventListener('click', () => {
  clearInterval(focusInterval);
  focusInterval = null;
});

document.getElementById('resetFocusBtn')?.addEventListener('click', () => {
  clearInterval(focusInterval);
  focusInterval = null;
  focusSeconds = 25 * 60;
  updateFocusDisplay();
});

updateFocusDisplay();

// Penghitung Zikir
let activeDhikr = {
  name: 'Subhanallah',
  target: 33,
  meaning: 'Maha Suci Allah — menenangkan hati dan menyucikan jiwa.',
  count: 0
};

const dhikrTitle = document.getElementById('dhikrTitle');
const dhikrMeaning = document.getElementById('dhikrMeaning');
const dhikrCounter = document.getElementById('dhikrCounter');

function syncDhikrUI() {
  dhikrTitle.textContent = activeDhikr.name;
  dhikrMeaning.textContent = activeDhikr.meaning;
  dhikrCounter.textContent = `${activeDhikr.count} / ${activeDhikr.target}`;
}

document.querySelectorAll('.dhikr-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.dhikr-pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    activeDhikr = {
      name: pill.dataset.dhikr,
      target: Number(pill.dataset.target),
      meaning: pill.dataset.meaning,
      count: 0
    };
    syncDhikrUI();
  });
});

document.getElementById('tapDhikrBtn')?.addEventListener('click', () => {
  activeDhikr.count += 1;
  syncDhikrUI();
  if (activeDhikr.count === activeDhikr.target) {
    playChime(783.99);
  }
});

document.getElementById('resetDhikrBtn')?.addEventListener('click', () => {
  activeDhikr.count = 0;
  syncDhikrUI();
});

syncDhikrUI();

// --- RUANG ISLAMI: KISAH TELADAN & SUSUN ZIKIR ---
const stories = [
  {
    judul: 'Keteguhan dalam Kesabaran',
    isi: 'Ketika menghadapi kesulitan yang beruntun, teladan para nabi mengajarkan bahwa harapan kepada Allah tidak pernah padam. Kesabaran bukan berarti diam tanpa ikhtiar, melainkan menjaga hati tetap tenang sambil terus berbuat baik.'
  },
  {
    judul: 'Sedekah Senyum dan Kata Lembut',
    isi: 'Kebaikan tidak selalu menuntut hal besar. Kalimat yang menenangkan, sikap memaafkan, dan wajah yang ramah dapat meringankan beban orang lain sekaligus menenangkan jiwa sendiri.'
  },
  {
    judul: 'Syukur atas Nikmat yang Tersembunyi',
    isi: 'Napas yang teratur, mata yang bisa melihat, dan kesempatan untuk memperbaiki diri adalah nikmat besar yang sering terlewatkan ketika pikiran terlalu sibuk mencemaskan esok.'
  }
];

const storyBox = document.getElementById('storyBox');
let storyIndex = 0;

function renderStory() {
  if (!storyBox) return;
  const s = stories[storyIndex];
  storyBox.innerHTML = `<h3 style="margin-bottom:0.4rem;">${s.judul}</h3><p class="muted">${s.isi}</p>`;
}

document.getElementById('nextStoryBtn')?.addEventListener('click', () => {
  storyIndex = (storyIndex + 1) % stories.length;
  renderStory();
});

renderStory();

// Mini-Game Susun Kalimat Zikir
const arrangeChallenges = [
  { target: 'Subhanallah wa bihamdihi', words: ['bihamdihi', 'Subhanallah', 'wa'] },
  { target: 'Laa ilaaha illallah', words: ['illallah', 'Laa', 'ilaaha'] },
  { target: 'Astaghfirullah al adzim', words: ['al', 'Astaghfirullah', 'adzim'] }
];

let arrangeIdx = 0;
let pickedWords = [];
const wordBank = document.getElementById('wordBank');
const arrangedSentence = document.getElementById('arrangedSentence');
const arrangeFeedback = document.getElementById('arrangeFeedback');

function renderArrangeChallenge() {
  pickedWords = [];
  arrangeFeedback.textContent = '';
  arrangedSentence.textContent = 'Belum ada kata yang dipilih.';
  wordBank.innerHTML = '';

  const challenge = arrangeChallenges[arrangeIdx];
  challenge.words.forEach((word) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'word-chip';
    chip.textContent = word;
    chip.addEventListener('click', () => {
      pickedWords.push(word);
      arrangedSentence.textContent = pickedWords.join(' ');
    });
    wordBank.appendChild(chip);
  });
}

document.getElementById('checkArrangeBtn')?.addEventListener('click', () => {
  const challenge = arrangeChallenges[arrangeIdx];
  const userAnswer = pickedWords.join(' ').trim();
  if (userAnswer.toLowerCase() === challenge.target.toLowerCase()) {
    arrangeFeedback.textContent = 'MasyaAllah, susunan zikirnya tepat!';
    playChime(659.25);
  } else {
    arrangeFeedback.textContent = `Belum tepat. Susunan yang benar: "${challenge.target}".`;
  }
});

document.getElementById('clearArrangeBtn')?.addEventListener('click', renderArrangeChallenge);

document.getElementById('nextArrangeBtn')?.addEventListener('click', () => {
  arrangeIdx = (arrangeIdx + 1) % arrangeChallenges.length;
  renderArrangeChallenge();
});

renderArrangeChallenge();

// --- KUIS ISLAMI (10 SOAL PER PAKET + PAKET BERGANTI SAAT SEMUA BENAR + STREAK + KARAKTER + HISTORI) ---
const quizPacks = [
  {
    nama: 'Paket 1',
    soal: [
      { q: '1. Apa arti bacaan zikir "Alhamdulillah"?', options: ['Segala puji bagi Allah', 'Maha Suci Allah', 'Tiada daya selain Allah'], answer: 0 },
      { q: '2. Amalan apa yang dianjurkan sebelum tidur untuk menenangkan jiwa?', options: ['Berwudhu dan berdoa sebelum tidur', 'Begadang menatap layar', 'Memendam marah'], answer: 0 },
      { q: '3. Kalimat zikir "Hasbunallah wa ni\'mal wakil" mengandung makna...', options: ['Cukuplah Allah sebagai Penolong kami', 'Mohon ampun kepada Allah', 'Salam sejahtera'], answer: 0 },
      { q: '4. Bacaan "Astaghfirullah" adalah permohonan...', options: ['Ampunan kepada Allah', 'Rezeki berlimpah', 'Kemenangan perang'], answer: 0 },
      { q: '5. Shalat wajib yang dikerjakan pada waktu subuh terdiri dari...', options: ['2 rakaat', '3 rakaat', '4 rakaat'], answer: 0 },
      { q: '6. Sifat wajib bagi Allah yang berarti Maha Mendengar adalah...', options: ['As-Sami\'', 'Al-Basir', 'Al-Alim'], answer: 0 },
      { q: '7. Surah pertama dalam Al-Qur\'an adalah...', options: ['Al-Fatihah', 'Al-Baqarah', 'An-Nas'], answer: 0 },
      { q: '8. Rukun Islam yang kelima adalah...', options: ['Haji ke Baitullah bagi yang mampu', 'Puasa Ramadhan', 'Membayar zakat'], answer: 0 },
      { q: '9. Ucapan "Subhanallah" berarti...', options: ['Maha Suci Allah', 'Allah Maha Besar', 'Segala puji bagi Allah'], answer: 0 },
      { q: '10. Sikap husnudzan kepada Allah artinya...', options: ['Berbaik sangka kepada Allah', 'Meragukan takdir', 'Berputus asa'], answer: 0 }
    ]
  },
  {
    nama: 'Paket 2',
    soal: [
      { q: '1. Rukun Iman yang pertama adalah iman kepada...', options: ['Allah SWT', 'Malaikat', 'Kitab-kitab'], answer: 0 },
      { q: '2. Nabi terakhir yang diutus oleh Allah SWT adalah...', options: ['Nabi Muhammad SAW', 'Nabi Ibrahim AS', 'Nabi Musa AS'], answer: 0 },
      { q: '3. Waktu shalat Maghrib dikerjakan sebanyak...', options: ['3 rakaat', '2 rakaat', '4 rakaat'], answer: 0 },
      { q: '4. Bacaan "Allahu Akbar" memiliki arti...', options: ['Allah Maha Besar', 'Maha Suci Allah', 'Dengan menyebut nama Allah'], answer: 0 },
      { q: '5. Membantu sesama dengan senyum dan tutur kata lembut termasuk...', options: ['Sedekah', 'Riya', 'Sombong'], answer: 0 },
      { q: '6. Kitab suci yang diturunkan kepada Nabi Muhammad SAW adalah...', options: ['Al-Qur\'an', 'Taurat', 'Injil'], answer: 0 },
      { q: '7. Tawakal artinya berserah diri kepada Allah setelah...', options: ['Berikhtiar dan berdoa', 'Tidak berusaha sama sekali', 'Menyalahkan orang lain'], answer: 0 },
      { q: '8. Malaikat yang bertugas menyampaikan wahyu adalah...', options: ['Jibril', 'Mikail', 'Israfil'], answer: 0 },
      { q: '9. Zikir "Laa hawla wa laa quwwata illa billah" mengingatkan bahwa...', options: ['Tiada daya dan upaya selain dengan pertolongan Allah', 'Manusia bisa segalanya sendiri', 'Kesulitan tidak ada akhirnya'], answer: 0 },
      { q: '10. Salah satu adab menuntut ilmu dalam Islam adalah...', options: ['Niat ikhlas karena Allah dan rendah hati', 'Ingin dipuji banyak orang', 'Meremehkan nasihat'], answer: 0 }
    ]
  },
  {
    nama: 'Paket 3',
    soal: [
      { q: '1. Puasa wajib di bulan Ramadhan dilaksanakan selama...', options: ['Satu bulan penuh', 'Tiga hari', 'Satu minggu'], answer: 0 },
      { q: '2. Arti dari "Bismillahirrahmanirrahim" diawali dengan...', options: ['Dengan menyebut nama Allah', 'Segala puji bagi Allah', 'Ya Tuhan kami'], answer: 0 },
      { q: '3. Sifat sabar dalam menghadapi ujian membantu hati untuk...', options: ['Tetap tenang dan tidak tergesa-gesa', 'Mudah marah', 'Menyerah pada keadaan'], answer: 0 },
      { q: '4. Shalat Isya dikerjakan sebanyak...', options: ['4 rakaat', '2 rakaat', '3 rakaat'], answer: 0 },
      { q: '5. Memaafkan kesalahan orang lain dapat mendatangkan...', options: ['Ketenangan hati dan rahmat Allah', 'Permusuhan panjang', 'Rasa dendam'], answer: 0 },
      { q: '6. Asmaul Husna "Ar-Rahman" berarti...', options: ['Maha Pengasih', 'Maha Perkasa', 'Maha Bijaksana'], answer: 0 },
      { q: '7. Sebelum makan dan minum, dianjurkan membaca...', options: ['Bismillah', 'Alhamdulillah saja', 'Salam'], answer: 0 },
      { q: '8. Qana\'ah dalam kehidupan sehari-hari berarti...', options: ['Merasa cukup dan ridha atas karunia Allah', 'Selalu iri dengan milik orang lain', 'Boros berlebihan'], answer: 0 },
      { q: '9. Hari Jumat bagi umat Islam memiliki keutamaan...', options: ['Memperbanyak shalawat dan doa', 'Dilarang berzikir', 'Tidak ada ibadah khusus'], answer: 0 },
      { q: '10. Menjaga amanah dan berkata jujur merupakan tanda...', options: ['Akhlak terpuji', 'Kelalaian', 'Ketidakpedulian'], answer: 0 }
    ]
  }
];

const QUIZ_HISTORY_KEY = 'ruangTenang_quizHistory_v1';

let packIndex = 0;
let quizIdx = 0;
let quizScore = 0;
let quizStreak = 0;
let currentQuestionCorrect = false;
let solvedInCurrentPack = new Set();

const quizPackBadge = document.getElementById('quizPackBadge');
const quizProgressLabel = document.getElementById('quizProgressLabel');
const quizStreakBadge = document.getElementById('quizStreakBadge');
const quizScoreLabel = document.getElementById('quizScoreLabel');
const quizQuestion = document.getElementById('quizQuestion');
const quizOptions = document.getElementById('quizOptions');
const quizFeedback = document.getElementById('quizFeedback');
const nextQuizBtn = document.getElementById('nextQuizBtn');
const quizHistoryList = document.getElementById('quizHistoryList');

const quizCharacterCard = document.getElementById('quizCharacterCard');
const charEyesNormal = document.getElementById('charEyesNormal');
const charEyesHappy = document.getElementById('charEyesHappy');
const charEyesSad = document.getElementById('charEyesSad');
const charMouth = document.getElementById('charMouth');
const charSparkles = document.getElementById('charSparkles');
const charMoodLabel = document.getElementById('charMoodLabel');

function setCharacterMood(mood, labelText) {
  if (!quizCharacterCard) return;
  quizCharacterCard.classList.remove('mood-neutral', 'mood-happy', 'mood-sad');
  quizCharacterCard.classList.add(`mood-${mood}`);

  charEyesNormal.style.display = mood === 'neutral' ? 'inline' : 'none';
  charEyesHappy.style.display = mood === 'happy' ? 'inline' : 'none';
  charEyesSad.style.display = mood === 'sad' ? 'inline' : 'none';
  charSparkles.style.display = mood === 'happy' ? 'inline' : 'none';

  if (mood === 'happy') {
    charMouth.setAttribute('d', 'M50 70 Q60 80 70 70');
  } else if (mood === 'sad') {
    charMouth.setAttribute('d', 'M51 76 Q60 69 69 76');
  } else {
    charMouth.setAttribute('d', 'M52 72 Q60 76 68 72');
  }

  if (charMoodLabel && labelText) {
    charMoodLabel.textContent = labelText;
  }
}

function getQuizHistory() {
  try {
    return JSON.parse(localStorage.getItem(QUIZ_HISTORY_KEY)) || [];
  } catch (_) {
    return [];
  }
}

function addQuizHistoryEntry({ soal, pilihan, benar, paket }) {
  const list = getQuizHistory();
  list.unshift({
    soal,
    pilihan,
    benar,
    paket,
    waktu: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
  });
  localStorage.setItem(QUIZ_HISTORY_KEY, JSON.stringify(list));
  renderQuizHistory();
}

function renderQuizHistory() {
  if (!quizHistoryList) return;
  const list = getQuizHistory();
  quizHistoryList.innerHTML = '';

  if (list.length === 0) {
    quizHistoryList.innerHTML = '<p class="muted">Belum ada histori jawaban kuis.</p>';
    return;
  }

  list.slice(0, 12).forEach((entry) => {
    const row = document.createElement('div');
    row.className = 'quiz-history-item';
    row.innerHTML = `
      <div>
        <div class="muted" style="font-size:0.75rem;">${entry.paket} • ${entry.waktu}</div>
        <div style="font-weight:600; margin-top:0.15rem;">${entry.soal}</div>
        <div class="muted" style="font-size:0.84rem; margin-top:0.15rem;">Jawabanmu: ${entry.pilihan}</div>
      </div>
      <span class="${entry.benar ? 'status-tag-benar' : 'status-tag-salah'}">${entry.benar ? '✓ Benar' : '✕ Salah'}</span>
    `;
    quizHistoryList.appendChild(row);
  });
}

function syncQuizStats() {
  const pack = quizPacks[packIndex];
  if (quizPackBadge) quizPackBadge.textContent = `Kuis Islami • ${pack.nama} (10 Soal)`;
  if (quizProgressLabel) quizProgressLabel.textContent = `Soal ${quizIdx + 1} / ${pack.soal.length}`;
  if (quizStreakBadge) quizStreakBadge.textContent = `Streak: ${quizStreak}`;
  if (quizScoreLabel) quizScoreLabel.textContent = `Skor: ${quizScore}`;
}

function renderQuiz() {
  const pack = quizPacks[packIndex];
  const item = pack.soal[quizIdx];
  currentQuestionCorrect = false;

  syncQuizStats();
  setCharacterMood('neutral', 'Siap Menjawab');
  quizQuestion.textContent = item.q;
  quizFeedback.textContent = '';
  quizFeedback.classList.remove('is-wrong');
  quizOptions.innerHTML = '';
  nextQuizBtn.disabled = true;
  nextQuizBtn.style.opacity = '0.55';

  item.options.forEach((opt, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'quiz-option-btn';
    btn.textContent = opt;

    btn.addEventListener('click', () => {
      if (currentQuestionCorrect) return;

      if (idx === item.answer) {
        currentQuestionCorrect = true;
        solvedInCurrentPack.add(quizIdx);
        quizScore += 10;
        quizStreak += 1;
        syncQuizStats();

        btn.classList.add('correct-picked');
        quizOptions.querySelectorAll('.quiz-option-btn').forEach((b) => {
          b.disabled = true;
        });

        quizFeedback.classList.remove('is-wrong');
        nextQuizBtn.disabled = false;
        nextQuizBtn.style.opacity = '1';
        playChime(587.33 + Math.min(quizStreak * 25, 200));

        addQuizHistoryEntry({
          soal: item.q,
          pilihan: opt,
          benar: true,
          paket: pack.nama
        });

        if (solvedInCurrentPack.size === pack.soal.length) {
          setCharacterMood('happy', 'Semua Benar! Hebat!');
          quizFeedback.textContent = `MasyaAllah! Semua ${pack.soal.length} soal di ${pack.nama} berhasil dijawab benar (Streak: ${quizStreak}). Klik "Pertanyaan Berikutnya" untuk masuk ke paket soal baru!`;
          nextQuizBtn.textContent = 'Lanjut ke Paket Soal Baru';
        } else {
          setCharacterMood('happy', `Benar! Streak ${quizStreak}`);
          quizFeedback.textContent = `Jawaban tepat! Streak-mu sekarang ${quizStreak}. Klik "Pertanyaan Berikutnya" untuk lanjut.`;
          nextQuizBtn.textContent = 'Pertanyaan Berikutnya';
        }
      } else {
        quizStreak = 0;
        syncQuizStats();
        btn.classList.add('wrong-picked');
        setCharacterMood('sad', 'Kurang Tepat • Coba Lagi');
        quizFeedback.classList.add('is-wrong');
        quizFeedback.textContent = 'Jawaban belum tepat. Coba ulangi menjawab soal ini sampai benar!';
        playPopSound();

        addQuizHistoryEntry({
          soal: item.q,
          pilihan: opt,
          benar: false,
          paket: pack.nama
        });
      }
    });

    quizOptions.appendChild(btn);
  });
}

function switchToNextQuizPack() {
  packIndex = (packIndex + 1) % quizPacks.length;
  quizIdx = 0;
  solvedInCurrentPack = new Set();
  nextQuizBtn.textContent = 'Pertanyaan Berikutnya';
  renderQuiz();
}

nextQuizBtn?.addEventListener('click', () => {
  if (!currentQuestionCorrect) {
    setCharacterMood('sad', 'Ulangi Dulu Ya');
    quizFeedback.classList.add('is-wrong');
    quizFeedback.textContent = 'Silakan jawab soal ini dengan benar terlebih dahulu sebelum lanjut.';
    return;
  }

  const pack = quizPacks[packIndex];
  if (solvedInCurrentPack.size === pack.soal.length) {
    switchToNextQuizPack();
    return;
  }

  quizIdx = (quizIdx + 1) % pack.soal.length;
  renderQuiz();
});

document.getElementById('newQuizSetBtn')?.addEventListener('click', switchToNextQuizPack);

document.getElementById('clearQuizHistoryBtn')?.addEventListener('click', () => {
  localStorage.removeItem(QUIZ_HISTORY_KEY);
  renderQuizHistory();
});

renderQuiz();
renderQuizHistory();

// --- RUANG CURHAT + BALASAN PENENANG HATI ---
const CURHAT_KEY = 'ruangTenang_curhat_v1';
const curhatInput = document.getElementById('curhatInput');
const curhatReplyText = document.getElementById('curhatReplyText');
const curhatHistoryList = document.getElementById('curhatHistoryList');

const warmReplies = [
  'Peluk hangat untukmu hari ini. Perasaanmu valid, dan kamu tidak harus menyelesaikan semuanya sekaligus malam ini. Istirahatlah sebentar, hatimu layak merasa tenang.',
  'Terima kasih sudah berani mengeluarkan isi hatimu. Badai di pikiran selalu tampak lebih besar saat dipendam sendiri—pelan-pelan semuanya pasti ada jalannya.',
  'Kamu sudah berusaha sebaik yang kamu bisa dengan tenaga yang kamu punya hari ini. Lepaskan beban yang tidak bisa kamu kendalikan, dan beri ruang untuk hatimu bernapas.',
  'Tidak apa-apa kalau hari ini terasa berat. Bahkan langit pun kadang berawan sebelum kembali cerah. Pelan-pelan saja, kamu sedang bertumbuh.'
];

function generateWarmReply(text) {
  const lower = text.toLowerCase();
  if (lower.includes('capek') || lower.includes('lelah') || lower.includes('cape')) {
    return 'Wajar banget kalau kamu merasa capek. Tubuh dan pikiranmu juga butuh jeda. Rehatkan dulu sejenak, minum air putih, dan biarkan malam ini menenangkan langkahmu.';
  }
  if (lower.includes('sedih') || lower.includes('nangis') || lower.includes('kecewa')) {
    return 'Rasa sedih itu tanda kamu punya hati yang peduli. Tidak perlu buru-buru memaksa tersenyum—izinkan hatimu lega pelan-pelan, dan ingat bahwa ada kebaikan yang sedang menantimu.';
  }
  if (lower.includes('kesal') || lower.includes('marah') || lower.includes('emosi')) {
    return 'Kesal dan jengkel itu manusiawi saat keadaan tidak sesuai harapan. Coba tarik napas 4 detik, hembuskan pelan 6 detik, lalu lepaskan emosi itu di mini-game di sebelah supaya dadamu terasa lebih plong.';
  }
  if (lower.includes('takut') || lower.includes('cemas') || lower.includes('khawatir')) {
    return 'Kekhawatiran sering menakut-nakuti kita sebelum waktunya tiba. Fokus saja pada satu langkah kecil yang bisa kamu lakukan hari ini, dan serahkan sisanya dengan ikhlas.';
  }
  return warmReplies[Math.floor(Math.random() * warmReplies.length)];
}

function renderCurhatHistory() {
  if (!curhatHistoryList) return;
  const list = JSON.parse(localStorage.getItem(CURHAT_KEY)) || [];
  curhatHistoryList.innerHTML = '';

  list.slice(0, 4).forEach((item) => {
    const div = document.createElement('div');
    div.className = 'curhat-entry';
    div.innerHTML = `
      <div class="muted" style="font-size:0.76rem; margin-bottom:0.2rem;">${item.waktu}</div>
      <div>${item.curhat}</div>
      <div class="curhat-entry-reply">${item.balasan}</div>
    `;
    curhatHistoryList.appendChild(div);
  });
}

document.getElementById('sendCurhatBtn')?.addEventListener('click', () => {
  const teks = curhatInput.value.trim();
  if (!teks) {
    curhatReplyText.textContent = 'Tuliskan dulu apa yang sedang kamu rasakan di kolom di atas ya.';
    return;
  }

  const balasan = generateWarmReply(teks);
  curhatReplyText.textContent = balasan;
  playChime(659.25);

  const list = JSON.parse(localStorage.getItem(CURHAT_KEY)) || [];
  list.unshift({
    curhat: teks,
    balasan,
    waktu: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
  });
  localStorage.setItem(CURHAT_KEY, JSON.stringify(list));
  curhatInput.value = '';
  renderCurhatHistory();
});

document.getElementById('clearCurhatHistoryBtn')?.addEventListener('click', () => {
  localStorage.removeItem(CURHAT_KEY);
  renderCurhatHistory();
});

renderCurhatHistory();

// --- MINI-GAME LEPAS EMOSI 1: TULIS & HANCURKAN ---
const smashTextInput = document.getElementById('smashTextInput');
const smashBtn = document.getElementById('smashBtn');
const smashArena = document.getElementById('smashArena');
const smashDisplayText = document.getElementById('smashDisplayText');
const smashCountEl = document.getElementById('smashCount');
let smashTotal = 0;

smashTextInput?.addEventListener('input', () => {
  const val = smashTextInput.value.trim();
  smashDisplayText.textContent = val || 'Siap dilepaskan';
});

smashBtn?.addEventListener('click', () => {
  const raw = (smashTextInput.value || smashDisplayText.textContent || 'Beban hari ini').trim();
  if (!raw || raw === 'Siap dilepaskan') {
    smashDisplayText.textContent = 'Ketik sesuatu dulu untuk dihancurkan!';
    return;
  }

  playPopSound();
  smashTotal += 1;
  smashCountEl.textContent = String(smashTotal);
  smashDisplayText.textContent = '';

  const pieces = raw.split(/\s+/).length > 1 ? raw.split(/\s+/) : raw.split('');
  pieces.slice(0, 14).forEach((piece) => {
    const shard = document.createElement('span');
    shard.className = 'shard';
    shard.textContent = piece;
    shard.style.left = '50%';
    shard.style.top = '50%';
    const dx = `${(Math.random() - 0.5) * 260}px`;
    const dy = `${(Math.random() - 0.5) * 160}px`;
    const rot = `${(Math.random() - 0.5) * 140}deg`;
    shard.style.setProperty('--dx', dx);
    shard.style.setProperty('--dy', dy);
    shard.style.setProperty('--rot', rot);
    smashArena.appendChild(shard);
    setTimeout(() => shard.remove(), 900);
  });

  smashTextInput.value = '';
  setTimeout(() => {
    if (!smashTextInput.value.trim()) {
      smashDisplayText.textContent = 'Sudah hancur & terlepas. Tarik napas lega!';
    }
  }, 450);
});

// --- MINI-GAME LEPAS EMOSI 2: PECAHKAN GELEMBUNG RESAH ---
const bubbleArena = document.getElementById('bubbleArena');
const popCountEl = document.getElementById('popCount');
const spawnBubblesBtn = document.getElementById('spawnBubblesBtn');
let popTotal = 0;

const bubbleLabels = ['Kesal', 'Capek', 'Cemas', 'Overthink', 'Jengkel', 'Beban', 'Lelah', 'Ruwet'];

function createEmotionBubble() {
  if (!bubbleArena) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'emotion-bubble';
  btn.textContent = bubbleLabels[Math.floor(Math.random() * bubbleLabels.length)];
  const x = 16 + Math.random() * 68;
  const y = 22 + Math.random() * 58;
  btn.style.left = `${x}%`;
  btn.style.top = `${y}%`;

  btn.addEventListener('click', () => {
    playPopSound();
    popTotal += 1;
    popCountEl.textContent = String(popTotal);
    btn.remove();
    if (bubbleArena.querySelectorAll('.emotion-bubble').length < 3) {
      createEmotionBubble();
    }
  });

  bubbleArena.appendChild(btn);
}

function populateBubbles(count = 6) {
  if (!bubbleArena) return;
  bubbleArena.innerHTML = '';
  for (let i = 0; i < count; i++) {
    createEmotionBubble();
  }
}

spawnBubblesBtn?.addEventListener('click', () => populateBubbles(6));
populateBubbles(6);

// --- MINI-GAME RELAKSASI: RIAK AIR TENANG ---
const ripplePond = document.getElementById('ripplePond');
const rippleCountEl = document.getElementById('rippleCount');
const clearRippleBtn = document.getElementById('clearRippleBtn');
let rippleTotal = 0;

ripplePond?.addEventListener('click', (e) => {
  const rect = ripplePond.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  const ring = document.createElement('span');
  ring.className = 'water-ring';
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ripplePond.appendChild(ring);
  setTimeout(() => ring.remove(), 1650);

  rippleTotal += 1;
  rippleCountEl.textContent = String(rippleTotal);
  playChime(chimeNotes[rippleTotal % chimeNotes.length]);
});

clearRippleBtn?.addEventListener('click', () => {
  ripplePond.querySelectorAll('.water-ring').forEach((r) => r.remove());
  rippleTotal = 0;
  rippleCountEl.textContent = '0';
});