class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  init() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) this.ctx = new AudioContext();
    }
  }

  playTone(freq, type = 'sine', duration = 0.1, gainVal = 0.1) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {
      console.warn("Audio error:", e);
    }
  }

  playAdSpawn() { this.playTone(240, 'sawtooth', 0.10, 0.07); }
  playCleanSuccess() { this.playTone(587.33, 'sine', 0.15, 0.08); }
  playDamage() { this.playTone(120, 'sawtooth', 0.12, 0.08); }
  playBossHit() { this.playTone(880, 'sine', 0.1, 0.12); }
  playBiteWarning() { this.playTone(660, 'square', 0.09, 0.06); }

  playGameOver() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    [280, 220, 160, 100].forEach((freq, idx) => {
      setTimeout(() => { this.playTone(freq, 'sawtooth', 0.25, 0.12); }, idx * 90);
    });
  }
}

const sound = new SoundFX();

function toggleAudio() {
  sound.enabled = !sound.enabled;
  const icon = document.getElementById('audioIcon');
  if (sound.enabled) icon.className = "fa-solid fa-volume-high text-blue-700";
  else icon.className = "fa-solid fa-volume-xmark text-red-600";
}

/* ==========================================================================
   CONTEÚDO E PALETAS DE JANELAS WINDOWS XP (POSITIVOS E NEGATIVOS)
   ========================================================================== */
const BAD_AD_PALETTES = [
  {
    headerTitle: "Local Disk (C:) - Alerta de Acesso",
    bodyBg: "bg-[#ece9d8]",
    acceptBtn: "xp-button text-red-900 font-bold px-3 py-1",
    refuseBtn: "xp-button font-bold px-3 py-1"
  },
  {
    headerTitle: "Aviso Crítico do Sistema #0x889",
    bodyBg: "bg-[#f0ebe0]",
    acceptBtn: "xp-button text-red-900 font-bold px-3 py-1",
    refuseBtn: "xp-button font-bold px-3 py-1"
  }
];

const REAL_BAD_AD_MESSAGES = [
  "C:\\Restricted is not accessible. Access is denied.",
  "Detectamos 14 vírus tentando comprometer seus arquivos!",
  "Atenção: Sua memória RAM está em 99%. Clique para otimizar!",
  "Sua conexão com a internet está desprotegida!"
];

const REAL_GOOD_AD_TITLES = [
  "🛡️ VerificaLinks - Proteção Ativa",
  "✨ VerificaLinks Security Scan"
];

const REAL_GOOD_AD_MESSAGES = [
  "Ativar o protocolo de limpeza do VerificaLinks para remover 1 anúncio ruim?",
  "VerificaLinks: Executar desinfecção do sistema agora?"
];

const AD_LIFETIME = 7000;      // ms que um anúncio fica na tela antes de sumir sozinho
const HYDRA_WARNING_TIME = 3000; // ms do aviso antes da luta contra a Hydra

// ===== PERIGO DA HYDRA (ajuste aqui) =====
// Antes a luta era só clicar nas janelas: nada acontecia além do relógio de 20s.
const HYDRA = {
  NORMAL: {
    headInfect: 0.6,   // infecção por segundo de CADA cabeça aberta (as cabeças se multiplicam!)
    firstBite: 1500,   // ms até a primeira mordida
    biteEvery: 2500,   // ms entre uma cabeça começar a morder e a próxima
    biteWindow: 2000,  // ms para fechar a cabeça vermelha antes da mordida
    biteDamage: 14,    // infecção de cada mordida (e a Hydra recupera 1 de vida)
    maxBiting: 1,      // quantas cabeças podem estar mordendo ao mesmo tempo
    victoryHeal: 25    // quanto a infecção cai ao vencer
  },
  INFECTED: {
    headInfect: 0.8,
    firstBite: 1000,
    biteEvery: 1900,
    biteWindow: 1500,
    biteDamage: 16,
    maxBiting: 2,
    victoryHeal: 20
  }
};
function hydraCfg() { return HYDRA[state.gameMode] || HYDRA.NORMAL; }

function escapeHTML(text) {
  return String(text ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

/* ==========================================================================
   MÁQUINA DE ESTADOS DO JOGO E CHEFÃO VÍRUS HYDRA
   ========================================================================== */
const state = {
  active: false,
  paused: false,
  gameMode: 'NORMAL',
  score: 0,
  survivalSeconds: 0,
  level: 1,
  nickname: 'CyberAgent',
  infectionLevel: 0,
  mousePos: { x: -1000, y: -1000 },
  cursorHistory: [],
  initialSpawnInterval: 2200,
  secondClockId: null,
  gameLoopId: null,
  lastFrameTime: 0,
  nextSpawnIn: 0,
  noticeTimeoutId: null,
  pausedBeforeHomeModal: false,
  activePopups: [],
  nextPopupId: 1,
  barColorTimeoutId: null,

  // MAQUINA DE ESTADOS DO CHEFÃO HYDRA
  bossState: {
    active: false,
    warning: false,
    warningLeft: 0,
    timer: 20.0,
    totalHealth: 12,
    currentHealth: 12,
    bossCount: 0,
    bossDefeatedCount: 0,
    nextBossTargetTime: 45
  },
  truceTimer: 0
};

const playArea = document.getElementById('playArea');
const dangerOverlay = document.getElementById('dangerOverlay');
const floatingNotice = document.getElementById('floatingNotice');
const cursorCanvas = document.getElementById('cursorCanvas');
const ctx = cursorCanvas.getContext('2d');

function resizeCanvas() {
  cursorCanvas.width = window.innerWidth;
  cursorCanvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

window.addEventListener('mousemove', (e) => {
  state.mousePos.x = e.clientX;
  state.mousePos.y = e.clientY;
});

// Trocar de aba ou minimizar pausa o jogo
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.active && !state.paused) {
    setPaused(true);
    showNotice("JOGO PAUSADO");
  }
});

function clearCursorCanvas() {
  ctx.clearRect(0, 0, cursorCanvas.width, cursorCanvas.height);
}

// Relógio do jogo: spawns, vida dos anúncios, aviso e tempo da Hydra só andam com o jogo rodando.
// Antes cada um tinha seu próprio setTimeout/setInterval, que não pausava e sobrevivia ao reinício.
function updateGameClock(ms) {
  const boss = state.bossState;

  if (boss.warning) {
    boss.warningLeft -= ms;
    if (boss.warningLeft <= 0) {
      if (boss.warningEl && boss.warningEl.parentNode) boss.warningEl.remove();
      boss.warningEl = null;
      boss.warning = false;
      startHydraBossBattle();
    }
    return;
  }

  if (boss.active) {
    const h = hydraCfg();
    boss.timer = Math.max(0, boss.timer - ms / 1000);

    // Cada cabeça aberta infecta o sistema (cortar uma faz nascer duas, então é preciso ser rápido)
    const heads = state.activePopups.filter(p => p.isBoss);
    if (heads.length) increaseInfection(h.headInfect * heads.length * ms / 1000, false);
    if (!state.active) return;

    updateHydraBites(ms, heads, h);
    if (!state.active) return;

    updateBossHealthHUD();
    if (boss.timer <= 0) {
      triggerGameOver("VÍRUS HYDRA SOBRECARREGOU O SISTEMA!", "O tempo de 20s esgotou antes de derrotar o chefão.");
    }
    return;
  }

  state.nextSpawnIn -= ms;
  if (state.nextSpawnIn <= 0) {
    spawnAdDirectly(Math.random() < 0.22);
    state.nextSpawnIn = Math.max(0, state.nextSpawnIn + calculateSpawnInterval());
  }

  for (const pop of [...state.activePopups]) {
    if (pop.isBoss) continue;
    pop.lifeLeft -= ms;
    if (pop.lifeLeft <= 0) destroyAdSilently(pop.id);
  }
}

// Mordidas: de tempos em tempos uma cabeça fica vermelha, vai para a frente e mostra a contagem.
// Se não for fechada a tempo, ela morde (infecção) e a Hydra recupera 1 de vida.
function updateHydraBites(ms, heads, h) {
  const boss = state.bossState;

  for (const head of heads) {
    if (!(head.biteLeft > 0)) continue;
    head.biteLeft -= ms;
    if (head.biteLeft <= 0) {
      hydraBite(head, h);
      if (!state.active) return;
    } else {
      const title = head.element.querySelector('.hydra-title');
      const text = `⚠ MORDIDA EM ${(head.biteLeft / 1000).toFixed(1)}s`;
      if (title && title.textContent !== text) title.textContent = text;
      const bar = head.element.querySelector('.hydra-bite-bar > div');
      if (bar) bar.style.width = `${Math.max(0, head.biteLeft / h.biteWindow * 100).toFixed(1)}%`;
    }
  }

  boss.biteTimer -= ms;
  if (boss.biteTimer <= 0) {
    const biting = heads.filter(p => p.biteLeft > 0).length;
    const calm = heads.filter(p => !(p.biteLeft > 0));
    if (biting < h.maxBiting && calm.length) {
      startHydraBite(calm[Math.floor(Math.random() * calm.length)], h);
    }
    // a partir da 2ª Hydra, as mordidas vêm mais rápido
    boss.biteTimer = h.biteEvery * (boss.bossDefeatedCount > 0 ? 0.85 : 1);
  }
}

function startHydraBite(head, h) {
  head.biteLeft = h.biteWindow;
  head.element.classList.add('hydra-biting');
  head.element.style.zIndex = '36'; // vai para a frente das outras cabeças, para dar para clicar
  sound.playBiteWarning();
}

function stopHydraBite(head) {
  head.biteLeft = 0;
  head.element.classList.remove('hydra-biting');
  head.element.style.zIndex = '';
  const title = head.element.querySelector('.hydra-title');
  if (title) title.textContent = '🐉 Vírus Hydra Alpha';
}

function hydraBite(head, h) {
  const boss = state.bossState;
  stopHydraBite(head);
  boss.currentHealth = Math.min(boss.totalHealth, boss.currentHealth + 1);
  updateBossHealthHUD();
  sound.playDamage();
  spawnFloatingParticles("💀", head.x + head.w / 2, head.y + head.h / 2, "text-red-600", 4);
  showNotice(`🐉 A HYDRA MORDEU! +${h.biteDamage}% de infecção e ela recuperou vida`);
  increaseInfection(h.biteDamage, true);
}

function renderGameLoop() {
  if (!state.active) return;

  const now = performance.now();
  const dt = state.lastFrameTime ? Math.min(250, Math.max(0, now - state.lastFrameTime)) : 0;
  state.lastFrameTime = now;

  if (!state.paused) {
    ctx.clearRect(0, 0, cursorCanvas.width, cursorCanvas.height);

    if (state.mousePos.x >= 0 && state.mousePos.y >= 0) {
      const { x, y } = state.mousePos;
      ctx.save();
      ctx.strokeStyle = state.gameMode === 'INFECTED' ? '#dc2626' : '#0058e6';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    updateGameClock(dt);
  }

  if (state.active) {
    state.gameLoopId = requestAnimationFrame(renderGameLoop);
  }
}

function switchMenuTab(tabName) {
  const btnModes = document.getElementById('tabBtnModes');
  const btnRecords = document.getElementById('tabBtnRecords');
  const contentModes = document.getElementById('tabContentModes');
  const contentRecords = document.getElementById('tabContentRecords');

  btnModes.className = "xp-button font-bold px-3 py-1 text-xs opacity-75";
  btnRecords.className = "xp-button font-bold px-3 py-1 text-xs opacity-75";

  contentModes.classList.add('hidden');
  contentRecords.classList.add('hidden');

  if (tabName === 'MODES') {
    btnModes.className = "xp-button font-bold px-3 py-1 text-xs";
    contentModes.classList.remove('hidden');
  } else if (tabName === 'RECORDS') {
    btnRecords.className = "xp-button font-bold px-3 py-1 text-xs";
    contentRecords.classList.remove('hidden');
    renderScoreLogTable();
  }
}

function selectGameMode(mode) {
  state.gameMode = mode;
  const cardNormal = document.getElementById('cardModeNormal');
  const cardInfected = document.getElementById('cardModeInfected');

  if (mode === 'NORMAL') {
    cardNormal.className = "xp-window-box p-3 cursor-pointer hover:bg-white transition flex flex-col justify-between border-2 border-blue-600 opacity-100";
    cardInfected.className = "xp-window-box p-3 cursor-pointer hover:bg-white transition flex flex-col justify-between opacity-60";
  } else {
    cardNormal.className = "xp-window-box p-3 cursor-pointer hover:bg-white transition flex flex-col justify-between opacity-60";
    cardInfected.className = "xp-window-box p-3 cursor-pointer hover:bg-white transition flex flex-col justify-between border-2 border-red-600 opacity-100";
  }
}

function startGame() {
  const inputNick = document.getElementById('inputNickname').value.trim();
  if (inputNick) state.nickname = inputNick;

  document.getElementById('hudNickname').innerText = state.nickname;
  document.getElementById('startModal').classList.add('hidden');
  document.getElementById('gameOverModal').classList.add('hidden');
  document.getElementById('bossVictoryModal').classList.add('hidden');
  document.getElementById('homeConfirmModal').classList.add('hidden');

  state.active = true;
  setPaused(false);
  state.score = 0;
  state.survivalSeconds = 0;
  state.level = 1;
  state.infectionLevel = 0;
  state.truceTimer = 0;
  
  if (state.gameMode === 'INFECTED') {
    state.initialSpawnInterval = 1400;
  } else {
    state.initialSpawnInterval = 2200;
  }

  // Estado novo do chefão. Os timers antigos não existem mais (tudo anda pelo relógio do jogo),
  // então reiniciar no meio da luta não leva mais a um game over "fantasma" 20s depois.
  state.bossState = {
    active: false,
    warning: false,
    warningLeft: 0,
    warningEl: null,
    timer: 20.0,
    totalHealth: 12,
    currentHealth: 12,
    bossCount: 0,
    bossDefeatedCount: 0,
    nextBossTargetTime: 45
  };

  document.getElementById('bossHUDBar').classList.add('hidden');
  dangerOverlay.className = "absolute inset-0 pointer-events-none z-0";
  hideNotice();

  clearAllGameElements();
  updateHUD();

  sound.init();
  state.lastFrameTime = 0;
  state.nextSpawnIn = 400;
  
  clearInterval(state.secondClockId);
  state.secondClockId = setInterval(gameSecondTick, 1000);

  cancelAnimationFrame(state.gameLoopId);
  state.gameLoopId = requestAnimationFrame(renderGameLoop);
}

function clearAllGameElements() {
  state.activePopups = [];
  playArea.innerHTML = '';
  // O aviso flutuante mora dentro da área de jogo; sem isto ele sumia da página na 1ª partida
  playArea.appendChild(floatingNotice);
}

function calculateSpawnInterval() {
  if (state.truceTimer > 0) return 3800;

  const modeFactor = state.gameMode === 'INFECTED' ? 0.75 : 1.0;
  const elapsedFactor = Math.min(0.70, (state.survivalSeconds * 0.01) + ((state.level - 1) * 0.06));
  return Math.max(550, state.initialSpawnInterval * (1 - elapsedFactor) * modeFactor);
}

function gameSecondTick() {
  if (!state.active || state.paused) return;

  state.survivalSeconds++;
  state.score += 1;

  if (state.truceTimer > 0) state.truceTimer--;

  if (state.survivalSeconds === state.bossState.nextBossTargetTime && !state.bossState.active && !state.bossState.warning) {
    triggerHydraBossSequence();
    return;
  }

  const interval = state.gameMode === 'INFECTED' ? 15 : 40;
  const calculatedLevel = Math.floor(state.survivalSeconds / interval) + 1;
  
  if (calculatedLevel !== state.level) {
    state.level = calculatedLevel;
    showNotice(`⚡ NÍVEL ${state.level}! DIFICULDADE AUMENTADA!`);
  }

  if (!state.bossState.active) {
    const badAdsCount = state.activePopups.filter(p => !p.isPositive && !p.isBoss).length;
    if (badAdsCount > 0) {
      const passiveInfectionGrowth = badAdsCount * (0.35 + (state.level * 0.12));
      increaseInfection(passiveInfectionGrowth, false);
    }
  }

  updateHUD();
}

function spawnAdDirectly(isPositive = false) {
  if (!state.active || state.bossState.active || state.bossState.warning) return;

  const rect = playArea.getBoundingClientRect();
  const w = Math.floor(Math.random() * 80) + 270;
  const h = Math.floor(Math.random() * 50) + 170;

  const maxX = Math.max(10, rect.width - w - 20);
  const maxY = Math.max(10, rect.height - h - 20);

  const x = Math.floor(Math.random() * maxX);
  const y = Math.floor(Math.random() * maxY);

  const popupId = state.nextPopupId++;
  const popEl = document.createElement('div');
  popEl.id = `popup-${popupId}`;
  
  let extraAnimClass = "ad-bounce-entry";
  if (state.survivalSeconds > 15) {
    const randEffect = Math.random();
    if (randEffect < 0.3) extraAnimClass += " animate-shake-gentle";
    else if (randEffect < 0.6) extraAnimClass += " animate-pulse-size";
  }

  if (isPositive) {
    popEl.className = `absolute xp-window-box xp-window-positive ${extraAnimClass} z-20 overflow-hidden flex flex-col justify-between`;
  } else {
    popEl.className = `absolute xp-window-box ${extraAnimClass} z-20 overflow-hidden flex flex-col justify-between`;
  }

  popEl.style.width = `${w}px`;
  popEl.style.height = `${h}px`;
  popEl.style.left = `${x}px`;
  popEl.style.top = `${y}px`;

  const shouldSwapButtons = (state.survivalSeconds > 15) && (Math.random() < 0.45);

  if (isPositive) {
    const title = REAL_GOOD_AD_TITLES[Math.floor(Math.random() * REAL_GOOD_AD_TITLES.length)];
    const msg = REAL_GOOD_AD_MESSAGES[Math.floor(Math.random() * REAL_GOOD_AD_MESSAGES.length)];

    const btnAcceptHTML = `<button onclick="handleGoodAdAccept(event, ${popupId})" class="xp-button font-bold text-xs px-3 py-1 text-emerald-900">ACEITAR</button>`;
    const btnRefuseHTML = `<button onclick="handleGoodAdRefuse(event, ${popupId})" class="xp-button font-bold text-xs px-3 py-1">RECUSAR</button>`;

    const buttonsHTML = shouldSwapButtons ? `${btnRefuseHTML}${btnAcceptHTML}` : `${btnAcceptHTML}${btnRefuseHTML}`;

    popEl.innerHTML = `
      <div class="xp-window-titlebar xp-titlebar-positive">
        <span class="truncate pr-2 font-bold">${title}</span>
        <button class="xp-close-btn" onclick="handleGoodAdRefuse(event, ${popupId})">X</button>
      </div>
      <div class="flex-1 p-3 text-center flex items-center justify-center font-sans text-xs text-slate-800 bg-[#ece9d8]">
        <p class="font-bold text-emerald-900">${msg}</p>
      </div>
      <div class="p-2 bg-[#e3dfce] border-t border-[#a0a0a0] flex justify-end gap-2">
        ${buttonsHTML}
      </div>
    `;
  } else {
    const palette = BAD_AD_PALETTES[Math.floor(Math.random() * BAD_AD_PALETTES.length)];
    const msg = REAL_BAD_AD_MESSAGES[Math.floor(Math.random() * REAL_BAD_AD_MESSAGES.length)];

    const btnAcceptHTML = `<button onclick="handleBadAdAccept(event, ${popupId})" class="${palette.acceptBtn}">ACEITAR</button>`;
    const btnRefuseHTML = `<button onclick="handleBadAdRefuse(event, ${popupId})" class="${palette.refuseBtn}">RECUSAR</button>`;

    const buttonsHTML = shouldSwapButtons ? `${btnRefuseHTML}${btnAcceptHTML}` : `${btnAcceptHTML}${btnRefuseHTML}`;

    popEl.innerHTML = `
      <div class="xp-window-titlebar">
        <span class="truncate pr-2 font-bold">${palette.headerTitle}</span>
        <button class="xp-close-btn" onclick="handleBadAdRefuse(event, ${popupId})">X</button>
      </div>
      <div class="flex-1 p-3 text-center flex items-center justify-center font-sans text-xs text-slate-800 ${palette.bodyBg}">
        <p class="font-bold text-red-800">${msg}</p>
      </div>
      <div class="p-2 bg-[#d8d4c0] border-t border-[#a0a0a0] flex justify-end gap-2">
        ${buttonsHTML}
      </div>
    `;
  }

  playArea.appendChild(popEl);
  sound.playAdSpawn();

  // Some sozinho depois de AD_LIFETIME de jogo (a pausa congela esse tempo)
  const popupData = { id: popupId, element: popEl, isPositive, isBoss: false, x, y, w, h, lifeLeft: AD_LIFETIME };
  state.activePopups.push(popupData);

  updateHUD();
}

function destroyAdSilently(popupId) {
  const idx = state.activePopups.findIndex(p => p.id === popupId);
  if (idx !== -1) {
    const pop = state.activePopups[idx];
    if (pop.element) {
      pop.element.classList.add('ad-fade-out');
      setTimeout(() => {
        if (pop.element && pop.element.parentNode) pop.element.remove();
      }, 400);
    }
    state.activePopups.splice(idx, 1);
  }
}

function triggerHydraBossSequence() {
  state.bossState.warning = true;
  state.bossState.warningLeft = HYDRA_WARNING_TIME;

  clearAllGameElements();
  state.infectionLevel = 0;
  updateHUD();

  const warningEl = document.createElement('div');
  warningEl.className = 'absolute xp-window-box z-50 overflow-hidden flex flex-col justify-between w-80 h-44 shadow-2xl';
  warningEl.style.left = `calc(50% - 160px)`;
  warningEl.style.top = `calc(50% - 88px)`;
  warningEl.innerHTML = `
    <div class="xp-window-titlebar bg-red-700">
      <span class="font-bold">⚠️ ALERTA DE SEGURANÇA MÁXIMA</span>
      <span class="xp-close-btn opacity-50">X</span>
    </div>
    <div class="flex-1 p-4 text-center flex flex-col items-center justify-center font-sans text-xs bg-[#ece9d8] text-red-800 font-bold">
      <p class="text-2xl mb-1">🐉</p>
      <p>ALERTA: O VÍRUS HYDRA INVADIU O SISTEMA!</p>
      <p class="text-[10px] text-slate-600 mt-1">Cada cabeça aberta infecta. Feche primeiro as vermelhas!</p>
      <p class="text-[10px] text-slate-600">Iniciando protocolo de combate em 3s...</p>
    </div>
  `;
  playArea.appendChild(warningEl);
  // A contagem de 3s anda no relógio do jogo (updateGameClock): pausa junto e some ao reiniciar
  state.bossState.warningEl = warningEl;
}

function startHydraBossBattle() {
  state.bossState.active = true;
  state.bossState.timer = 20.0;
  state.bossState.totalHealth = state.bossState.bossDefeatedCount === 0 ? 12 : 18;
  state.bossState.currentHealth = state.bossState.totalHealth;

  state.bossState.biteTimer = hydraCfg().firstBite;

  document.getElementById('bossHUDBar').classList.remove('hidden');
  updateBossHealthHUD();
  showNotice("🐉 Feche as cabeças rápido! Cada uma infecta, e as vermelhas mordem.");

  spawnHydraBossWindow();
}

function spawnHydraBossWindow() {
  if (!state.bossState.active) return;

  const rect = playArea.getBoundingClientRect();
  const w = 280;
  const h = 160;

  const x = Math.floor(Math.random() * Math.max(10, rect.width - w - 20));
  const y = Math.floor(Math.random() * Math.max(10, rect.height - h - 20));

  const popupId = state.nextPopupId++;
  const popEl = document.createElement('div');
  popEl.id = `popup-${popupId}`;
  popEl.className = 'absolute xp-window-box ad-bounce-entry z-30 overflow-hidden flex flex-col justify-between border-2 border-red-600';
  popEl.style.width = `${w}px`;
  popEl.style.height = `${h}px`;
  popEl.style.left = `${x}px`;
  popEl.style.top = `${y}px`;

  popEl.innerHTML = `
    <div class="xp-window-titlebar bg-red-800">
      <span class="hydra-title truncate pr-2 font-bold">🐉 Vírus Hydra Alpha</span>
      <button class="xp-close-btn" onclick="handleHydraClick(event, ${popupId})">X</button>
    </div>
    <div class="hydra-bite-bar"><div></div></div>
    <div class="flex-1 p-3 text-center flex flex-col justify-center items-center font-sans text-xs text-red-900 bg-[#ece9d8] font-bold">
      <p class="text-lg mb-1">🐉 🐍</p>
      <p>"Corte minha cabeça e nascerão mais duas!"</p>
    </div>
    <div class="p-2 bg-[#d8d4c0] border-t border-[#a0a0a0] flex justify-center">
      <button onclick="handleHydraClick(event, ${popupId})" class="xp-button font-bold text-xs px-6 py-1 text-red-900">OK</button>
    </div>
  `;

  playArea.appendChild(popEl);
  sound.playAdSpawn();

  const popupData = { id: popupId, element: popEl, isPositive: false, isBoss: true, x, y, w, h, biteLeft: 0 };
  state.activePopups.push(popupData);
}

function handleHydraClick(e, popupId) {
  if (e) e.stopPropagation();
  if (!state.active || state.paused || !state.bossState.active) return;

  sound.playBossHit();

  const idx = state.activePopups.findIndex(p => p.id === popupId);
  if (idx !== -1) {
    const pop = state.activePopups[idx];
    if (pop.biteLeft > 0) {
      state.score += 15;
      showNotice("🛡️ Mordida bloqueada! (+15 pts)");
    }
    if (pop.element && pop.element.parentNode) pop.element.remove();
    state.activePopups.splice(idx, 1);
  }

  state.bossState.currentHealth--;
  state.score += 25;
  updateBossHealthHUD();

  if (state.bossState.currentHealth <= 0) {
    winHydraBossBattle();
    return;
  }

  spawnHydraBossWindow();
  spawnHydraBossWindow();
}

function updateBossHealthHUD() {
  const timerTxt = document.getElementById('bossTimerTxt');
  const healthBar = document.getElementById('bossHealthBar');

  if (timerTxt) timerTxt.innerText = `${state.bossState.timer.toFixed(1)}s`;
  if (healthBar) {
    const pct = Math.max(0, (state.bossState.currentHealth / state.bossState.totalHealth) * 100);
    healthBar.style.width = `${pct}%`;
  }
}

function winHydraBossBattle() {
  state.bossState.active = false;
  state.bossState.bossDefeatedCount++;
  
  clearAllGameElements();
  document.getElementById('bossHUDBar').classList.add('hidden');

  sound.playCleanSuccess();
  state.score += 500;
  const heal = hydraCfg().victoryHeal;
  state.infectionLevel = Math.max(0, state.infectionLevel - heal);
  updateHUD();
  const healTxt = document.getElementById('victoryHealTxt');
  if (healTxt) healTxt.textContent = `${heal}%`;

  state.truceTimer = 5;
  state.bossState.nextBossTargetTime = state.survivalSeconds + 45;

  // O jogo fica pausado enquanto a janela de vitória está aberta
  // (antes o tempo, os pontos e a trégua continuavam correndo por trás dela)
  setPaused(true);
  document.getElementById('bossVictoryModal').classList.remove('hidden');
}

function closeBossVictoryModal() {
  document.getElementById('bossVictoryModal').classList.add('hidden');
  if (!state.active) return;
  state.nextSpawnIn = 600;
  setPaused(false);
}

function handleBadAdRefuse(e, popupId) {
  if (e) e.stopPropagation();
  if (!state.active || state.paused) return;

  const idx = state.activePopups.findIndex(p => p.id === popupId);
  if (idx !== -1) {
    const pop = state.activePopups[idx];
    if (pop.element && pop.element.parentNode) pop.element.remove();
    state.activePopups.splice(idx, 1);
  }

  sound.playCleanSuccess();
  updateHUD();
}

function handleBadAdAccept(e, popupId) {
  if (e) e.stopPropagation();
  if (!state.active || state.paused) return;

  const idx = state.activePopups.findIndex(p => p.id === popupId);
  let targetX = state.mousePos.x;
  let targetY = state.mousePos.y;

  if (idx !== -1) {
    const pop = state.activePopups[idx];
    targetX = pop.x + pop.w / 2;
    targetY = pop.y + pop.h / 2;
    if (pop.element && pop.element.parentNode) pop.element.remove();
    state.activePopups.splice(idx, 1);
  }

  spawnFloatingParticles("💀", targetX, targetY, "text-red-600", 5);

  increaseInfection(18, true);
  sound.playDamage();
  showNotice("⚠️ ANÚNCIO ACEITO! (+18% Infecção)");
}

function handleGoodAdAccept(e, popupId) {
  if (e) e.stopPropagation();
  if (!state.active || state.paused) return;

  const idx = state.activePopups.findIndex(p => p.id === popupId);
  let targetX = state.mousePos.x;
  let targetY = state.mousePos.y;

  if (idx !== -1) {
    const pop = state.activePopups[idx];
    targetX = pop.x + pop.w / 2;
    targetY = pop.y + pop.h / 2;
    if (pop.element && pop.element.parentNode) pop.element.remove();
    state.activePopups.splice(idx, 1);
  }

  reduceInfection(15);
  spawnFloatingParticles("✚", targetX, targetY, "text-emerald-600 font-bold", 5);

  const badAdIndex = state.activePopups.findIndex(p => !p.isPositive && !p.isBoss);
  if (badAdIndex !== -1) {
    const badAd = state.activePopups[badAdIndex];
    if (badAd.element && badAd.element.parentNode) badAd.element.remove();
    state.activePopups.splice(badAdIndex, 1);
    showNotice("✨ VERIFICALINKS: Infecção Reduzida & 1 Adware Removido!");
  } else {
    showNotice("✨ VERIFICALINKS: Infecção Reduzida!");
  }

  sound.playCleanSuccess();
  state.score += 40;
}

function handleGoodAdRefuse(e, popupId) {
  if (e) e.stopPropagation();
  if (!state.active || state.paused) return;

  const idx = state.activePopups.findIndex(p => p.id === popupId);
  if (idx !== -1) {
    const pop = state.activePopups[idx];
    if (pop.element && pop.element.parentNode) pop.element.remove();
    state.activePopups.splice(idx, 1);
  }

  updateHUD();
}

function increaseInfection(amount, triggerRedEffect = true) {
  if (!state.active) return;
  state.infectionLevel = Math.min(100, state.infectionLevel + amount);
  updateHUD();

  if (triggerRedEffect) {
    triggerBarColorReaction('xp-infection-bar-red');
  }

  if (state.infectionLevel >= 100) {
    if (state.bossState.active) {
      triggerGameOver("A HYDRA INFECTOU O SISTEMA!", "As cabeças abertas e as mordidas levaram a infecção a 100%.");
    } else {
      triggerGameOver("SISTEMA INFECTADO!", "A taxa de infecção por adware atingiu 100%.");
    }
  }
}

function reduceInfection(amount) {
  state.infectionLevel = Math.max(0, state.infectionLevel - amount);
  updateHUD();
  triggerBarColorReaction('xp-infection-bar-lightgreen');
}

function triggerBarColorReaction(colorClass) {
  const bar = document.getElementById('hudInfectionBar');
  if (!bar) return;

  clearTimeout(state.barColorTimeoutId);
  bar.className = `h-full w-0% ${colorClass}`;

  state.barColorTimeoutId = setTimeout(() => {
    bar.className = 'h-full w-0% xp-infection-bar-green';
  }, 1600);
}

function spawnFloatingParticles(symbol, x, y, colorClass, count = 5) {
  for (let i = 0; i < count; i++) {
    const particle = document.createElement('div');
    particle.className = `floating-particle ${colorClass} text-xl`;
    particle.innerText = symbol;

    const offsetX = (Math.random() - 0.5) * 50;
    const offsetY = (Math.random() - 0.5) * 20;

    particle.style.left = `${x + offsetX}px`;
    particle.style.top = `${y + offsetY}px`;

    playArea.appendChild(particle);

    setTimeout(() => {
      if (particle && particle.parentNode) particle.remove();
    }, 800);
  }
}

function updateHUD() {
  document.getElementById('hudScore').innerText = state.score;
  document.getElementById('hudLevel').innerText = `LVL ${state.level}`;

  const mins = Math.floor(state.survivalSeconds / 60).toString().padStart(2, '0');
  const secs = (state.survivalSeconds % 60).toString().padStart(2, '0');
  document.getElementById('hudTime').innerText = `${mins}:${secs}`;

  const percent = Math.round(state.infectionLevel);
  const bar = document.getElementById('hudInfectionBar');
  const percentTxt = document.getElementById('hudInfectionPercent');

  percentTxt.innerText = `${percent}%`;
  bar.style.width = `${percent}%`;

  if (percent >= 70) {
    dangerOverlay.className = "absolute inset-0 pointer-events-none z-0 danger-bg-active";
    dangerOverlay.style.setProperty('--danger-opacity', '0.25');
  } else {
    dangerOverlay.className = "absolute inset-0 pointer-events-none z-0";
  }
}

function showNotice(msg) {
  floatingNotice.innerText = msg;
  floatingNotice.classList.remove('opacity-0');
  floatingNotice.classList.add('opacity-100');

  // Um aviso novo ganha seu tempo inteiro (antes o timer do aviso anterior o apagava antes da hora)
  clearTimeout(state.noticeTimeoutId);
  state.noticeTimeoutId = setTimeout(hideNotice, 1800);
}

function hideNotice() {
  clearTimeout(state.noticeTimeoutId);
  floatingNotice.classList.remove('opacity-100');
  floatingNotice.classList.add('opacity-0');
}

function saveScoreToLog() {
  const logs = JSON.parse(localStorage.getItem('verificaLinks_log_xp') || '[]');
  const mins = Math.floor(state.survivalSeconds / 60).toString().padStart(2, '0');
  const secs = (state.survivalSeconds % 60).toString().padStart(2, '0');

  const entry = {
    nickname: state.nickname,
    mode: state.gameMode,
    score: state.score,
    time: `${mins}:${secs}`,
    date: new Date().toLocaleDateString('pt-BR')
  };

  logs.unshift(entry);
  if (logs.length > 10) logs.pop();

  localStorage.setItem('verificaLinks_log_xp', JSON.stringify(logs));
}

function renderScoreLogTable() {
  const logs = JSON.parse(localStorage.getItem('verificaLinks_log_xp') || '[]');
  const tbody = document.getElementById('leaderboardLogTable');
  tbody.innerHTML = '';

  if (logs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="p-2 text-center text-slate-500 italic">Nenhum registro de partida.</td></tr>`;
    return;
  }

  // Apelido escapado: um nick com HTML não quebra mais a tabela de recordes
  logs.forEach((log, index) => {
    tbody.innerHTML += `
      <tr class="hover:bg-slate-100 transition">
        <td class="p-1 font-bold text-blue-900">${index + 1}</td>
        <td class="p-1 font-bold">${escapeHTML(log.nickname)}</td>
        <td class="p-1">${escapeHTML(log.mode)}</td>
        <td class="p-1">${escapeHTML(log.time)}</td>
        <td class="p-1 text-right font-bold text-blue-900">${Number(log.score) || 0}</td>
      </tr>
    `;
  });
}

function clearScoreLog() {
  if (confirm("Deseja realmente limpar o histórico?")) {
    localStorage.removeItem('verificaLinks_log_xp');
    renderScoreLogTable();
  }
}

function triggerGameOver(title = "SISTEMA INFECTADO!", reason = "A taxa de infecção atingiu 100%.") {
  if (!state.active) return;
  state.active = false;

  clearInterval(state.secondClockId);
  cancelAnimationFrame(state.gameLoopId);
  clearCursorCanvas();
  dangerOverlay.className = "absolute inset-0 pointer-events-none z-0";

  sound.playGameOver();
  saveScoreToLog();

  document.getElementById('goTitleText').innerText = title;
  document.getElementById('goReasonText').innerText = reason;
  document.getElementById('goNickname').innerText = state.nickname;
  document.getElementById('goModePlayed').innerText = state.gameMode;
  document.getElementById('goScore').innerText = state.score;
  
  const mins = Math.floor(state.survivalSeconds / 60).toString().padStart(2, '0');
  const secs = (state.survivalSeconds % 60).toString().padStart(2, '0');
  document.getElementById('goTime').innerText = `${mins}:${secs}`;

  document.getElementById('gameOverModal').classList.remove('hidden');
}

function openHomeConfirmModal() {
  if (!state.active) {
    returnToMenu();
    return;
  }
  state.pausedBeforeHomeModal = state.paused;
  setPaused(true);
  document.getElementById('homeConfirmModal').classList.remove('hidden');
}

function closeHomeConfirmModal() {
  document.getElementById('homeConfirmModal').classList.add('hidden');
  // Volta como estava: se o jogo já estava pausado, continua pausado
  if (state.active) setPaused(state.pausedBeforeHomeModal);
}

function confirmReturnHome() {
  document.getElementById('homeConfirmModal').classList.add('hidden');
  returnToMenu();
}

// Pausa de verdade: o relógio do jogo para (anúncios, spawns e a Hydra congelam).
// Antes os anúncios sumiam durante a pausa e, ao voltar, nascia um anúncio na hora.
function setPaused(paused) {
  state.paused = paused;
  const icon = document.getElementById('pauseIcon');
  if (icon) icon.className = paused ? "fa-solid fa-play text-emerald-700" : "fa-solid fa-pause text-amber-600";
  const label = document.getElementById('pauseLabel');
  if (label) label.textContent = paused ? "Continuar" : "Pausar";
  if (paused) clearCursorCanvas();
}

function togglePause() {
  if (!state.active) return;
  if (!document.getElementById('bossVictoryModal').classList.contains('hidden')) return;
  setPaused(!state.paused);
  showNotice(state.paused ? "JOGO PAUSADO" : "JOGO RETOMADO");
}

function restartGame() { startGame(); }

function returnToMenu() {
  state.active = false;
  clearInterval(state.secondClockId);
  cancelAnimationFrame(state.gameLoopId);
  clearCursorCanvas();
  setPaused(false);
  state.bossState.active = false;
  state.bossState.warning = false;
  document.getElementById('bossHUDBar').classList.add('hidden');
  document.getElementById('homeConfirmModal').classList.add('hidden');
  dangerOverlay.className = "absolute inset-0 pointer-events-none z-0";
  hideNotice();

  document.getElementById('gameOverModal').classList.add('hidden');
  document.getElementById('bossVictoryModal').classList.add('hidden');
  document.getElementById('startModal').classList.remove('hidden');
  clearAllGameElements();
  switchMenuTab('MODES');
}

window.onload = () => {
  renderScoreLogTable();
};