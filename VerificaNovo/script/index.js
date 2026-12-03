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

      playWarningTick() { this.playTone(850, 'square', 0.05, 0.05); }
      playAdSpawn() { this.playTone(220, 'sawtooth', 0.12, 0.07); }
      playBossHit() { this.playTone(980, 'sine', 0.2, 0.18); }
      playRicochetBounce() { this.playTone(450, 'triangle', 0.15, 0.14); }
      playPenalty() { this.playTone(130, 'sawtooth', 0.35, 0.15); }

      playCleanSuccess() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        [523.25, 659.25, 783.99, 1046.50].forEach((freq, idx) => {
          setTimeout(() => { this.playTone(freq, 'sine', 0.15, 0.08); }, idx * 50);
        });
      }

      playDamage() { this.playTone(110, 'sawtooth', 0.12, 0.08); }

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
      if (sound.enabled) icon.className = "fa-solid fa-volume-high text-cyan-400";
      else icon.className = "fa-solid fa-volume-xmark text-rose-400";
    }

    const AD_TEMPLATES = [
      {
        title: "⚠ ALERTA DE VÍRUS CRÍTICO!",
        bg: "bg-red-950 border-2 border-red-500",
        content: `
          <div class="text-center p-2">
            <p class="font-bold text-yellow-300 text-xs animate-pulse mb-1">20 TROJANS DETECTADOS!</p>
            <p class="text-xs text-slate-100 font-semibold mb-2">Baixe Antivírus Fake Já!</p>
            <button class="bg-yellow-400 text-slate-950 px-3 py-1 font-bold rounded text-xs">REMOVER</button>
          </div>
        `
      },
      {
        title: "💰 VOCÊ GANHOU $1.000.000!",
        bg: "bg-emerald-950 border-2 border-emerald-500",
        content: `
          <div class="text-center p-2">
            <p class="font-bold text-emerald-300 text-xs mb-1">PIX PENDENTE DE RESGATE!</p>
            <button class="bg-emerald-400 text-slate-950 px-3 py-1 font-bold rounded text-xs">RECEBER</button>
          </div>
        `
      },
      {
        title: "⚡ SPEED BOOSTER TURBO",
        bg: "bg-indigo-950 border-2 border-indigo-500",
        content: `
          <div class="text-center p-2">
            <p class="font-bold text-indigo-300 text-xs mb-1">ACELERE SEU PC EM 1000%</p>
            <button class="bg-indigo-500 text-white px-3 py-1 font-bold rounded text-xs">INSTALAR.EXE</button>
          </div>
        `
      }
    ];

    // ===== BALANCEAMENTO DO MODO CLÁSSICO =====
    // Tudo o que deixa o jogo mais fácil ou mais difícil fica aqui.
    // Tempos em milissegundos, infecção em pontos percentuais.
    // Valores antigos, para comparar: azul a cada 5s (3,5s no Infectado) + 30% de chance,
    // cada azul curava 35% e fechava 80% dos anúncios, e o aviso vermelho não dava dano.
    const BALANCE = {
      NORMAL: {
        spawnInterval: 2000,       // tempo entre avisos no nível 1
        speedUpPerLevel: 0.08,     // cada nível deixa os avisos 8% mais frequentes...
        maxSpeedUp: 0.65,          // ...até no máximo 65% mais rápido
        minSpawnInterval: 500,
        redWarning: 1400,          // tempo do aviso vermelho no nível 1
        redWarningPerLevel: 60,    // o aviso vermelho encurta isso a cada nível
        minRedWarning: 600,
        redImpact: 10,             // dano se o anúncio cair com o ponteiro dentro do aviso
        blueWarning: 2300,         // tempo para clicar no azul
        blueEvery: 7000,           // azul garantido a cada X ms
        blueChance: 0.15,          // chance de um aviso comum ser azul
        blueHeal: 15,              // quanto o azul baixa a infecção
        blueClearRatio: 0.6,       // fração dos anúncios que o azul fecha
        blueMissPenalty: 20,       // dano ao deixar o azul expirar
        contactDamage: 25,         // dano por segundo encostando num anúncio
        passiveBase: 0.15,         // dano por segundo de cada anúncio aberto...
        passivePerLevel: 0.05,     // ...mais isso por nível
        outsideGrace: 1200,        // tempo fora da área de jogo antes de começar a infectar
        outsideDamage: 8,          // dano por segundo com o ponteiro fora da área de jogo
        boss1KillHeal: 25,
        ricochetSpeed: 230,        // px por segundo
        ricochetDropEvery: 1800,
        ricochetKillHeal: 50,
        ricochetSlowTime: 2500     // tempo que o azul deixa o Ricochet lento
      },
      INFECTED: {
        spawnInterval: 1450,
        speedUpPerLevel: 0.07,
        maxSpeedUp: 0.65,
        minSpawnInterval: 450,
        redWarning: 1000,
        redWarningPerLevel: 40,
        minRedWarning: 500,
        redImpact: 12,
        blueWarning: 1800,
        blueEvery: 5500,
        blueChance: 0.13,
        blueHeal: 13,
        blueClearRatio: 0.6,
        blueMissPenalty: 20,
        contactDamage: 32,
        passiveBase: 0.15,
        passivePerLevel: 0.025,
        outsideGrace: 900,
        outsideDamage: 12,
        boss1KillHeal: 20,
        ricochetSpeed: 330,
        ricochetDropEvery: 1200,
        ricochetKillHeal: 35,
        ricochetSlowTime: 2000
      }
    };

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
      pointerType: 'mouse',
      lastTouchTime: 0,
      cursorHistory: [],
      secondClockId: null,
      gameLoopId: null,
      lastFrameTime: 0,
      nextSpawnIn: 0,
      nextBlueIn: 0,
      outsideTime: 0,
      lastDamageSound: 0,
      noticeTimeoutId: null,
      pausedBeforeHomeModal: false,
      activeWarnings: [],
      activePopups: [],
      boss1Polymorph: null,
      boss2Ricochet: null,
      nextWarningId: 1,
      nextPopupId: 1
    };

    function cfg() { return BALANCE[state.gameMode] || BALANCE.NORMAL; }

    function escapeHTML(text) {
      return String(text ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    }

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
      // No celular o navegador também gera mousemove depois de um toque; só conta como mouse se não houve toque recente
      if (Date.now() - state.lastTouchTime > 1000) state.pointerType = 'mouse';

      if (state.active && !state.paused) {
        state.cursorHistory.push({ x: e.clientX, y: e.clientY, timestamp: Date.now() });
        if (state.cursorHistory.length > 18) {
          state.cursorHistory.shift();
        }
      }
    });

    function trackTouch(e) {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        state.mousePos.x = touch.clientX;
        state.mousePos.y = touch.clientY;
        state.pointerType = 'touch';
        state.lastTouchTime = Date.now();

        if (state.active && !state.paused) {
          state.cursorHistory.push({ x: touch.clientX, y: touch.clientY, timestamp: Date.now() });
          if (state.cursorHistory.length > 18) {
            state.cursorHistory.shift();
          }
        }
      }
    }
    window.addEventListener('touchstart', trackTouch, { passive: true });
    window.addEventListener('touchmove', trackTouch, { passive: true });

    // Trocar de aba ou minimizar pausa o jogo (antes ele continuava rodando escondido)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state.active && !state.paused) {
        setPaused(true);
        showNotice("JOGO PAUSADO");
      }
    });

    function clearCursorCanvas() {
      ctx.clearRect(0, 0, cursorCanvas.width, cursorCanvas.height);
      state.cursorHistory = [];
    }

    // Retângulo da área de jogo sem o tremor (o .shake-active move a área até 8px e,
    // perto da borda de um anúncio, isso fazia o jogador levar dano sem encostar)
    function playAreaRect() {
      const rect = playArea.getBoundingClientRect();
      const transform = getComputedStyle(playArea).transform;
      if (!transform || transform === 'none' || typeof DOMMatrixReadOnly === 'undefined') return rect;
      const m = new DOMMatrixReadOnly(transform);
      return { left: rect.left - m.m41, top: rect.top - m.m42, right: rect.right - m.m41, bottom: rect.bottom - m.m42, width: rect.width, height: rect.height };
    }

    // Posição do ponteiro em relação à área de jogo (os anúncios usam essas coordenadas)
    function pointerInPlayArea() {
      const rect = playAreaRect();
      return {
        x: state.mousePos.x - rect.left,
        y: state.mousePos.y - rect.top,
        inside: state.mousePos.x >= rect.left && state.mousePos.x <= rect.right &&
                state.mousePos.y >= rect.top && state.mousePos.y <= rect.bottom
      };
    }

    function pointInsideBox(p, box, margin = 0) {
      return p.x >= box.x - margin && p.x <= box.x + box.w + margin &&
             p.y >= box.y - margin && p.y <= box.y + box.h + margin;
    }

    // Tamanho dos anúncios acompanha a tela (no celular eles cobriam quase tudo)
    function adSize(baseW, baseH) {
      const rect = playArea.getBoundingClientRect();
      return {
        w: Math.round(Math.min(rect.width * 0.55, baseW)),
        h: Math.round(Math.min(rect.height * 0.4, baseH))
      };
    }

    // Lugar aleatório para um anúncio que surge sem aviso, longe do ponteiro
    function randomAdPosition(w, h) {
      const rect = playArea.getBoundingClientRect();
      const p = pointerInPlayArea();
      let pos = null;
      for (let i = 0; i < 12; i++) {
        pos = {
          x: Math.max(10, Math.random() * (rect.width - w - 10)),
          y: Math.max(10, Math.random() * (rect.height - h - 10))
        };
        if (!pointInsideBox(p, { x: pos.x, y: pos.y, w, h }, 30)) break;
      }
      return pos;
    }

    function currentSpawnInterval() {
      const c = cfg();
      const speedUp = Math.min(c.maxSpeedUp, (state.level - 1) * c.speedUpPerLevel);
      return Math.max(c.minSpawnInterval, c.spawnInterval * (1 - speedUp));
    }

    // Relógio do jogo: avisos, spawns e bosses só andam com o jogo rodando (a pausa congela tudo)
    function updateGameClock(ms) {
      state.nextSpawnIn -= ms;
      if (state.nextSpawnIn <= 0) {
        spawnWarningZone(false);
        state.nextSpawnIn = Math.max(0, state.nextSpawnIn + currentSpawnInterval());
      }

      state.nextBlueIn -= ms;
      if (state.nextBlueIn <= 0) {
        spawnWarningZone(true);
        state.nextBlueIn = Math.max(0, state.nextBlueIn + cfg().blueEvery);
      }

      for (const warning of [...state.activeWarnings]) {
        if (!state.active) return;
        warning.remaining -= ms;
        const fraction = Math.max(0, warning.remaining / warning.duration);
        if (warning.barEl) warning.barEl.style.width = `${(fraction * 100).toFixed(1)}%`;
        if (warning.timerEl) {
          const text = `${Math.max(0, warning.remaining / 1000).toFixed(1)}s`;
          if (warning.timerEl.textContent !== text) warning.timerEl.textContent = text;
        }
        if (warning.remaining <= 0) resolveWarningZone(warning);
      }
    }

    function renderGameLoop() {
      if (!state.active) return;

      const now = performance.now();
      const dt = state.lastFrameTime ? Math.min(250, Math.max(0, now - state.lastFrameTime)) : 0;
      state.lastFrameTime = now;

      if (!state.paused) {
        ctx.clearRect(0, 0, cursorCanvas.width, cursorCanvas.height);

        // 1. RENDER SMOOTH PARTICLE TRAIL
        if (state.cursorHistory.length > 1) {
          for (let i = 0; i < state.cursorHistory.length - 1; i++) {
            const p1 = state.cursorHistory[i];
            const p2 = state.cursorHistory[i + 1];
            const alpha = (i + 1) / state.cursorHistory.length;

            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = state.gameMode === 'INFECTED' 
              ? `rgba(255, 42, 95, ${alpha * 0.85})` 
              : `rgba(0, 240, 255, ${alpha * 0.85})`;
            ctx.lineWidth = 2 + (alpha * 4.5);
            ctx.lineCap = 'round';
            ctx.shadowColor = state.gameMode === 'INFECTED' ? '#ff2a5f' : '#00f0ff';
            ctx.shadowBlur = alpha * 12;
            ctx.stroke();
          }
        }

        // 2. RENDER CLEAR NEON TARGET POINTER (z-index: 2147483647)
        if (state.mousePos.x >= 0 && state.mousePos.y >= 0) {
          const { x, y } = state.mousePos;

          ctx.save();
          ctx.strokeStyle = state.gameMode === 'INFECTED' ? '#ff2a5f' : '#00f0ff';
          ctx.fillStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.shadowColor = state.gameMode === 'INFECTED' ? '#ff2a5f' : '#00f0ff';
          ctx.shadowBlur = 14;

          ctx.beginPath();
          ctx.arc(x, y, 10, 0, Math.PI * 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(x - 16, y); ctx.lineTo(x - 5, y);
          ctx.moveTo(x + 5, y); ctx.lineTo(x + 16, y);
          ctx.moveTo(x, y - 16); ctx.lineTo(x, y - 5);
          ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 16);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }

        updateGameClock(dt);

        if (state.active && state.boss2Ricochet) {
          updateRicochetBossPhysics(dt);
        }

        if (state.active) checkAdCollisions(dt);
      }

      if (state.active) {
        state.gameLoopId = requestAnimationFrame(renderGameLoop);
      }
    }

    function switchMenuTab(tabName) {
      const btnModes = document.getElementById('tabBtnModes');
      const btnTips = document.getElementById('tabBtnTips');
      const btnRecords = document.getElementById('tabBtnRecords');

      const contentModes = document.getElementById('tabContentModes');
      const contentTips = document.getElementById('tabContentTips');
      const contentRecords = document.getElementById('tabContentRecords');

      [btnModes, btnTips, btnRecords].forEach(btn => {
        btn.className = "px-4 py-2 text-sm font-bold rounded-t-lg border-t-2 border-x-2 border-transparent bg-slate-800/40 text-slate-400 hover:text-slate-200 cursor-pointer";
      });

      contentModes.classList.add('hidden');
      contentTips.classList.add('hidden');
      contentRecords.classList.add('hidden');

      if (tabName === 'MODES') {
        btnModes.className = "px-4 py-2 text-sm font-bold rounded-t-lg border-t-2 border-x-2 border-cyan-400 bg-cyan-950/60 text-cyan-300 cursor-pointer";
        contentModes.classList.remove('hidden');
      } else if (tabName === 'TIPS') {
        btnTips.className = "px-4 py-2 text-sm font-bold rounded-t-lg border-t-2 border-x-2 border-cyan-400 bg-cyan-950/60 text-cyan-300 cursor-pointer";
        contentTips.classList.remove('hidden');
      } else if (tabName === 'RECORDS') {
        btnRecords.className = "px-4 py-2 text-sm font-bold rounded-t-lg border-t-2 border-x-2 border-cyan-400 bg-cyan-950/60 text-cyan-300 cursor-pointer";
        contentRecords.classList.remove('hidden');
        renderScoreLogTable();
      }
    }

    function selectGameMode(mode) {
      state.gameMode = mode;
      const cardNormal = document.getElementById('cardModeNormal');
      const cardInfected = document.getElementById('cardModeInfected');

      if (mode === 'NORMAL') {
        cardNormal.className = "bg-slate-900 border-2 border-cyan-400 p-4 rounded-xl cursor-pointer hover:bg-slate-800/80 transition flex flex-col justify-between relative shadow-lg shadow-cyan-950/40 opacity-100";
        cardInfected.className = "bg-slate-950 border-2 border-slate-700 p-4 rounded-xl cursor-pointer hover:bg-slate-800/80 transition flex flex-col justify-between relative opacity-60";
      } else {
        cardNormal.className = "bg-slate-950 border-2 border-slate-700 p-4 rounded-xl cursor-pointer hover:bg-slate-800/80 transition flex flex-col justify-between relative opacity-60";
        cardInfected.className = "bg-slate-900 border-2 border-rose-500 p-4 rounded-xl cursor-pointer hover:bg-slate-800/80 transition flex flex-col justify-between relative shadow-lg shadow-rose-950/40 opacity-100";
      }
    }

    function startGame() {
      const inputNick = document.getElementById('inputNickname').value.trim();
      if (inputNick) state.nickname = inputNick;

      document.getElementById('hudNickname').innerText = state.nickname;
      document.getElementById('startModal').classList.add('hidden');
      document.getElementById('gameOverModal').classList.add('hidden');

      state.active = true;
      state.score = 0;
      state.survivalSeconds = 0;
      state.level = 1;
      state.infectionLevel = 0;
      setPaused(false);
      
      if (state.gameMode === 'INFECTED') {
        document.getElementById('hudModeTxt').innerText = "MODO: INFECTADO (20s)";
        document.getElementById('hudModeTxt').className = "text-rose-400 text-[10px] block font-bold uppercase tracking-wider animate-pulse";
        document.getElementById('hudLevelBadge').className = "bg-rose-950/90 px-3.5 py-1.5 rounded-lg border-2 border-rose-500 text-center";
      } else {
        document.getElementById('hudModeTxt').innerText = "MODO: NORMAL (60s)";
        document.getElementById('hudModeTxt').className = "text-yellow-400 text-[10px] block font-bold uppercase tracking-wider";
        document.getElementById('hudLevelBadge').className = "bg-slate-800/90 px-3.5 py-1.5 rounded-lg border-2 border-yellow-500/80 text-center";
      }

      state.cursorHistory = [];
      state.boss1Polymorph = null;
      state.boss2Ricochet = null;
      state.outsideTime = 0;
      state.lastFrameTime = 0;
      state.nextSpawnIn = 600;                    // primeiro aviso logo no começo
      state.nextBlueIn = cfg().blueEvery * 0.6;   // primeiro azul garantido um pouco depois

      document.getElementById('bossHUDBar').classList.add('hidden');
      dangerOverlay.className = "absolute inset-0 pointer-events-none z-0";
      playArea.classList.remove('shake-active');
      hideNotice();

      clearAllGameElements();
      updateHUD();

      sound.init();
      
      clearInterval(state.secondClockId);
      state.secondClockId = setInterval(gameSecondTick, 1000);

      cancelAnimationFrame(state.gameLoopId);
      state.gameLoopId = requestAnimationFrame(renderGameLoop);
    }

    function clearAllGameElements() {
      state.activeWarnings = [];
      state.activePopups = [];
      playArea.innerHTML = `
        <div class="absolute inset-0 opacity-15 bg-[radial-gradient(#00f0ff_1.5px,transparent_1.5px)] [background-size:30px_30px] pointer-events-none"></div>
      `;
      // O aviso flutuante mora dentro da área de jogo; sem isto ele sumia da página na 1ª partida
      playArea.appendChild(floatingNotice);
    }

    function gameSecondTick() {
      if (!state.active || state.paused) return;

      state.survivalSeconds++;
      state.score += 1;

      const interval = state.gameMode === 'INFECTED' ? 20 : 60;
      const calculatedLevel = Math.floor(state.survivalSeconds / interval) + 1;
      
      if (state.survivalSeconds > 0 && state.survivalSeconds % interval === 0) {
        state.level = calculatedLevel;
        showNotice(`⚡ NÍVEL ${state.level}! BOSS SURGIU (${interval}s)!`);

        // Minutal Boss Spawns on every level transition
        spawnBoss1Polymorph();

        // Mode-Specific Chaos Boss Scheduling logic:
        if (state.gameMode === 'NORMAL') {
          // Normal Mode: Spawns at Level 6, and Hyper-Empowered at Level 12
          if (state.level === 6 && !state.boss2Ricochet) {
            spawnBoss2Ricochet(false); // Standard Level 6 Chaos Boss
          } else if (state.level === 12 && !state.boss2Ricochet) {
            spawnBoss2Ricochet(true);  // Hyper-Empowered Level 12 Chaos Boss
          }
        } else if (state.gameMode === 'INFECTED') {
          // Infected Mode: Spawns at Level 6 and stays active/escalating for Level 6+
          if (state.level >= 6 && !state.boss2Ricochet) {
            spawnBoss2Ricochet(state.level >= 10);
          }
        }
      } else if (calculatedLevel !== state.level) {
        state.level = calculatedLevel;
      }

      if (state.activePopups.length > 0) {
        const c = cfg();
        const passiveDamage = state.activePopups.length * (c.passiveBase + (state.level * c.passivePerLevel));
        increaseInfection(passiveDamage);
        if (!state.active) return;
      }

      if (state.boss1Polymorph && Math.random() < 0.35) {
        shiftBoss1Camouflage();
      }

      updateHUD();
    }

    function checkAdCollisions(dtMs) {
      const c = cfg();
      const seconds = dtMs / 1000;
      const p = pointerInPlayArea();
      let isCollidingWithAnyAd = false;

      // Antes comparava a posição na tela com a posição dentro da área de jogo,
      // e a "hitbox" ficava deslocada para cima (a altura do placar)
      state.activePopups.forEach(popup => {
        if (p.inside && pointInsideBox(p, popup)) {
          isCollidingWithAnyAd = true;
          popup.element.classList.add('colliding');
        } else {
          popup.element.classList.remove('colliding');
        }
      });

      // Estacionar o mouse fora da área de jogo (no placar, por exemplo) não protege mais
      if (!p.inside && state.pointerType === 'mouse' && state.mousePos.x > -1000) {
        state.outsideTime += dtMs;
        if (state.outsideTime > c.outsideGrace) {
          if (state.outsideTime - dtMs <= c.outsideGrace) showNotice("⚠️ VOLTE PARA A ÁREA DE JOGO!");
          increaseInfection(c.outsideDamage * seconds);
        }
      } else {
        state.outsideTime = 0;
      }

      if (isCollidingWithAnyAd) {
        // Dano por segundo: antes era por quadro e dobrava em monitores de 120/144 Hz
        increaseInfection(c.contactDamage * seconds);
        playArea.classList.add('shake-active');
        const now = performance.now();
        if (now - state.lastDamageSound > 180) {
          state.lastDamageSound = now;
          sound.playDamage();
        }
      } else {
        playArea.classList.remove('shake-active');
      }
    }

    function spawnWarningZone(forceBlue = false) {
      if (!state.active || state.paused) return;

      const rect = playArea.getBoundingClientRect();
      const { w: width, h: height } = adSize(Math.floor(Math.random() * 70) + 260, Math.floor(Math.random() * 50) + 180);

      const maxX = Math.max(10, rect.width - width - 20);
      const maxY = Math.max(10, rect.height - height - 20);

      const posX = Math.floor(Math.random() * maxX);
      const posY = Math.floor(Math.random() * maxY);

      const c = cfg();
      const isVerificaLinks = forceBlue || (Math.random() < c.blueChance);
      const warningId = state.nextWarningId++;

      const warnEl = document.createElement('div');
      warnEl.id = `warn-${warningId}`;
      warnEl.className = `absolute rounded-xl p-3 flex flex-col justify-between cursor-pointer transition-all ${
        isVerificaLinks ? 'warning-blue bg-cyan-950/90 text-cyan-300' : 'warning-red bg-rose-950/60 text-rose-300'
      }`;
      // Camadas: bosses (30) < anúncios (31) < avisos vermelhos (32) < azuis (33).
      // Antes os bosses cobriam avisos e anúncios, que machucavam sem aparecer na tela.
      warnEl.style.zIndex = isVerificaLinks ? '33' : '32';
      warnEl.style.width = `${width}px`;
      warnEl.style.height = `${height}px`;
      warnEl.style.left = `${posX}px`;
      warnEl.style.top = `${posY}px`;

      const warningDuration = isVerificaLinks 
        ? c.blueWarning
        : Math.max(c.minRedWarning, c.redWarning - ((state.level - 1) * c.redWarningPerLevel));

      warnEl.innerHTML = `
        <div class="flex justify-between items-center text-sm font-bold border-b-2 border-current/40 pb-1">
          <span class="text-base">${isVerificaLinks ? '🛡️ VERIFICALINKS (CLIQUE!)' : '⚠️ ADWARE SE APROXIMANDO'}</span>
          <span id="warn-timer-${warningId}" class="font-mono text-base">${(warningDuration / 1000).toFixed(1)}s</span>
        </div>
        <div class="flex-1 flex flex-col items-center justify-center text-center p-2">
          <p class="font-bold text-sm sm:text-base uppercase tracking-wider ${isVerificaLinks ? 'glow-text-blue text-cyan-300' : 'glow-text-red text-rose-300'}">
            ${isVerificaLinks ? '🎯 CLIQUE PARA LIMPAR & DANO NO BOSS!' : '⚠️ REMOVA O PONTEIRO DA ÁREA!'}
          </p>
        </div>
        <div class="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-700">
          <div id="warn-bar-${warningId}" class="h-full ${isVerificaLinks ? 'bg-cyan-400' : 'bg-rose-500'} w-full"></div>
        </div>
      `;

      playArea.appendChild(warnEl);
      sound.playWarningTick();

      // O tempo do aviso é controlado pelo relógio do jogo (updateGameClock), então a pausa congela a barra
      const warningData = {
        id: warningId,
        isVerificaLinks,
        x: posX,
        y: posY,
        w: width,
        h: height,
        element: warnEl,
        barEl: warnEl.querySelector(`#warn-bar-${warningId}`),
        timerEl: warnEl.querySelector(`#warn-timer-${warningId}`),
        duration: warningDuration,
        remaining: warningDuration
      };

      state.activeWarnings.push(warningData);

      if (isVerificaLinks) {
        // pointerdown vale para mouse e toque de uma vez só (antes o toque podia contar duas vezes)
        warnEl.addEventListener('pointerdown', (e) => handleVerificaLinksClick(e, warningData));
      }
    }

    function resolveWarningZone(warning) {
      if (!state.active) return;
      const idx = state.activeWarnings.findIndex(w => w.id === warning.id);
      if (idx === -1) return;

      state.activeWarnings.splice(idx, 1);
      if (warning.element && warning.element.parentNode) {
        warning.element.remove();
      }

      const c = cfg();
      spawnAdPopup(warning.x, warning.y, warning.w, warning.h);

      if (warning.isVerificaLinks) {
        sound.playPenalty();
        showNotice(`⚠️ NEGLIGÊNCIA CRÍTICA! VerificaLinks Expirado (+${c.blueMissPenalty}% Infecção)`);
        increaseInfection(c.blueMissPenalty);
      } else {
        const p = pointerInPlayArea();
        if (p.inside && pointInsideBox(p, warning)) {
          // A dica sempre disse isso, mas o dano nunca existiu
          sound.playDamage();
          showNotice(`💥 O ADWARE CAIU EM CIMA DO PONTEIRO! (+${c.redImpact}%)`);
          increaseInfection(c.redImpact);
        }
      }

      updateHUD();
    }

    function handleVerificaLinksClick(e, warning) {
      if (e) e.stopPropagation();
      if (!state.active || state.paused) return;

      const idx = state.activeWarnings.findIndex(w => w.id === warning.id);
      if (idx === -1) return;

      state.activeWarnings.splice(idx, 1);
      if (warning.element && warning.element.parentNode) {
        warning.element.remove();
      }

      const c = cfg();
      sound.playCleanSuccess();
      state.score += 35;

      // 1. CLEAR ACTIVE ADWARE POPUPS (agora fecha uma parte, não quase todos)
      const popupsToRemove = state.activePopups.length > 0
        ? Math.max(1, Math.round(state.activePopups.length * c.blueClearRatio))
        : 0;
      for (let i = 0; i < popupsToRemove; i++) {
        if (state.activePopups.length > 0) {
          const pop = state.activePopups.pop();
          if (pop.element && pop.element.parentNode) pop.element.remove();
        }
      }

      state.infectionLevel = Math.max(0, state.infectionLevel - c.blueHeal);

      // 2. BOSS FIGHT DAMAGE INTERACTION (BLUE POPUPS HIT ACTIVE BOSSES!)
      if (state.boss1Polymorph) {
        hitBoss1Node(null);
        if (state.boss1Polymorph) showNotice("🛡️ VERIFICALINKS STRIKE! -1 SHIELD NO BOSS CAMUFLADO!");
      } else if (state.boss2Ricochet) {
        hitBoss2Node(null);
        // Desacelera o Ricochet por alguns segundos (antes travava o jogo quando esse golpe matava o boss)
        if (state.boss2Ricochet) {
          state.boss2Ricochet.slowLeft = c.ricochetSlowTime;
          showNotice("🛡️ VERIFICALINKS STRIKE! DANO NO RICOCHET & DESACELERADO!");
        }
      } else {
        showNotice(`✨ VARREDURA CONCLUÍDA! (-${c.blueHeal}% INFECÇÃO)`);
      }

      updateHUD();
    }

    function spawnAdPopup(x, y, w, h) {
      if (!state.active) return;

      const popupId = state.nextPopupId++;
      const popEl = document.createElement('div');
      popEl.id = `popup-${popupId}`;
      popEl.className = 'absolute win-popup border-4 rounded-t-lg bg-slate-900 border-slate-700 flex flex-col shadow-2xl overflow-hidden';
      popEl.style.zIndex = '31';
      popEl.style.width = `${w}px`;
      popEl.style.height = `${h}px`;
      popEl.style.left = `${x}px`;
      popEl.style.top = `${y}px`;

      const template = AD_TEMPLATES[Math.floor(Math.random() * AD_TEMPLATES.length)];

      popEl.innerHTML = `
        <div class="bg-rose-900 text-white px-3 py-1.5 text-xs font-bold flex justify-between items-center">
          <span class="truncate pr-2 font-code text-sm">${template.title}</span>
          <button onclick="handleFakeClose(event, ${popupId})" class="bg-rose-600 hover:bg-rose-700 text-white font-pixel text-xs w-6 h-6 flex items-center justify-center rounded border border-rose-400">X</button>
        </div>
        <div class="flex-1 p-3 ${template.bg} flex flex-col justify-center items-center text-slate-100">
          ${template.content}
        </div>
      `;

      playArea.appendChild(popEl);
      sound.playAdSpawn();

      const popupData = { id: popupId, element: popEl, x, y, w, h };
      state.activePopups.push(popupData);

      updateHUD();
    }

    function handleFakeClose(e, popupId) {
      e.stopPropagation();
      if (!state.active || state.paused) return;

      sound.playDamage();
      showNotice("⚠️ Botão 'X' FALSO! Adware duplicado!");

      const size = adSize(260, 180);
      const pos = randomAdPosition(size.w, size.h);
      spawnAdPopup(pos.x, pos.y, size.w, size.h);
      increaseInfection(10);
    }

    function spawnBoss1Polymorph() {
      if (state.boss1Polymorph) despawnBoss1();

      showNotice(`🚨 BOSS SURGIU: POLYMORPH CAMUFLADO (LVL ${state.level})!`);
      sound.playPenalty();

      const rect = playArea.getBoundingClientRect();
      const bW = Math.min(rect.width * 0.7, 440);
      const bH = Math.min(rect.height * 0.6, 280);

      const bossEl = document.createElement('div');
      bossEl.id = 'boss1Window';
      bossEl.className = 'absolute polymorph-boss-window bg-slate-900/95 rounded-xl z-30 flex flex-col justify-between p-4 shadow-2xl';
      bossEl.style.width = `${bW}px`;
      bossEl.style.height = `${bH}px`;
      bossEl.style.left = `${(rect.width - bW) / 2}px`;
      bossEl.style.top = `${(rect.height - bH) / 2}px`;

      bossEl.innerHTML = `
        <div id="boss1Header" class="flex justify-between items-center border-b-2 border-cyan-400 pb-2 bg-cyan-950/80 p-2 rounded transition-colors">
          <span id="boss1Title" class="font-pixel text-xs sm:text-sm text-cyan-300"><i class="fa-solid fa-ghost mr-1"></i> POLYMORPH MALWARE ALPHA</span>
          <span class="text-xs bg-cyan-900/80 px-2 py-1 rounded text-cyan-200 font-bold">INTERVAL BOSS</span>
        </div>
        
        <div class="relative flex-1 flex flex-col items-center justify-center p-4 my-2 border-2 border-dashed border-cyan-500/70 bg-slate-950/80 rounded-lg overflow-hidden">
          <p class="text-center font-bold text-xs sm:text-sm text-slate-200 z-10 mb-2">
            ⚠️ O BOSS TELEPORTA E SPAMA ADWARES AO TOMAR DANO!<br>
            <span class="text-xs text-cyan-300 font-code">CLIQUE NO SHIELD OU EM POPUPS AZUIS!</span>
          </p>

          <div id="boss1ShieldNode" class="absolute w-16 h-16 rounded-full border-4 border-cyan-300 bg-cyan-400/50 shadow-2xl shadow-cyan-300 cursor-pointer flex items-center justify-center font-bold text-cyan-100 animate-bounce z-20">
            <i class="fa-solid fa-shield-halved text-2xl"></i>
          </div>
        </div>
      `;

      playArea.appendChild(bossEl);

      state.boss1Polymorph = {
        element: bossEl,
        x: (rect.width - bW) / 2,
        y: (rect.height - bH) / 2,
        w: bW,
        h: bH,
        lives: 4,
        level: state.level
      };

      refreshBossHUD();

      const shieldNode = document.getElementById('boss1ShieldNode');
      shieldNode.addEventListener('pointerdown', hitBoss1Node);

      repositionBoss1ShieldNode();
    }

    function shiftBoss1Camouflage() {
      if (!state.boss1Polymorph) return;
      const header = document.getElementById('boss1Header');
      const title = document.getElementById('boss1Title');
      if (!header || !title) return;

      const styles = [
        { bg: 'bg-cyan-950/80 border-cyan-400', txt: 'text-cyan-300', title: '🛡️ VERIFICALINKS AUTHENTIC' },
        { bg: 'bg-rose-950/80 border-rose-500', txt: 'text-rose-300', title: '⚠ ALERTA DE CRASH CRÍTICO' },
        { bg: 'bg-slate-800/80 border-slate-500', txt: 'text-slate-200', title: '⚙️ CONFIGURAÇÕES DE SISTEMA' }
      ];

      const current = styles[Math.floor(Math.random() * styles.length)];
      header.className = `flex justify-between items-center border-b-2 pb-2 p-2 rounded transition-colors ${current.bg}`;
      title.className = `font-pixel text-xs sm:text-sm ${current.txt}`;
      title.innerText = current.title;
    }

    function repositionBoss1ShieldNode() {
      if (!state.boss1Polymorph) return;
      const node = document.getElementById('boss1ShieldNode');
      if (!node) return;

      const pW = state.boss1Polymorph.element.clientWidth - 75;
      const pH = state.boss1Polymorph.element.clientHeight - 95;

      node.style.left = `${Math.max(10, Math.floor(Math.random() * pW))}px`;
      node.style.top = `${Math.max(30, Math.floor(Math.random() * pH))}px`;
    }

    function hitBoss1Node(e) {
      if (e) e.stopPropagation();
      if (!state.boss1Polymorph || !state.active || (e && state.paused)) return;

      sound.playBossHit();
      state.boss1Polymorph.lives--;
      state.score += 50;

      refreshBossHUD();

      if (state.boss1Polymorph.lives <= 0) {
        despawnBoss1();
        sound.playCleanSuccess();
        showNotice("🏆 BOSS CAMUFLADO DESTRUÍDO! (+200 PTS)");
        state.score += 200;
        state.infectionLevel = Math.max(0, state.infectionLevel - cfg().boss1KillHeal);
        updateHUD();
      } else {
        const rect = playArea.getBoundingClientRect();
        state.boss1Polymorph.x = Math.max(10, Math.random() * (rect.width - state.boss1Polymorph.w - 20));
        state.boss1Polymorph.y = Math.max(10, Math.random() * (rect.height - state.boss1Polymorph.h - 20));
        state.boss1Polymorph.element.style.left = `${state.boss1Polymorph.x}px`;
        state.boss1Polymorph.element.style.top = `${state.boss1Polymorph.y}px`;

        const adsToSpam = Math.floor(Math.random() * 2) + 1; // antes 2 a 3: com os azuis acertando o boss, a tela lotava
        const size = adSize(260, 180);
        for (let i = 0; i < adsToSpam; i++) {
          const pos = randomAdPosition(size.w, size.h);
          spawnAdPopup(pos.x, pos.y, size.w, size.h);
        }

        showNotice(`⚡ TELEPORT & AD SPAM! (${state.boss1Polymorph.lives}/4 Vidas)`);
        repositionBoss1ShieldNode();
      }
    }

    function despawnBoss1() {
      if (state.boss1Polymorph && state.boss1Polymorph.element) {
        state.boss1Polymorph.element.remove();
      }
      state.boss1Polymorph = null;
      refreshBossHUD();
    }

    function spawnBoss2Ricochet(isHyperEmpowered = false) {
      if (state.boss2Ricochet) return;

      const bossTitleText = isHyperEmpowered ? "🚨 HYPER CHAOS OVERLORD (LVL 12)" : "🚨 BOSS RICOCHET SURGIU (LVL 6)";
      showNotice(bossTitleText);
      sound.playPenalty();

      const rect = playArea.getBoundingClientRect();
      const bW = Math.min(rect.width * 0.75, 500);
      const bH = Math.min(rect.height * 0.65, 320);

      const bossEl = document.createElement('div');
      bossEl.id = 'boss2Window';
      bossEl.className = 'absolute ricochet-boss-window bg-slate-950/95 rounded-xl z-30 flex flex-col justify-between p-4 shadow-2xl';
      bossEl.style.width = `${bW}px`;
      bossEl.style.height = `${bH}px`;
      bossEl.style.left = `${(rect.width - bW) / 2}px`;
      bossEl.style.top = `${(rect.height - bH) / 2}px`;

      bossEl.innerHTML = `
        <div class="flex justify-between items-center border-b-2 border-purple-400 pb-2 bg-purple-950/80 p-2 rounded">
          <span class="font-pixel text-xs sm:text-sm text-purple-300 glitch-text">
            <i class="fa-solid fa-biohazard text-rose-400"></i> ${isHyperEmpowered ? 'HYPER RICOCHET PRIME' : 'RICOCHET OVERLORD PRIME'}
          </span>
          <span class="text-xs bg-rose-900/80 px-2 py-1 rounded text-rose-200 font-bold">${isHyperEmpowered ? 'LVL 12 HYPER' : 'LVL 6 CHAOS'}</span>
        </div>
        
        <div class="relative flex-1 flex flex-col items-center justify-center p-4 my-2 border-2 border-dashed border-rose-500/70 bg-slate-900/90 rounded-lg overflow-hidden">
          <p class="text-center font-bold text-xs sm:text-base text-purple-200 z-10 my-2">
            ⚠ O BOSS RICOCHETIA E SOLTA ADWARES!<br>
            <span class="text-xs text-cyan-300 font-code font-bold">CLIQUE EM POPUPS AZUIS PARA CAUSAR DANO!</span>
          </p>

          <div id="boss2ShieldNode" class="absolute w-16 h-16 rounded-full border-4 border-cyan-300 bg-cyan-400/50 shadow-2xl shadow-cyan-300 cursor-pointer flex items-center justify-center font-bold text-cyan-100 animate-bounce z-20">
            <i class="fa-solid fa-shield-halved text-2xl"></i>
          </div>
        </div>
      `;

      playArea.appendChild(bossEl);

      // Velocidade em px por segundo (antes era por quadro e o boss ficava 2x mais rápido em monitores de 120 Hz)
      let baseVel = cfg().ricochetSpeed;
      let totalShields = 5;

      if (isHyperEmpowered) {
        baseVel *= 1.45;
        totalShields = 8;
      }

      state.boss2Ricochet = {
        element: bossEl,
        x: (rect.width - bW) / 2,
        y: (rect.height - bH) / 2,
        vx: baseVel,
        vy: baseVel * 0.8,
        w: bW,
        h: bH,
        lives: totalShields,
        maxLives: totalShields,
        isHyper: isHyperEmpowered,
        dropTimer: 0,
        slowLeft: 0
      };

      refreshBossHUD();
      dangerOverlay.className = "absolute inset-0 pointer-events-none z-0 boss2-strobe-active";

      const node = document.getElementById('boss2ShieldNode');
      node.addEventListener('pointerdown', hitBoss2Node);

      repositionBoss2ShieldNode();
    }

    function updateRicochetBossPhysics(dtMs) {
      const boss = state.boss2Ricochet;
      if (!boss || !boss.element) return;

      const rect = playArea.getBoundingClientRect();
      const seconds = dtMs / 1000;

      // O azul deixa o boss lento só por alguns segundos (antes o efeito era permanente e acumulava)
      const slowMult = boss.slowLeft > 0 ? 0.5 : 1;
      boss.slowLeft = Math.max(0, boss.slowLeft - dtMs);

      boss.x += boss.vx * seconds * slowMult;
      boss.y += boss.vy * seconds * slowMult;

      let bounced = false;

      if (boss.x <= 0) {
        boss.x = 0;
        boss.vx *= -1;
        bounced = true;
      } else if (boss.x + boss.w >= rect.width) {
        boss.x = rect.width - boss.w;
        boss.vx *= -1;
        bounced = true;
      }

      if (boss.y <= 0) {
        boss.y = 0;
        boss.vy *= -1;
        bounced = true;
      } else if (boss.y + boss.h >= rect.height) {
        boss.y = rect.height - boss.h;
        boss.vy *= -1;
        bounced = true;
      }

      if (bounced) sound.playRicochetBounce();

      boss.element.style.left = `${boss.x}px`;
      boss.element.style.top = `${boss.y}px`;

      boss.dropTimer += dtMs;
      const dropInterval = boss.isHyper ? 900 : cfg().ricochetDropEvery;
      if (boss.dropTimer > dropInterval && state.activePopups.length < 10) {
        boss.dropTimer = 0;
        const size = adSize(260, 180);
        const dropX = Math.max(10, Math.min(rect.width - size.w - 10, boss.x + (boss.w / 2) - size.w / 2));
        const dropY = Math.max(10, Math.min(rect.height - size.h - 10, boss.y + (boss.h / 2) - size.h / 2));
        spawnAdPopup(dropX, dropY, size.w, size.h);
      }
    }

    function repositionBoss2ShieldNode() {
      if (!state.boss2Ricochet) return;
      const node = document.getElementById('boss2ShieldNode');
      if (!node) return;

      const pW = state.boss2Ricochet.element.clientWidth - 80;
      const pH = state.boss2Ricochet.element.clientHeight - 110;

      node.style.left = `${Math.max(15, Math.floor(Math.random() * pW))}px`;
      node.style.top = `${Math.max(40, Math.floor(Math.random() * pH))}px`;
    }

    function hitBoss2Node(e) {
      if (e) e.stopPropagation();
      if (!state.boss2Ricochet || !state.active || (e && state.paused)) return;

      sound.playBossHit();
      state.boss2Ricochet.lives--;
      state.score += 75;

      refreshBossHUD();

      if (state.boss2Ricochet.lives <= 0) {
        sound.playCleanSuccess();
        showNotice("🏆 BOSS RICOCHET DESTRUÍDO!");
        state.score += state.boss2Ricochet.isHyper ? 1000 : 500;

        if (state.boss2Ricochet.element && state.boss2Ricochet.element.parentNode) {
          state.boss2Ricochet.element.remove();
        }
        state.boss2Ricochet = null;
        refreshBossHUD();
        dangerOverlay.className = "absolute inset-0 pointer-events-none z-0";
        state.infectionLevel = Math.max(0, state.infectionLevel - cfg().ricochetKillHeal);
        updateHUD();
      } else {
        showNotice(`⚡ SHIELD BREAK! (${state.boss2Ricochet.lives} Vidas restantes)`);
        repositionBoss2ShieldNode();
      }
    }

    // Mostra a barra do boss que importa: o Ricochet tem prioridade; com os dois vivos,
    // antes a barra misturava as vidas de um com o nome do outro
    function refreshBossHUD() {
      const ricochet = state.boss2Ricochet;
      const polymorph = state.boss1Polymorph;
      if (ricochet) {
        setupBossHUD(ricochet.isHyper ? "HYPER RICOCHET PRIME" : "RICOCHET OVERLORD", ricochet.maxLives);
        updateBossHUDLives(ricochet.lives);
      } else if (polymorph) {
        setupBossHUD(`BOSS CAMUFLADO (NÍVEL ${polymorph.level})`, 4);
        updateBossHUDLives(polymorph.lives);
      } else {
        document.getElementById('bossHUDBar').classList.add('hidden');
      }
    }

    function setupBossHUD(name, maxLives) {
      document.getElementById('bossNameTxt').innerText = name;
      document.getElementById('bossHUDBar').classList.remove('hidden');

      const container = document.getElementById('bossShieldContainer');
      container.innerHTML = '';
      for (let i = 1; i <= maxLives; i++) {
        container.innerHTML += `<div id="bossShieldSeg-${i}" class="flex-1 bg-purple-400 rounded border border-purple-200 transition-all duration-300"></div>`;
      }
    }

    function updateBossHUDLives(remainingLives) {
      const container = document.getElementById('bossShieldContainer');
      if (!container) return;
      const children = container.children;

      for (let i = 0; i < children.length; i++) {
        if (i < remainingLives) {
          children[i].className = "flex-1 bg-purple-400 rounded border border-purple-200 transition-all duration-300";
        } else {
          children[i].className = "flex-1 bg-slate-800 rounded border border-slate-700 transition-all duration-300 opacity-40";
        }
      }
    }

    function increaseInfection(amount) {
      if (!state.active) return;
      state.infectionLevel = Math.max(0, Math.min(100, state.infectionLevel + amount));
      updateHUD();

      if (state.infectionLevel >= 100) {
        triggerGameOver();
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

      // A cor da barra muda sempre; com o Ricochet vivo, só o fundo fica com o efeito dele
      // (antes a barra ficava verde mesmo em 90% durante o boss)
      const ricochetActive = !!state.boss2Ricochet;

      if (percent < 40) {
        bar.className = "h-full bg-emerald-500 transition-all duration-200";
        percentTxt.className = "text-emerald-400 font-bold";
        if (!ricochetActive) dangerOverlay.className = "absolute inset-0 pointer-events-none z-0";
      } else if (percent < 75) {
        bar.className = "h-full bg-yellow-500 transition-all duration-200";
        percentTxt.className = "text-yellow-400 font-bold";
        
        if (!ricochetActive) {
          dangerOverlay.className = "absolute inset-0 pointer-events-none z-0 danger-bg-active";
          dangerOverlay.style.setProperty('--danger-opacity', '0.25');
          dangerOverlay.style.setProperty('--danger-speed', '0.8s');
        }
      } else {
        bar.className = "h-full bg-rose-600 transition-all duration-200 animate-pulse";
        percentTxt.className = "text-rose-400 font-bold animate-pulse";

        if (!ricochetActive) {
          dangerOverlay.className = "absolute inset-0 pointer-events-none z-0 danger-bg-active";
          dangerOverlay.style.setProperty('--danger-opacity', '0.3');
          dangerOverlay.style.setProperty('--danger-speed', '0.6s'); // antes 0.35s (quase 3 flashes por segundo)
        }
      }
    }

    function showNotice(msg) {
      floatingNotice.innerText = msg;
      floatingNotice.classList.remove('opacity-0');
      floatingNotice.classList.add('opacity-100');

      // Um aviso novo ganha seus 2,2s inteiros (antes o timer do aviso anterior o apagava antes da hora)
      clearTimeout(state.noticeTimeoutId);
      state.noticeTimeoutId = setTimeout(hideNotice, 2200);
    }

    function hideNotice() {
      clearTimeout(state.noticeTimeoutId);
      floatingNotice.classList.remove('opacity-100');
      floatingNotice.classList.add('opacity-0');
    }

    function saveScoreToLog() {
      const logs = JSON.parse(localStorage.getItem('verificaLinks_log_v2') || '[]');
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

      localStorage.setItem('verificaLinks_log_v2', JSON.stringify(logs));
    }

    function renderScoreLogTable() {
      const logs = JSON.parse(localStorage.getItem('verificaLinks_log_v2') || '[]');
      const tbody = document.getElementById('leaderboardLogTable');
      tbody.innerHTML = '';

      if (logs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="p-4 text-center text-slate-500 italic">Nenhum registro encontrado. Jogue uma partida!</td></tr>`;
        return;
      }

      logs.forEach((log, index) => {
        const modeBadge = log.mode === 'INFECTED' 
          ? `<span class="bg-rose-950 text-rose-300 border border-rose-500 px-1.5 py-0.5 rounded text-[10px] font-bold">INFECTADO</span>`
          : `<span class="bg-cyan-950 text-cyan-300 border border-cyan-400 px-1.5 py-0.5 rounded text-[10px] font-bold">NORMAL</span>`;

        // Apelido escapado: um nick com HTML não quebra mais a tabela de recordes
        tbody.innerHTML += `
          <tr class="hover:bg-slate-900/60 transition">
            <td class="p-2 text-cyan-400 font-bold">${index + 1}</td>
            <td class="p-2 font-bold">${escapeHTML(log.nickname)}</td>
            <td class="p-2">${modeBadge}</td>
            <td class="p-2 text-slate-300">${escapeHTML(log.time)}</td>
            <td class="p-2 text-right font-pixel text-yellow-300">${Number(log.score) || 0}</td>
          </tr>
        `;
      });
    }

    function clearScoreLog() {
      if (confirm("Deseja realmente limpar todo o histórico de pontuações?")) {
        localStorage.removeItem('verificaLinks_log_v2');
        renderScoreLogTable();
      }
    }

    function triggerGameOver() {
      if (!state.active) return;
      state.active = false;

      clearInterval(state.secondClockId);
      cancelAnimationFrame(state.gameLoopId);
      clearCursorCanvas();
      playArea.classList.remove('shake-active');
      dangerOverlay.className = "absolute inset-0 pointer-events-none z-0";

      sound.playGameOver();
      saveScoreToLog();

      document.getElementById('goNickname').innerText = state.nickname;
      document.getElementById('goModePlayed').innerText = state.gameMode === 'INFECTED' ? 'NÍVEL INFECTADO (20s)' : 'MODO NORMAL (60s)';
      document.getElementById('goReachedLevel').innerText = `NÍVEL ${state.level}`;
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

    // Pausa de verdade: o relógio do jogo para, então avisos, spawns e bosses congelam.
    // Antes os avisos continuavam correndo e, ao voltar, nasciam um vermelho e um azul na hora.
    function setPaused(paused) {
      state.paused = paused;
      const icon = document.getElementById('pauseIcon');
      if (icon) icon.className = paused ? "fa-solid fa-play text-green-400" : "fa-solid fa-pause text-yellow-400";
      if (paused) {
        clearCursorCanvas();
        playArea.classList.remove('shake-active');
      }
    }

    function togglePause() {
      if (!state.active) return;
      setPaused(!state.paused);
      showNotice(state.paused ? "JOGO PAUSADO" : "JOGO RETOMADO");
    }

    function restartGame() {
      document.getElementById('homeConfirmModal').classList.add('hidden');
      startGame();
    }

    function returnToMenu() {
      state.active = false;
      clearInterval(state.secondClockId);
      cancelAnimationFrame(state.gameLoopId);
      clearCursorCanvas();
      setPaused(false);
      state.boss1Polymorph = null;
      state.boss2Ricochet = null;
      document.getElementById('bossHUDBar').classList.add('hidden');
      dangerOverlay.className = "absolute inset-0 pointer-events-none z-0";
      hideNotice();

      document.getElementById('gameOverModal').classList.add('hidden');
      document.getElementById('startModal').classList.remove('hidden');
      clearAllGameElements();
      switchMenuTab('MODES');
    }

    window.onload = () => {
      renderScoreLogTable();
    };
  
