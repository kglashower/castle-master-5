(function () {
  "use strict";

  const CONFIG = {
    player: {
      size: 26,
      speed: 228,
      maxHealth: 100,
      attackRange: 60,
      attackDamage: 24,
      attackCooldown: 320,
      attackDuration: 140,
      invulnerabilityMs: 850,
      rescueRange: 42
    },
    enemies: {
      goblin: {
        name: "Goblin",
        size: 24,
        speed: 104,
        health: 38,
        damage: 11,
        score: 70,
        color: "#8dd35f",
        accent: "#31482d",
        weight: 0.62
      },
      troll: {
        name: "Cave Troll",
        size: 34,
        speed: 68,
        health: 90,
        damage: 18,
        score: 160,
        color: "#66b978",
        accent: "#203a34",
        weight: 0.26
      },
      giant: {
        name: "Giant",
        size: 48,
        speed: 52,
        health: 165,
        damage: 28,
        score: 340,
        color: "#c68f59",
        accent: "#513826",
        weight: 0.12
      }
    },
    spawning: {
      baseSpawnInterval: 1700,
      minimumSpawnInterval: 520,
      villagerSpawnInterval: 9800,
      maxVillagers: 2,
      maxEnemiesBase: 10,
      scalingCurve: 0.09,
      tierInterval: 24
    },
    audio: {
      masterVolume: 0.18,
      musicTempo: 124,
      melodyTiming: 0.5,
      sfx: {
        attack: 0.08,
        hit: 0.06,
        rescue: 0.09,
        damage: 0.08,
        gameOver: 0.12
      }
    },
    controls: {
      mobileButtonSize: 72,
      deadzone: 0.18,
      repeatAttack: false
    },
    splash: {
      animationDuration: 1700,
      promptPulseSpeed: 1150,
      castleRiseTiming: 1900,
      transitionFade: 320
    },
    world: {
      width: 1600,
      height: 1000,
      obstacleCount: 18,
      tileSize: 40,
      decorCount: 60
    }
  };

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const splashScreen = document.getElementById("splashScreen");
  const gameOverScreen = document.getElementById("gameOverScreen");
  const startPrompt = document.getElementById("startPrompt");
  const mobileControls = document.getElementById("mobileControls");
  const healthFill = document.getElementById("healthFill");
  const healthValue = document.getElementById("healthValue");
  const scoreValue = document.getElementById("scoreValue");
  const rescuedValue = document.getElementById("rescuedValue");
  const dangerValue = document.getElementById("dangerValue");
  const finalScoreValue = document.getElementById("finalScoreValue");
  const finalRescuedValue = document.getElementById("finalRescuedValue");

  const input = createInputManager();
  const audio = createAudioManager(CONFIG.audio);

  const state = {
    mode: "splash",
    pointerMode: detectMobile() ? "mobile" : "desktop",
    width: window.innerWidth,
    height: window.innerHeight,
    time: 0,
    elapsed: 0,
    difficulty: 1,
    score: 0,
    rescued: 0,
    camera: { x: 0, y: 0 },
    world: createWorld(),
    player: null,
    enemies: [],
    villagers: [],
    particles: [],
    spawnTimer: 0,
    villagerTimer: 0,
    hitFlash: 0
  };

  let animationFrame = 0;
  let lastTimestamp = 0;

  initialize();

  function initialize() {
    resizeCanvas();
    configureTouchControls();
    updatePrompt();
    resetGame();
    attachEvents();
    animationFrame = requestAnimationFrame(frame);
  }

  function attachEvents() {
    window.addEventListener("resize", handleResize);
    document.addEventListener("keydown", input.handleKeyDown);
    document.addEventListener("keyup", input.handleKeyUp);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    canvas.addEventListener("pointerdown", handlePrimaryAction);
    splashScreen.addEventListener("pointerdown", handlePrimaryAction);
    gameOverScreen.addEventListener("pointerdown", handlePrimaryAction);
  }

  function handlePrimaryAction() {
    input.markUserInteraction();
    audio.unlock();

    if (state.mode === "splash") {
      startGame();
    } else if (state.mode === "gameOver") {
      restartGame();
    }
  }

  function handleResize() {
    resizeCanvas();
    state.pointerMode = detectMobile() ? "mobile" : "desktop";
    updatePrompt();
    configureTouchControls();
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      input.reset();
      audio.suspend();
    } else {
      audio.resume();
    }
  }

  function resizeCanvas() {
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    canvas.width = Math.floor(state.width * dpr);
    canvas.height = Math.floor(state.height * dpr);
    canvas.style.width = state.width + "px";
    canvas.style.height = state.height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }

  function configureTouchControls() {
    const mobile = state.pointerMode === "mobile";
    mobileControls.classList.toggle("mobile-controls--visible", mobile);
    mobileControls.style.setProperty("--control-size", CONFIG.controls.mobileButtonSize + "px");

    const controls = mobileControls.querySelectorAll("[data-control]");
    controls.forEach((button) => {
      button.onpointerdown = null;
      button.onpointerup = null;
      button.onpointercancel = null;
      button.onpointerleave = null;
      if (!mobile) {
        button.classList.remove("is-active");
        return;
      }

      const control = button.dataset.control;
      button.onpointerdown = (event) => {
        event.preventDefault();
        input.markUserInteraction();
        audio.unlock();
        input.setTouchControl(control, true);
        button.classList.add("is-active");

        if (state.mode === "splash") {
          startGame();
        } else if (state.mode === "gameOver") {
          restartGame();
        }
      };

      const release = (event) => {
        event.preventDefault();
        input.setTouchControl(control, false);
        button.classList.remove("is-active");
      };

      button.onpointerup = release;
      button.onpointercancel = release;
      button.onpointerleave = release;
    });
  }

  function updatePrompt() {
    startPrompt.textContent = state.pointerMode === "mobile" ? "Tap to Start" : "Press Start";
  }

  function detectMobile() {
    return window.matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  }

  function resetGame() {
    state.time = 0;
    state.elapsed = 0;
    state.difficulty = 1;
    state.score = 0;
    state.rescued = 0;
    state.enemies = [];
    state.villagers = [];
    state.particles = [];
    state.spawnTimer = 600;
    state.villagerTimer = CONFIG.spawning.villagerSpawnInterval * 0.75;
    state.hitFlash = 0;
    state.world = createWorld();
    state.player = createPlayer();
    updateHud();
    hideGameOver();
  }

  function startGame() {
    state.mode = "playing";
    splashScreen.classList.remove("overlay--active");
    splashScreen.setAttribute("aria-hidden", "true");
    audio.startMusic();
  }

  function triggerGameOver() {
    state.mode = "gameOver";
    finalScoreValue.textContent = String(state.score);
    finalRescuedValue.textContent = String(state.rescued);
    gameOverScreen.classList.add("overlay--active");
    gameOverScreen.setAttribute("aria-hidden", "false");
    audio.stopMusic();
    audio.playSfx("gameOver");
  }

  function hideGameOver() {
    gameOverScreen.classList.remove("overlay--active");
    gameOverScreen.setAttribute("aria-hidden", "true");
  }

  function restartGame() {
    resetGame();
    state.mode = "playing";
    audio.startMusic();
  }

  function frame(timestamp) {
    const delta = Math.min(33, timestamp - (lastTimestamp || timestamp));
    lastTimestamp = timestamp;

    update(delta);
    render();
    animationFrame = requestAnimationFrame(frame);
  }

  function update(delta) {
    input.update();
    audio.update(delta);

    if (state.mode === "splash") {
      if (input.consumeStartPressed()) {
        handlePrimaryAction();
      }
      return;
    }

    if (state.mode === "gameOver") {
      updateParticles(delta);
      if (input.consumeStartPressed()) {
        restartGame();
      }
      return;
    }

    state.time += delta;
    state.elapsed += delta;
    state.difficulty = 1 + Math.floor(state.elapsed / (CONFIG.spawning.tierInterval * 1000));
    state.hitFlash = Math.max(0, state.hitFlash - delta / 400);

    updatePlayer(delta);
    updateEnemies(delta);
    updateVillagers(delta);
    updateParticles(delta);
    updateSpawning(delta);
    updateCamera();
    updateHud();

    if (state.player.health <= 0) {
      triggerGameOver();
    }
  }

  function updatePlayer(delta) {
    const player = state.player;
    const move = input.getMovement();
    const moveLength = Math.hypot(move.x, move.y);
    if (moveLength > CONFIG.controls.deadzone) {
      const nx = move.x / moveLength;
      const ny = move.y / moveLength;
      player.vx = nx * CONFIG.player.speed;
      player.vy = ny * CONFIG.player.speed;
      player.facing.x = nx;
      player.facing.y = ny;
    } else {
      player.vx = 0;
      player.vy = 0;
    }

    player.attackCooldown = Math.max(0, player.attackCooldown - delta);
    player.attackTimer = Math.max(0, player.attackTimer - delta);
    player.invulnerableTimer = Math.max(0, player.invulnerableTimer - delta);

    if (input.shouldAttack() && player.attackCooldown <= 0) {
      performAttack(player);
    }

    moveEntityWithCollisions(player, player.vx * (delta / 1000), player.vy * (delta / 1000));

    player.x = clamp(player.x, player.radius, state.world.width - player.radius);
    player.y = clamp(player.y, player.radius, state.world.height - player.radius);
  }

  function performAttack(player) {
    player.attackCooldown = CONFIG.player.attackCooldown;
    player.attackTimer = CONFIG.player.attackDuration;
    audio.playSfx("attack");

    const attackOriginX = player.x + player.facing.x * CONFIG.player.attackRange * 0.5;
    const attackOriginY = player.y + player.facing.y * CONFIG.player.attackRange * 0.5;

    state.enemies.forEach((enemy) => {
      const distance = distanceBetween(attackOriginX, attackOriginY, enemy.x, enemy.y);
      if (distance > CONFIG.player.attackRange + enemy.radius) {
        return;
      }

      const directionToEnemy = normalize(enemy.x - player.x, enemy.y - player.y);
      const facingDot = directionToEnemy.x * player.facing.x + directionToEnemy.y * player.facing.y;
      if (facingDot < 0.15) {
        return;
      }

      enemy.health -= CONFIG.player.attackDamage;
      enemy.hitTimer = 120;
      enemy.x += directionToEnemy.x * 8;
      enemy.y += directionToEnemy.y * 8;
      createBurst(enemy.x, enemy.y, enemy.color, 6, 1.8);
      audio.playSfx("hit");

      if (enemy.health <= 0) {
        state.score += enemy.score;
        createBurst(enemy.x, enemy.y, "#ffe39e", 12, 2.2);
      }
    });

    state.enemies = state.enemies.filter((enemy) => enemy.health > 0);
  }

  function updateEnemies(delta) {
    const player = state.player;

    for (const enemy of state.enemies) {
      enemy.hitTimer = Math.max(0, enemy.hitTimer - delta);
      enemy.attackTimer = Math.max(0, enemy.attackTimer - delta);

      const toPlayer = normalize(player.x - enemy.x + enemy.wobble.x, player.y - enemy.y + enemy.wobble.y);
      const speed = enemy.speed * (1 + (state.difficulty - 1) * 0.03);
      enemy.vx = toPlayer.x * speed;
      enemy.vy = toPlayer.y * speed;

      moveEntityWithCollisions(enemy, enemy.vx * (delta / 1000), enemy.vy * (delta / 1000));

      const dist = distanceBetween(enemy.x, enemy.y, player.x, player.y);
      if (dist < enemy.radius + player.radius + 6 && enemy.attackTimer <= 0) {
        enemy.attackTimer = 780;
        if (player.invulnerableTimer <= 0) {
          player.health = Math.max(0, player.health - enemy.damage);
          player.invulnerableTimer = CONFIG.player.invulnerabilityMs;
          state.hitFlash = 1;
          createBurst(player.x, player.y, "#ff7b54", 10, 2.1);
          audio.playSfx("damage");
        }
      }
    }
  }

  function updateVillagers(delta) {
    for (const villager of state.villagers) {
      villager.bob += delta * 0.006;
    }

    state.villagers = state.villagers.filter((villager) => {
      const rescued = distanceBetween(state.player.x, state.player.y, villager.x, villager.y) < CONFIG.player.rescueRange + villager.radius;
      if (rescued) {
        state.rescued += 1;
        state.score += 220 + state.difficulty * 25;
        state.player.health = Math.min(CONFIG.player.maxHealth, state.player.health + 8);
        createBurst(villager.x, villager.y, "#8fffc1", 14, 2.5);
        audio.playSfx("rescue");
        return false;
      }
      return true;
    });
  }

  function updateParticles(delta) {
    state.particles = state.particles.filter((particle) => {
      particle.life -= delta;
      particle.x += particle.vx * (delta / 1000);
      particle.y += particle.vy * (delta / 1000);
      particle.vx *= 0.98;
      particle.vy *= 0.98;
      return particle.life > 0;
    });
  }

  function updateSpawning(delta) {
    const maxEnemies = CONFIG.spawning.maxEnemiesBase + state.difficulty * 3;
    state.spawnTimer -= delta;
    state.villagerTimer -= delta;

    if (state.spawnTimer <= 0 && state.enemies.length < maxEnemies) {
      spawnEnemy();
      const difficultyFactor = 1 + state.elapsed / 1000 * CONFIG.spawning.scalingCurve * 0.1;
      state.spawnTimer = clamp(
        CONFIG.spawning.baseSpawnInterval / difficultyFactor,
        CONFIG.spawning.minimumSpawnInterval,
        CONFIG.spawning.baseSpawnInterval
      );
    }

    if (state.villagerTimer <= 0 && state.villagers.length < CONFIG.spawning.maxVillagers) {
      spawnVillager();
      state.villagerTimer = Math.max(4200, CONFIG.spawning.villagerSpawnInterval - state.difficulty * 220);
    }
  }

  function updateCamera() {
    state.camera.x = clamp(state.player.x - state.width / 2, 0, state.world.width - state.width);
    state.camera.y = clamp(state.player.y - state.height / 2, 0, state.world.height - state.height);
  }

  function updateHud() {
    const healthPercent = Math.max(0, state.player.health / CONFIG.player.maxHealth);
    healthFill.style.transform = "scaleX(" + healthPercent.toFixed(3) + ")";
    healthValue.textContent = String(Math.ceil(state.player.health));
    scoreValue.textContent = String(state.score);
    rescuedValue.textContent = String(state.rescued);
    dangerValue.textContent = String(state.difficulty);
  }

  function render() {
    ctx.clearRect(0, 0, state.width, state.height);
    renderWorld();
    renderObstacles();
    renderVillagers();
    renderEnemies();
    renderPlayer();
    renderParticles();
    renderAtmosphere();
  }

  function renderWorld() {
    const world = state.world;
    const tileSize = world.tileSize;
    const startX = Math.floor(state.camera.x / tileSize) * tileSize;
    const endX = state.camera.x + state.width + tileSize;
    const startY = Math.floor(state.camera.y / tileSize) * tileSize;
    const endY = state.camera.y + state.height + tileSize;

    for (let y = startY; y < endY; y += tileSize) {
      for (let x = startX; x < endX; x += tileSize) {
        const tileValue = Math.abs(((x / tileSize) * 17 + (y / tileSize) * 31 + world.seed) % 7);
        ctx.fillStyle = tileValue < 2 ? "#171c30" : tileValue < 5 ? "#11162a" : "#1c2138";
        ctx.fillRect(x - state.camera.x, y - state.camera.y, tileSize, tileSize);

        if (tileValue === 0) {
          ctx.fillStyle = "rgba(110, 198, 255, 0.06)";
          ctx.fillRect(x - state.camera.x + 6, y - state.camera.y + 6, 8, 8);
        }
      }
    }

    for (const decor of world.decor) {
      const screenX = decor.x - state.camera.x;
      const screenY = decor.y - state.camera.y;
      if (screenX < -40 || screenX > state.width + 40 || screenY < -40 || screenY > state.height + 40) {
        continue;
      }

      if (decor.type === "torch") {
        ctx.fillStyle = "#48351d";
        ctx.fillRect(screenX - 3, screenY - 10, 6, 18);
        ctx.fillStyle = "#ffb347";
        ctx.fillRect(screenX - 4, screenY - 16, 8, 8);
        ctx.fillStyle = "rgba(255, 179, 71, 0.14)";
        ctx.beginPath();
        ctx.arc(screenX, screenY - 10, 24, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "rgba(160, 167, 190, 0.18)";
        ctx.fillRect(screenX - 6, screenY - 4, 12, 8);
      }
    }
  }

  function renderObstacles() {
    for (const obstacle of state.world.obstacles) {
      const x = obstacle.x - state.camera.x;
      const y = obstacle.y - state.camera.y;
      if (x + obstacle.width < 0 || y + obstacle.height < 0 || x > state.width || y > state.height) {
        continue;
      }

      ctx.fillStyle = "#2f3551";
      ctx.fillRect(x, y, obstacle.width, obstacle.height);
      ctx.fillStyle = "#445075";
      ctx.fillRect(x + 4, y + 4, obstacle.width - 8, obstacle.height - 8);
      ctx.fillStyle = "#6676a5";
      ctx.fillRect(x + 6, y + 6, obstacle.width - 12, 6);
    }
  }

  function renderPlayer() {
    const player = state.player;
    const x = player.x - state.camera.x;
    const y = player.y - state.camera.y;

    if (player.attackTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#fff0a3";
      const angle = Math.atan2(player.facing.y, player.facing.x);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, CONFIG.player.attackRange, angle - 0.55, angle + 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (player.invulnerableTimer > 0 && Math.floor(player.invulnerableTimer / 70) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    ctx.fillStyle = "#6ec6ff";
    ctx.fillRect(x - 10, y - 14, 20, 28);
    ctx.fillStyle = "#d8efff";
    ctx.fillRect(x - 8, y - 20, 16, 10);
    ctx.fillStyle = "#f0c674";
    ctx.fillRect(x - 5, y - 24, 10, 6);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(x + player.facing.x * 12 - 3, y + player.facing.y * 12 - 3, 6, 6);
    ctx.globalAlpha = 1;
  }

  function renderEnemies() {
    for (const enemy of state.enemies) {
      const x = enemy.x - state.camera.x;
      const y = enemy.y - state.camera.y;

      ctx.fillStyle = enemy.hitTimer > 0 ? "#fff5bf" : enemy.color;
      ctx.fillRect(x - enemy.radius, y - enemy.radius, enemy.radius * 2, enemy.radius * 2);
      ctx.fillStyle = enemy.accent;
      ctx.fillRect(x - enemy.radius + 5, y - 4, enemy.radius * 2 - 10, 8);
      ctx.fillStyle = "#111";
      ctx.fillRect(x - 6, y - 8, 4, 4);
      ctx.fillRect(x + 2, y - 8, 4, 4);

      ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
      ctx.fillRect(x - enemy.radius, y + enemy.radius + 6, enemy.radius * 2, 4);
    }
  }

  function renderVillagers() {
    for (const villager of state.villagers) {
      const x = villager.x - state.camera.x;
      const y = villager.y - state.camera.y + Math.sin(villager.bob) * 2;
      ctx.fillStyle = "#ffe39e";
      ctx.fillRect(x - 9, y - 11, 18, 22);
      ctx.fillStyle = "#ff8f70";
      ctx.fillRect(x - 7, y - 19, 14, 8);
      ctx.fillStyle = "rgba(143, 255, 193, 0.22)";
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function renderParticles() {
    for (const particle of state.particles) {
      const alpha = particle.life / particle.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x - state.camera.x, particle.y - state.camera.y, particle.size, particle.size);
      ctx.globalAlpha = 1;
    }
  }

  function renderAtmosphere() {
    if (state.hitFlash > 0) {
      ctx.fillStyle = "rgba(255, 93, 115, " + (state.hitFlash * 0.15).toFixed(3) + ")";
      ctx.fillRect(0, 0, state.width, state.height);
    }

    ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
    ctx.fillRect(0, 0, state.width, 18);
    ctx.fillRect(0, state.height - 18, state.width, 18);
  }

  function createWorld() {
    const seed = Math.floor(Math.random() * 100000);
    return {
      width: CONFIG.world.width,
      height: CONFIG.world.height,
      tileSize: CONFIG.world.tileSize,
      seed,
      obstacles: generateObstacles(seed),
      decor: generateDecor(seed)
    };
  }

  function generateObstacles(seed) {
    const obstacles = [];
    for (let i = 0; i < CONFIG.world.obstacleCount; i += 1) {
      const width = 50 + ((seed + i * 17) % 3) * 26;
      const height = 50 + ((seed + i * 29) % 3) * 30;
      const x = 80 + ((seed * (i + 11)) % (CONFIG.world.width - width - 160));
      const y = 80 + (((seed + 37) * (i + 7)) % (CONFIG.world.height - height - 160));
      const safeFromCenter = distanceBetween(x + width / 2, y + height / 2, CONFIG.world.width / 2, CONFIG.world.height / 2);
      if (safeFromCenter < 180) {
        continue;
      }
      obstacles.push({ x, y, width, height });
    }
    return obstacles;
  }

  function generateDecor(seed) {
    const decor = [];
    for (let i = 0; i < CONFIG.world.decorCount; i += 1) {
      const type = (seed + i * 13) % 4 === 0 ? "torch" : "rubble";
      decor.push({
        type,
        x: 28 + ((seed + i * 127) % (CONFIG.world.width - 56)),
        y: 28 + ((seed * 3 + i * 67) % (CONFIG.world.height - 56))
      });
    }
    return decor;
  }

  function createPlayer() {
    return {
      x: CONFIG.world.width / 2,
      y: CONFIG.world.height / 2,
      vx: 0,
      vy: 0,
      radius: CONFIG.player.size / 2,
      health: CONFIG.player.maxHealth,
      attackCooldown: 0,
      attackTimer: 0,
      invulnerableTimer: 0,
      facing: { x: 1, y: 0 }
    };
  }

  function spawnEnemy() {
    const type = chooseEnemyType();
    const stats = CONFIG.enemies[type];
    const spawnPoint = findSpawnPoint(stats.size + 20, true);
    state.enemies.push({
      type,
      x: spawnPoint.x,
      y: spawnPoint.y,
      vx: 0,
      vy: 0,
      radius: stats.size / 2,
      speed: stats.speed,
      health: stats.health + state.difficulty * (type === "giant" ? 15 : type === "troll" ? 8 : 4),
      damage: stats.damage + Math.floor(state.difficulty * 0.8),
      score: stats.score,
      color: stats.color,
      accent: stats.accent,
      hitTimer: 0,
      attackTimer: 0,
      wobble: {
        x: randomRange(-22, 22),
        y: randomRange(-22, 22)
      }
    });
  }

  function spawnVillager() {
    const spawnPoint = findSpawnPoint(18, false);
    state.villagers.push({
      x: spawnPoint.x,
      y: spawnPoint.y,
      radius: 10,
      bob: Math.random() * Math.PI * 2
    });
  }

  function chooseEnemyType() {
    const elapsedBias = Math.min(0.26, state.elapsed / 100000);
    const weights = [
      { type: "goblin", weight: CONFIG.enemies.goblin.weight - elapsedBias * 0.5 },
      { type: "troll", weight: CONFIG.enemies.troll.weight + elapsedBias * 0.3 },
      { type: "giant", weight: CONFIG.enemies.giant.weight + elapsedBias * 0.2 }
    ];
    const total = weights.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = Math.random() * total;
    for (const entry of weights) {
      roll -= entry.weight;
      if (roll <= 0) {
        return entry.type;
      }
    }
    return "goblin";
  }

  function findSpawnPoint(radius, avoidEnemies) {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const edge = Math.floor(Math.random() * 4);
      let x = 0;
      let y = 0;
      if (edge === 0) {
        x = randomRange(radius, state.world.width - radius);
        y = radius;
      } else if (edge === 1) {
        x = state.world.width - radius;
        y = randomRange(radius, state.world.height - radius);
      } else if (edge === 2) {
        x = randomRange(radius, state.world.width - radius);
        y = state.world.height - radius;
      } else {
        x = radius;
        y = randomRange(radius, state.world.height - radius);
      }

      if (distanceBetween(x, y, state.player.x, state.player.y) < 280) {
        continue;
      }

      const overlapsObstacle = state.world.obstacles.some((obstacle) => circleIntersectsRect(x, y, radius, obstacle));
      if (overlapsObstacle) {
        continue;
      }

      if (avoidEnemies) {
        const crowding = state.enemies.some((enemy) => distanceBetween(x, y, enemy.x, enemy.y) < radius + enemy.radius + 36);
        if (crowding) {
          continue;
        }
      }

      return { x, y };
    }

    return { x: radius + 20, y: radius + 20 };
  }

  function moveEntityWithCollisions(entity, dx, dy) {
    entity.x += dx;
    for (const obstacle of state.world.obstacles) {
      if (circleIntersectsRect(entity.x, entity.y, entity.radius, obstacle)) {
        entity.x -= dx;
        break;
      }
    }

    entity.y += dy;
    for (const obstacle of state.world.obstacles) {
      if (circleIntersectsRect(entity.x, entity.y, entity.radius, obstacle)) {
        entity.y -= dy;
        break;
      }
    }
  }

  function createBurst(x, y, color, count, force) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = randomRange(18, 86) * force;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: Math.random() > 0.5 ? 4 : 6,
        life: randomRange(180, 420),
        maxLife: 420
      });
    }
  }

  function createInputManager() {
    const keys = {
      ArrowUp: false,
      ArrowDown: false,
      ArrowLeft: false,
      ArrowRight: false,
      Space: false,
      Enter: false
    };
    const touch = {
      up: false,
      down: false,
      left: false,
      right: false,
      attack: false
    };
    let startPressed = false;
    let attackLatch = false;

    return {
      handleKeyDown(event) {
        const code = event.code;
        if (code in keys) {
          keys[code] = true;
          if (code === "Space" || code === "ArrowUp" || code === "ArrowDown" || code === "ArrowLeft" || code === "ArrowRight") {
            event.preventDefault();
          }
          if (code === "Space" || code === "Enter") {
            startPressed = true;
          }
        }
      },
      handleKeyUp(event) {
        const code = event.code;
        if (code in keys) {
          keys[code] = false;
          if (code === "Space") {
            attackLatch = false;
          }
        }
      },
      setTouchControl(control, active) {
        if (control in touch) {
          touch[control] = active;
          if (control === "attack" && !active) {
            attackLatch = false;
          }
          if (active && control === "attack") {
            startPressed = true;
          }
        }
      },
      getMovement() {
        const x = (keys.ArrowRight || touch.right ? 1 : 0) - (keys.ArrowLeft || touch.left ? 1 : 0);
        const y = (keys.ArrowDown || touch.down ? 1 : 0) - (keys.ArrowUp || touch.up ? 1 : 0);
        return { x, y };
      },
      shouldAttack() {
        const attackHeld = keys.Space || touch.attack;
        if (!attackHeld) {
          attackLatch = false;
          return false;
        }

        if (CONFIG.controls.repeatAttack) {
          return true;
        }

        if (attackLatch) {
          return false;
        }

        attackLatch = true;
        return true;
      },
      consumeStartPressed() {
        const pressed = startPressed;
        startPressed = false;
        return pressed;
      },
      update() {
        if (state.mode === "playing" && keys.Enter) {
          startPressed = false;
        }
      },
      markUserInteraction() {
        startPressed = true;
      },
      reset() {
        Object.keys(keys).forEach((key) => {
          keys[key] = false;
        });
        Object.keys(touch).forEach((key) => {
          touch[key] = false;
        });
        startPressed = false;
        attackLatch = false;
      }
    };
  }

  function createAudioManager(audioConfig) {
    let context = null;
    let masterGain = null;
    let musicGain = null;
    let musicTimer = 0;
    let melodyStep = 0;
    let playingMusic = false;

    const melody = [261.63, 329.63, 392, 329.63, 293.66, 349.23, 440, 349.23];
    const bass = [130.81, 146.83, 196, 146.83];

    function ensureContext() {
      if (context) {
        return;
      }

      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        return;
      }

      context = new AudioContextClass();
      masterGain = context.createGain();
      masterGain.gain.value = audioConfig.masterVolume;
      masterGain.connect(context.destination);

      musicGain = context.createGain();
      musicGain.gain.value = 0;
      musicGain.connect(masterGain);
    }

    function playTone(frequency, duration, type, volume, when, destination) {
      if (!context) {
        return;
      }

      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, when);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(volume, when + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
      oscillator.connect(gain);
      gain.connect(destination || masterGain);
      oscillator.start(when);
      oscillator.stop(when + duration + 0.02);
    }

    return {
      unlock() {
        ensureContext();
        if (context && context.state === "suspended") {
          context.resume();
        }
      },
      startMusic() {
        ensureContext();
        if (!context || !musicGain || playingMusic) {
          return;
        }

        playingMusic = true;
        musicTimer = 0;
        melodyStep = 0;
        musicGain.gain.cancelScheduledValues(context.currentTime);
        musicGain.gain.linearRampToValueAtTime(0.55, context.currentTime + 0.2);
      },
      stopMusic() {
        if (!context || !musicGain) {
          playingMusic = false;
          return;
        }
        playingMusic = false;
        musicGain.gain.cancelScheduledValues(context.currentTime);
        musicGain.gain.linearRampToValueAtTime(0.0001, context.currentTime + 0.18);
      },
      playSfx(type) {
        ensureContext();
        if (!context || !masterGain) {
          return;
        }

        const now = context.currentTime;
        if (type === "attack") {
          playTone(520, 0.07, "square", audioConfig.sfx.attack, now, masterGain);
          playTone(180, 0.09, "triangle", audioConfig.sfx.attack * 0.8, now + 0.01, masterGain);
        } else if (type === "hit") {
          playTone(220, 0.08, "sawtooth", audioConfig.sfx.hit, now, masterGain);
        } else if (type === "rescue") {
          playTone(660, 0.12, "square", audioConfig.sfx.rescue, now, masterGain);
          playTone(990, 0.16, "triangle", audioConfig.sfx.rescue * 0.8, now + 0.05, masterGain);
        } else if (type === "damage") {
          playTone(140, 0.11, "sawtooth", audioConfig.sfx.damage, now, masterGain);
          playTone(92, 0.14, "triangle", audioConfig.sfx.damage * 0.7, now + 0.02, masterGain);
        } else if (type === "gameOver") {
          playTone(220, 0.18, "square", audioConfig.sfx.gameOver, now, masterGain);
          playTone(164.81, 0.24, "triangle", audioConfig.sfx.gameOver * 0.8, now + 0.16, masterGain);
          playTone(130.81, 0.3, "triangle", audioConfig.sfx.gameOver * 0.7, now + 0.32, masterGain);
        }
      },
      update(delta) {
        if (!context || !playingMusic) {
          return;
        }

        const beatMs = (60000 / audioConfig.musicTempo) * audioConfig.melodyTiming;
        musicTimer -= delta;
        while (musicTimer <= 0) {
          const now = context.currentTime;
          const lead = melody[melodyStep % melody.length];
          const low = bass[melodyStep % bass.length];
          playTone(lead, 0.14, "square", 0.05, now, musicGain);
          playTone(low, 0.18, "triangle", 0.04, now, musicGain);
          if (melodyStep % 4 === 2) {
            playTone(lead * 1.5, 0.08, "square", 0.03, now + 0.06, musicGain);
          }
          melodyStep += 1;
          musicTimer += beatMs;
        }
      },
      suspend() {
        if (context && context.state === "running") {
          context.suspend();
        }
      },
      resume() {
        if (context && context.state === "suspended") {
          context.resume();
        }
      }
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function randomRange(min, max) {
    return Math.random() * (max - min) + min;
  }

  function distanceBetween(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  function normalize(x, y) {
    const length = Math.hypot(x, y) || 1;
    return { x: x / length, y: y / length };
  }

  function circleIntersectsRect(cx, cy, radius, rect) {
    const nearestX = clamp(cx, rect.x, rect.x + rect.width);
    const nearestY = clamp(cy, rect.y, rect.y + rect.height);
    return distanceBetween(cx, cy, nearestX, nearestY) < radius;
  }

  window.CastleMaster5 = {
    CONFIG,
    restart: restartGame,
    start: startGame
  };

  window.addEventListener("beforeunload", () => cancelAnimationFrame(animationFrame));
})();
