(() => {
  "use strict";

  const canvas = document.querySelector("#game");
  const context = canvas.getContext("2d");
  const overlay = document.querySelector("#overlay");
  const startButton = document.querySelector("#start-button");
  const statusLine = document.querySelector("#status-line");
  const soundToggle = document.querySelector("#sound-toggle");
  let lastFrame = 0;
  let elapsed = 0;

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
    sky.addColorStop(0, "#e9ae69");
    sky.addColorStop(1, "#bd7843");
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);
    context.fillStyle = "#795039";
    context.fillRect(0, height * .78, width, height * .22);
    context.fillStyle = "#f4d18e";
    context.beginPath();
    context.arc(width * .78, height * .21, 33, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#a65f3c";
    context.fillRect(width * .42, height * .38, width * .16, height * .4);
    context.fillStyle = "#d29356";
    context.beginPath();
    context.moveTo(width * .4, height * .4);
    context.lineTo(width * .5, height * .29);
    context.lineTo(width * .6, height * .4);
    context.fill();
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - (lastFrame || timestamp)) / 1000, 0.05);
    lastFrame = timestamp;
    elapsed += delta;
    draw();
    requestAnimationFrame(frame);
  }

  function setRunning(running) {
    overlay.hidden = running;
    statusLine.textContent = running ? "The first trial awaits." : "Ready when you are.";
  }

  startButton.addEventListener("click", () => setRunning(true));
  soundToggle.addEventListener("click", () => {
    const muted = soundToggle.getAttribute("aria-pressed") !== "true";
    soundToggle.setAttribute("aria-pressed", String(muted));
    soundToggle.textContent = muted ? "Sound: off" : "Sound: on";
  });
  const resizeObserver = new ResizeObserver(() => {
    resizeCanvas();
  });
  resizeObserver.observe(canvas);

  resizeCanvas();
  requestAnimationFrame(frame);
})();
