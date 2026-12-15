(() => {
  "use strict";

  const canvas = document.querySelector("#game");
  const context = canvas.getContext("2d");
  const overlay = document.querySelector("#overlay");
  const overlayTitle = overlay.querySelector("h2");
  const overlayDescription = overlay.querySelector("h2 + p");
  const startButton = document.querySelector("#start-button");
  const statusLine = document.querySelector("#status-line");
  const soundToggle = document.querySelector("#sound-toggle");
  const gameState = {
    scene: "title",
    level: 1,
    elapsed: 0,
    player: { x: 0, y: 0 },
    dashTime: 0,
    dashCooldown: 0,
    platforms: [],
    nodes: [],
    links: [],
    tiles: [],
    particles: [],
    wind: null,
    selectedNode: 0,
    feedback: "Ready when you are.",
    nextJolt: 2.5,
    joltFlash: 0,
    stableTime: 0,
  };
  const pressedKeys = new Set();
  let audioContext = null;
  let soundMuted = false;
  let lastFrame = 0;

  function playTone(frequency, duration = .12, waveform = "sine") {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (soundMuted || !AudioContextConstructor) return;
    audioContext = audioContext || new AudioContextConstructor();
    if (audioContext.state === "suspended") audioContext.resume();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = waveform;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(.0001, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.08, audioContext.currentTime + .015);
    gain.gain.exponentialRampToValueAtTime(.0001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  function draw() {
    const { width, height } = canvas.getBoundingClientRect();
    context.clearRect(0, 0, width, height);
    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#765043");
    sky.addColorStop(0.52, "#d08a50");
    sky.addColorStop(1, "#e6b56f");
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);
    context.fillStyle = "rgba(255, 218, 151, .78)";
    context.beginPath();
    context.arc(width * .78, height * .21, Math.min(36, width * .045), 0, Math.PI * 2);
    context.fill();

    if (gameState.wind) {
      context.save();
      context.strokeStyle = `rgba(255, 229, 179, ${.12 + gameState.wind.strength * .22})`;
      context.lineWidth = Math.max(1, height * .0025);
      for (let i = 0; i < 18; i += 1) {
        const progress = (gameState.elapsed * (.12 + gameState.wind.strength * .18) + i * .071) % 1;
        const x = (gameState.wind.direction > 0 ? progress : 1 - progress) * width;
        const y = height * (.18 + ((i * 37) % 59) / 100);
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - gameState.wind.direction * width * (.025 + gameState.wind.strength * .025), y - height * .006);
        context.stroke();
      }
      context.restore();
    }

    for (const platform of gameState.platforms) {
      const cx = platform.x * width;
      const cy = platform.y * height;
      const half = platform.width * width / 2;
      const angle = platform.tilt;
      context.save();
      context.translate(cx, cy);
      context.rotate(angle);
      context.fillStyle = "#392b23";
      context.fillRect(-half, 0, half * 2, height * .035);
      context.fillStyle = "#d29a5d";
      context.fillRect(-half, -height * .014, half * 2, height * .024);
      context.strokeStyle = "#f4d18e";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(-half + 8, -height * .003);
      context.lineTo(half - 8, -height * .003);
      context.stroke();
      context.restore();
      context.fillStyle = "#634431";
      context.fillRect(cx - width * .014, cy + height * .035, width * .028, height * .065);
      context.fillStyle = "#dfbd82";
      context.font = `bold ${Math.max(10, height * .025)}px system-ui`;
      context.textAlign = "center";
      context.fillText(`${Math.round(platform.stability)}%`, cx, cy + height * .13);
    }

    for (const node of gameState.nodes) {
      const x = node.x * width;
      const y = node.y * height;
      const radius = Math.min(width * .035, height * .075);
      context.save();
      context.translate(x, y);
      context.rotate(node.angle + node.gimbal);
      context.strokeStyle = node.pulse > 0 ? "#fff3ba" : "#f0ca80";
      context.lineWidth = Math.max(2, height * .006);
      context.beginPath();
      context.ellipse(0, 0, radius, radius * .55, 0, 0, Math.PI * 2);
      context.stroke();
      context.rotate(Math.PI / 2);
      context.strokeStyle = "#7de0cb";
      context.beginPath();
      context.ellipse(0, 0, radius, radius * .55, 0, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = "#f8e4b7";
      context.beginPath();
      context.arc(0, 0, Math.max(3, height * .009), 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "rgba(248, 228, 183, .8)";
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(-radius * .82, radius * .95);
      context.lineTo(-radius * .55, radius * .72);
      context.lineTo(-radius * .28, radius * .95);
      context.lineTo(0, radius * .7);
      context.lineTo(radius * .28, radius * .95);
      context.lineTo(radius * .55, radius * .72);
      context.lineTo(radius * .82, radius * .95);
      context.stroke();
      if (gameState.nodes[gameState.selectedNode] === node) {
        context.strokeStyle = "#fff1bd";
        context.lineWidth = 2;
        context.beginPath();
        context.arc(0, 0, radius * 1.25, 0, Math.PI * 2);
        context.stroke();
      }
      context.restore();
    }

    if (gameState.wind) {
      context.save();
      context.strokeStyle = `rgba(255, 229, 179, ${.13 + gameState.wind.strength * .2})`;
      context.lineWidth = Math.max(1, height * .002);
      for (let i = 0; i < 12; i += 1) {
        const progress = (gameState.elapsed * (.16 + gameState.wind.strength * .2) + i * .093) % 1;
        const x = (gameState.wind.direction > 0 ? progress : 1 - progress) * width;
        const y = height * (.2 + ((i * 29) % 53) / 100);
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - gameState.wind.direction * width * .035, y - height * .005);
        context.stroke();
      }
      context.restore();
    }

    context.fillStyle = "#9c6545";
    context.beginPath();
    context.moveTo(0, height * .66);
    context.quadraticCurveTo(width * .16, height * .48, width * .32, height * .65);
    context.quadraticCurveTo(width * .54, height * .46, width * .72, height * .64);
    context.quadraticCurveTo(width * .87, height * .51, width, height * .63);
    context.lineTo(width, height * .83);
    context.lineTo(0, height * .83);
    context.fill();
    context.fillStyle = "#b7784b";
    context.beginPath();
    context.moveTo(0, height * .73);
    context.quadraticCurveTo(width * .22, height * .62, width * .41, height * .75);
    context.quadraticCurveTo(width * .7, height * .59, width, height * .74);
    context.lineTo(width, height);
    context.lineTo(0, height);
    context.fill();

    for (let i = 0; i < 7; i += 1) {
      const x = width * (0.06 + i * 0.145);
      const pillarHeight = height * (0.2 + (i % 3) * .045);
      context.fillStyle = i % 2 ? "#704a37" : "#80533a";
      context.fillRect(x, height * .67 - pillarHeight, width * .027, pillarHeight);
      context.fillStyle = "rgba(236, 176, 108, .35)";
      context.fillRect(x + width * .005, height * .67 - pillarHeight, width * .004, pillarHeight);
      context.fillStyle = "#684432";
      context.fillRect(x - width * .006, height * .67 - pillarHeight, width * .039, height * .018);
    }

    context.fillStyle = "#80563a";
    context.fillRect(0, height * .79, width, height * .21);
    context.strokeStyle = "rgba(238, 181, 111, .21)";
    context.lineWidth = 1;
    for (let i = 0; i < 12; i += 1) {
      context.beginPath();
      context.moveTo(width * (i / 12), height * .82);
      context.lineTo(width * (i / 12 + .04), height * .8);
      context.stroke();
    }

    for (const tile of gameState.tiles) {
      const left = (tile.x - tile.width / 2) * width;
      const top = height * .77;
      const tileWidth = tile.width * width;
      if (tile.collapsed) {
        context.fillStyle = "#271b17";
        context.fillRect(left, top, tileWidth, height * .045);
        continue;
      }
      context.fillStyle = tile.triggeredAt === null ? "#a7774d" : "#b8683f";
      context.fillRect(left, top, tileWidth, height * .035);
      context.strokeStyle = "#60422f";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(left + tileWidth * .12, top + height * .005);
      context.lineTo(left + tileWidth * .3, top + height * .031);
      context.lineTo(left + tileWidth * .48, top + height * .014);
      context.lineTo(left + tileWidth * .66, top + height * .034);
      context.lineTo(left + tileWidth * .82, top + height * .01);
      context.stroke();
      if (tile.triggeredAt !== null) {
        const remaining = Math.max(0, 2 - (gameState.elapsed - tile.triggeredAt));
        context.fillStyle = remaining < .7 && Math.floor(gameState.elapsed * 8) % 2 ? "#ff8c56" : "#fff0bc";
        context.font = `bold ${Math.max(10, height * .023)}px system-ui`;
        context.textAlign = "center";
        context.fillText(`${remaining.toFixed(1)}s`, tile.x * width, top - height * .012);
      }
    }
    for (const particle of gameState.particles) {
      context.globalAlpha = Math.max(0, particle.life);
      context.fillStyle = particle.color;
      context.fillRect(particle.x * width, particle.y * height, particle.size * width, particle.size * height);
    }
    context.globalAlpha = 1;

    context.strokeStyle = "rgba(125, 224, 203, .45)";
    context.lineWidth = Math.max(2, height * .004);
    for (const [from, to] of gameState.links) {
      const a = gameState.nodes[from];
      const b = gameState.nodes[to];
      if (!a || !b) continue;
      context.beginPath();
      context.moveTo(a.x * width, a.y * height);
      context.lineTo(b.x * width, b.y * height);
      context.stroke();
    }

    context.fillStyle = "#a65f3c";
    context.fillRect(width * .42, height * .38, width * .16, height * .4);
    context.fillStyle = "#d29356";
    context.beginPath();
    context.moveTo(width * .4, height * .4);
    context.lineTo(width * .5, height * .29);
    context.lineTo(width * .6, height * .4);
    context.fill();
    context.strokeStyle = "rgba(248, 219, 164, .48)";
    context.lineWidth = Math.max(2, width * .003);
    for (let i = 0; i < 4; i += 1) {
      const gy = height * (.47 + i * .055);
      context.beginPath();
      context.moveTo(width * .475, gy);
      context.lineTo(width * .5, gy + height * .018);
      context.lineTo(width * .525, gy);
      context.stroke();
    }

    for (const platform of gameState.platforms) {
      const cx = platform.x * width;
      const cy = platform.y * height;
      const half = platform.width * width / 2;
      context.save();
      context.translate(cx, cy);
      context.rotate(platform.tilt);
      context.fillStyle = "#392b23";
      context.fillRect(-half, 0, half * 2, height * .035);
      context.fillStyle = "#d29a5d";
      context.fillRect(-half, -height * .014, half * 2, height * .024);
      context.restore();
      context.fillStyle = "#634431";
      context.fillRect(cx - width * .014, cy + height * .035, width * .028, height * .065);
    }
    for (const node of gameState.nodes) {
      const radius = Math.min(width * .035, height * .075);
      context.save();
      context.translate(node.x * width, node.y * height);
      context.rotate(node.angle + node.gimbal);
      context.strokeStyle = node.pulse > 0 ? "#fff3ba" : "#f0ca80";
      context.lineWidth = Math.max(2, height * .006);
      context.beginPath();
      context.ellipse(0, 0, radius, radius * .55, 0, 0, Math.PI * 2);
      context.stroke();
      context.rotate(Math.PI / 2);
      context.strokeStyle = "#7de0cb";
      context.beginPath();
      context.ellipse(0, 0, radius, radius * .55, 0, 0, Math.PI * 2);
      context.stroke();
      if (gameState.nodes[gameState.selectedNode] === node) {
        context.strokeStyle = "#fff1bd";
        context.lineWidth = 2;
        context.beginPath();
        context.arc(0, 0, radius * 1.25, 0, Math.PI * 2);
        context.stroke();
      }
      context.restore();
    }

    if (gameState.scene === "playing") {
      if (gameState.joltFlash > 0) {
        context.fillStyle = `rgba(255, 215, 136, ${gameState.joltFlash * .12})`;
        context.fillRect(0, 0, width, height);
      }

      const px = gameState.player.x * width;
      const py = height * gameState.player.y;
      context.save();
      context.translate(px, py);
      if (gameState.dashTime > 0) {
        context.fillStyle = "rgba(255, 227, 155, .48)";
        context.beginPath();
        context.ellipse(-width * .023, -height * .035, width * .025, height * .025, 0, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = "#34251d";
      context.beginPath();
      context.arc(0, -height * .075, height * .021, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "#34251d";
      context.lineWidth = Math.max(3, height * .012);
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(0, -height * .05);
      context.lineTo(0, -height * .012);
      context.moveTo(0, -height * .04);
      context.lineTo(-height * .02, -height * .025);
      context.moveTo(0, -height * .04);
      context.lineTo(height * .02, -height * .025);
      context.moveTo(0, -height * .012);
      context.lineTo(-height * .014, 0);
      context.moveTo(0, -height * .012);
      context.lineTo(height * .014, 0);
      context.stroke();
      context.restore();

      context.fillStyle = "rgba(36, 28, 23, .86)";
      context.fillRect(14, 14, Math.min(width - 28, 248), 91);
      context.fillStyle = "#f2dfbd";
      context.textAlign = "left";
      context.font = `700 ${Math.max(11, height * .025)}px system-ui`;
      context.fillText(`TRIAL ${gameState.level}  ·  ${gameState.level === 1 ? "TWO NODES" : "THREE NODES"}`, 25, 34);
      context.font = `${Math.max(10, height * .022)}px system-ui`;
      context.fillStyle = "#d4c09e";
      context.fillText(`Time ${Math.floor(gameState.elapsed / 60)}:${String(Math.floor(gameState.elapsed % 60)).padStart(2, "0")}  ·  Hold ${gameState.stableTime.toFixed(1)}s`, 25, 53);
      context.fillText(`Ring ${gameState.selectedNode + 1}  ·  Gimbal ${Math.round(gameState.nodes[gameState.selectedNode]?.gimbal * 100 || 0)}%`, 25, 72);
      if (gameState.wind) {
        context.fillStyle = "#e7b968";
        context.fillText(`WIND ${gameState.wind.direction > 0 ? "EAST →" : "← WEST"}  ${Math.round(gameState.wind.strength * 100)}%`, 25, 91);
      }

      const meterY = height * .12;
      const meterWidth = Math.min(width * .18, 138);
      gameState.platforms.forEach((platform, index) => {
        const x = width - 18 - meterWidth;
        const y = meterY + index * 22;
        context.fillStyle = "rgba(36, 28, 23, .75)";
        context.fillRect(x, y, meterWidth, 12);
        context.fillStyle = platform.stability >= 72 ? "#7dd7a0" : platform.stability >= 40 ? "#e7b968" : "#df765b";
        context.fillRect(x + 2, y + 2, (meterWidth - 4) * platform.stability / 100, 8);
        context.fillStyle = "#fff1d2";
        context.textAlign = "right";
        context.font = `${Math.max(9, height * .019)}px system-ui`;
        context.fillText(`P${index + 1} ${Math.round(platform.stability)}%`, x - 5, y + 10);
      });
      context.fillStyle = "rgba(36, 28, 23, .82)";
      context.fillRect(14, height - 38, width - 28, 26);
      context.fillStyle = "#f2dfbd";
      context.textAlign = "center";
      context.font = `${Math.max(9, height * .02)}px system-ui`;
      context.fillText(`LESSON · ${gameState.feedback}`, width / 2, height - 21, width - 42);
    }

    const vignette = context.createRadialGradient(width / 2, height / 2, height * .2, width / 2, height / 2, width * .72);
    vignette.addColorStop(0, "rgba(31, 19, 13, 0)");
    vignette.addColorStop(1, "rgba(31, 19, 13, .32)");
    context.fillStyle = vignette;
    context.fillRect(0, 0, width, height);
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - (lastFrame || timestamp)) / 1000, 0.05);
    lastFrame = timestamp;
    if (gameState.scene === "playing") {
      gameState.joltFlash = Math.max(0, gameState.joltFlash - delta * 2.5);
      gameState.dashTime = Math.max(0, gameState.dashTime - delta);
      gameState.dashCooldown = Math.max(0, gameState.dashCooldown - delta);
      if (gameState.wind) {
        gameState.wind.strength = .45 + .35 * Math.sin(gameState.elapsed * 1.7);
        for (const [index, platform] of gameState.platforms.entries()) {
          platform.tilt += gameState.wind.direction * gameState.wind.strength * delta * .035 * (index % 2 ? -1 : 1);
        }
        if (gameState.elapsed >= gameState.wind.nextShift) {
          gameState.wind.direction *= -1;
          gameState.wind.nextShift = gameState.elapsed + 4.2;
          gameState.feedback = `The wind has shifted ${gameState.wind.direction > 0 ? "east" : "west"}; brace against its lateral force.`;
          statusLine.textContent = gameState.feedback;
        }
      }
      if (gameState.elapsed >= gameState.nextJolt && gameState.platforms.length) {
        const index = Math.floor(Math.random() * gameState.platforms.length);
        const direction = Math.random() < .5 ? -1 : 1;
        gameState.platforms[index].tilt += direction * (.17 + Math.random() * .08);
        gameState.joltFlash = 1;
        playTone(105, .18, "triangle");
        gameState.feedback = `A desert tremor jolts platform ${index + 1}. Counter it with precession.`;
        statusLine.textContent = gameState.feedback;
        const interval = gameState.level === 2 ? 2.8 + Math.random() * 1.1 : 4.3 + Math.random() * 1.8;
        gameState.nextJolt = gameState.elapsed + interval;
      }
      for (const platform of gameState.platforms) {
        platform.tilt *= Math.pow(.9996, delta * 60);
        platform.stability = Math.max(0, 100 - Math.abs(platform.tilt) * 170);
      }
      for (const tile of gameState.tiles) {
        const onTile = Math.abs(gameState.player.x - tile.x) <= tile.width / 2;
        if (onTile && tile.triggeredAt === null) {
          tile.triggeredAt = gameState.elapsed;
          gameState.feedback = "Unstable tile triggered: cross it before its two-second countdown ends.";
          statusLine.textContent = gameState.feedback;
        }
        if (!tile.collapsed && tile.triggeredAt !== null && gameState.elapsed - tile.triggeredAt >= 2) {
          tile.collapsed = true;
          tile.collapsedAt = gameState.elapsed;
          playTone(78, .3, "sawtooth");
          for (let i = 0; i < 12; i += 1) {
            gameState.particles.push({
              x: tile.x + (Math.random() - .5) * tile.width,
              y: .78,
              vx: (Math.random() - .5) * .18,
              vy: -.12 - Math.random() * .14,
              life: .9,
              size: .008 + Math.random() * .01,
              color: i % 2 ? "#d48b55" : "#f2c184",
            });
          }
        }
        if (tile.collapsed && onTile) {
          finishTrial(false);
          gameState.feedback = "The tile gave way beneath you. Retry and dash across before its two-second collapse.";
          statusLine.textContent = gameState.feedback;
          break;
        }
      }
      gameState.particles = gameState.particles.filter((particle) => particle.life > 0);
      for (const particle of gameState.particles) {
        particle.x += particle.vx * delta;
        particle.y += particle.vy * delta;
        particle.vy += .38 * delta;
        particle.life -= delta;
      }
      const targetStability = gameState.level === 2 ? 72 : 78;
      const holdDuration = gameState.level === 2 ? 15 : 12;
      const stable = gameState.platforms.every((platform) => platform.stability >= targetStability);
      gameState.stableTime = stable ? gameState.stableTime + delta : 0;
      if (gameState.platforms.some((platform) => platform.stability < 12)) {
        finishTrial(false);
      } else if (gameState.stableTime >= holdDuration) {
        finishTrial(true);
      }
      for (const node of gameState.nodes) {
        node.angle += .012 * node.spin;
        node.pulse = Math.max(0, (node.pulse || 0) - delta * 2.4);
        const adjustment = gameState.nodes[gameState.selectedNode] === node
          ? Number(pressedKeys.has("e")) - Number(pressedKeys.has("q"))
          : 0;
        node.gimbal = Math.max(-.8, Math.min(.8, node.gimbal + adjustment * delta * .8));
      }
      const direction = Number(pressedKeys.has("ArrowRight") || pressedKeys.has("d")) -
        Number(pressedKeys.has("ArrowLeft") || pressedKeys.has("a"));
      const windDrift = gameState.wind ? gameState.wind.direction * gameState.wind.strength * delta * .09 : 0;
      const speed = gameState.dashTime > 0 ? .9 : .42;
      gameState.player.x = Math.max(.04, Math.min(.96, gameState.player.x + direction * delta * speed + windDrift));
      gameState.player.y = .79;
      const standingOn = gameState.platforms.find((platform) =>
        Math.abs(gameState.player.x - platform.x) <= platform.width / 2);
      if (standingOn) {
        gameState.player.y = standingOn.y +
          (gameState.player.x - standingOn.x) * Math.tan(standingOn.tilt);
      }
      gameState.elapsed += delta;
    }
    draw();
    requestAnimationFrame(frame);
  }

  function setRunning(running, level = 1) {
    gameState.scene = running ? "playing" : "title";
    gameState.elapsed = 0;
    gameState.stableTime = 0;
    gameState.level = level;
    const positions = level === 2 ? [.2, .5, .8] : [.32, .68];
    gameState.player.x = positions[0];
    gameState.player.y = .79;
    gameState.nextJolt = level === 2 ? 1.5 : 2.5;
    gameState.nodes = running ? positions.map((x, index) => ({
      x,
      y: .58,
      angle: 0,
      gimbal: 0,
      spin: index % 2 ? -1 : 1,
      angularMomentum: level === 2 ? 1.8 : 1.4,
      phase: 0,
      platform: index,
    })) : [];
    gameState.platforms = running ? positions.map((x, index) => ({
      x,
      y: level === 2 ? .69 + index * .012 : .7,
      width: level === 2 ? .17 : .22,
      tilt: (index % 2 ? -1 : 1) * (.13 + index * .025),
      stability: 75,
    })) : [];
    gameState.tiles = running && level === 2
      ? [{ x: .36, width: .12, triggeredAt: null, collapsed: false },
        { x: .64, width: .12, triggeredAt: null, collapsed: false }]
      : [];
    gameState.particles = [];
    gameState.wind = running && level === 2 ? { direction: 1, strength: .5, nextShift: 4.2 } : null;
    gameState.selectedNode = 0;
    gameState.links = running
      ? positions.slice(1).map((_, index) => [index, index + 1])
      : [];
    overlay.hidden = running;
    overlayTitle.textContent = "Steady the ancient courts";
    overlayDescription.textContent = level === 2
      ? "Trial II: coordinate three linked gyroscopes across the eroding desert court."
      : "Trial I: balance two ancient tilting courts with a linked, two-node gyroscope.";
    startButton.textContent = "Begin the trial";
    gameState.feedback = running
      ? level === 2
        ? "Wind pushes sideways; use linked nodes to share torque and dash over unstable tiles."
        : "Gimbal angle redirects spin angular momentum; hold both platforms above the balance threshold."
      : "Ready when you are.";
    statusLine.textContent = gameState.feedback;
  }

  function finishTrial(won) {
    if (gameState.scene !== "playing") return;
    gameState.scene = won ? "won" : "lost";
    overlay.hidden = false;
    overlayTitle.textContent = won ? "The courts are steady" : "The monolith has fallen";
    overlayDescription.textContent = won
      ? `You held every platform in balance through Trial ${gameState.level}. Your precession corrections transferred angular momentum into the courts.`
      : gameState.level === 2 && gameState.tiles.some((tile) => tile.collapsed)
        ? "A crumbling tile gave way. Dash across unstable ground, then recenter each gimbal before the next gust."
        : "A platform tipped beyond recovery. Recenter its gimbal and release counter-torque sooner.";
    startButton.textContent = won && gameState.level === 1 ? "Enter Trial II" : `Retry Trial ${gameState.level}`;
    gameState.feedback = won ? `Trial ${gameState.level} complete.` : "Trial failed — try again.";
    playTone(won ? 660 : 130, won ? .45 : .35, won ? "sine" : "triangle");
    statusLine.textContent = gameState.feedback;
  }

  function applyPrecession() {
    if (gameState.scene !== "playing") return;
    const node = gameState.nodes[gameState.selectedNode];
    if (!node) return;
    const precession = node.angularMomentum * node.spin * Math.sin(node.gimbal);
    node.phase += precession;
    node.pulse = 1;
    const platform = gameState.platforms[node.platform];
    if (platform) platform.tilt -= precession * .18;
    for (const [from, to] of gameState.links) {
      const neighborIndex = from === gameState.selectedNode ? to : to === gameState.selectedNode ? from : -1;
      const neighbor = gameState.nodes[neighborIndex];
      const linkedPlatform = neighbor && gameState.platforms[neighbor.platform];
      if (linkedPlatform) linkedPlatform.tilt += precession * .045;
    }
    gameState.feedback = `τ ≈ Ω × L: the ring's gimbal angle redirects spin, tilting platform ${node.platform + 1}; links share counter-torque.`;
    playTone(260 + Math.abs(precession) * 150, .16, "sine");
    statusLine.textContent = gameState.feedback;
  }

  startButton.addEventListener("click", () => {
    const nextLevel = gameState.scene === "won" && gameState.level === 1 ? 2 : gameState.level;
    setRunning(true, nextLevel);
  });
  canvas.addEventListener("click", (event) => {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    const index = gameState.nodes.findIndex((node) =>
      Math.hypot((node.x - x) * 1.25, node.y - y) < .14);
    if (index < 0) return;
    gameState.selectedNode = index;
    const node = gameState.nodes[index];
    if (x < node.x - .02) node.gimbal = Math.max(-.8, node.gimbal - .22);
    else if (x > node.x + .02) node.gimbal = Math.min(.8, node.gimbal + .22);
    else return;
    applyPrecession();
  });
  window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    pressedKeys.add(key);
    if (key === " " && !event.repeat) applyPrecession();
    if (key === "r") setRunning(true, gameState.level);
    if (key === "Shift" && !event.repeat && gameState.scene === "playing" && gameState.dashCooldown <= 0) {
      gameState.dashTime = .42;
      gameState.dashCooldown = 2.1;
    }
  });
  window.addEventListener("keyup", (event) => {
    pressedKeys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  });
  soundToggle.addEventListener("click", () => {
    const muted = soundToggle.getAttribute("aria-pressed") !== "true";
    soundMuted = muted;
    soundToggle.setAttribute("aria-pressed", String(muted));
    soundToggle.textContent = muted ? "Sound: off" : "Sound: on";
    if (!muted) playTone(440, .08);
  });
  const resizeObserver = new ResizeObserver(() => {
    resizeCanvas();
  });
  resizeObserver.observe(canvas);

  resizeCanvas();
  gameState.player.x = .5;
  requestAnimationFrame(frame);
})();
