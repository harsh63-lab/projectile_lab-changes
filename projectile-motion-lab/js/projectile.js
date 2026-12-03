(() => {
  "use strict";

  const DEG_TO_RAD = Math.PI / 180;
  const RAD_TO_DEG = 180 / Math.PI;
  const EPSILON = 1e-12;

  const PRESETS = {
    football: { v0: 25.0, angle: 35.0, h0: 0, g: 9.81 },
    cliff: { v0: 20.0, angle: 25.0, h0: 30, g: 9.81 },
    moon: { v0: 30.0, angle: 45.0, h0: 0, g: 1.62 },
    cricket: { v0: 32.0, angle: 42.0, h0: 1.0, g: 9.81 }
  };

  const C_HEADER_SNIPPET = `#ifndef PROJECTILE_H
#define PROJECTILE_H

typedef struct {
    double v0;        /* Initial launch speed (m/s) */
    double angle_deg; /* Launch angle above horizontal (degrees) */
    double h0;        /* Initial launch height (m) */
    double g;         /* Gravitational acceleration (m/s^2) */
} LaunchParams;

typedef struct {
    double vx;
    double vy;
    double time_of_flight;
    double range;
    double max_height;
    double time_to_apex;
    double vy_impact;
    double impact_speed;
    double impact_angle_deg;
} KinematicsResult;

typedef struct {
    double t;
    double x;
    double y;
} TrajectoryPoint;

KinematicsResult compute_kinematics(LaunchParams params);
TrajectoryPoint sample_trajectory(LaunchParams params, double t);
int generate_trajectory(LaunchParams params, TrajectoryPoint *out_points, int num_samples);

#endif /* PROJECTILE_H */`;

  const C_SOURCE_SNIPPET = `#include "projectile.h"
#include <math.h>

#define DEG_TO_RAD 0.0174532925199432957692
#define RAD_TO_DEG 57.2957795130823208768
#define EPSILON 1e-12

static double clean_zero(double val) {
    return (fabs(val) < EPSILON) ? 0.0 : val;
}

static LaunchParams sanitize_params(LaunchParams params) {
    if (params.v0 < 0.0) params.v0 = 0.0;
    if (params.angle_deg < 0.0) params.angle_deg = 0.0;
    if (params.angle_deg > 90.0) params.angle_deg = 90.0;
    if (params.h0 < 0.0) params.h0 = 0.0;
    if (params.g <= 0.0) params.g = 9.81;
    return params;
}

KinematicsResult compute_kinematics(LaunchParams params) {
    KinematicsResult res;
    params = sanitize_params(params);

    double rad = params.angle_deg * DEG_TO_RAD;
    res.vx = clean_zero(params.v0 * cos(rad));
    res.vy = clean_zero(params.v0 * sin(rad));

    double discriminant = res.vy * res.vy + 2.0 * params.g * params.h0;
    res.time_of_flight = (res.vy + sqrt(discriminant)) / params.g;
    res.range = clean_zero(res.vx * res.time_of_flight);

    res.time_to_apex = (res.vy > 0.0) ? (res.vy / params.g) : 0.0;
    res.max_height = params.h0 + (res.vy * res.vy) / (2.0 * params.g);

    res.vy_impact = clean_zero(res.vy - params.g * res.time_of_flight);
    res.impact_speed = sqrt(res.vx * res.vx + res.vy_impact * res.vy_impact);
    res.impact_angle_deg = (res.impact_speed > EPSILON)
        ? atan2(fabs(res.vy_impact), res.vx) * RAD_TO_DEG
        : 0.0;

    return res;
}

TrajectoryPoint sample_trajectory(LaunchParams params, double t) {
    TrajectoryPoint pt;
    params = sanitize_params(params);
    if (t < 0.0) t = 0.0;

    double rad = params.angle_deg * DEG_TO_RAD;
    double vx = clean_zero(params.v0 * cos(rad));
    double vy = clean_zero(params.v0 * sin(rad));

    pt.t = t;
    pt.x = vx * t;
    pt.y = params.h0 + vy * t - 0.5 * params.g * t * t;
    if (pt.y < 0.0 && fabs(pt.y) < 1e-9) pt.y = 0.0;
    return pt;
}`;

  const state = {
    v0: 30.0,
    angle: 45.0,
    h0: 0.0,
    g: 9.81,
    currentTime: 0,
    playing: false,
    rafId: null,
    lastFrameTs: null,
    kinematics: null
  };

  // DOM References
  const speedSlider = document.getElementById("speed-slider");
  const angleSlider = document.getElementById("angle-slider");
  const heightInput = document.getElementById("height-input");
  const gravityInput = document.getElementById("gravity-input");

  const speedValue = document.getElementById("speed-value");
  const angleValue = document.getElementById("angle-value");
  const presetBtns = document.querySelectorAll(".preset-btn");

  const canvas = document.getElementById("trajectory-canvas");
  const ctx = canvas.getContext("2d");
  const playBtn = document.getElementById("play-btn");
  const timeSlider = document.getElementById("time-slider");
  const timeReadout = document.getElementById("time-readout");

  const resTime = document.getElementById("res-time");
  const resRange = document.getElementById("res-range");
  const resHeight = document.getElementById("res-height");
  const resSpeed = document.getElementById("res-speed");
  const resAngle = document.getElementById("res-angle");

  const workedList = document.getElementById("worked-solution-list");

  const cliCommandEl = document.getElementById("c-cli-command");
  const cliOutputEl = document.getElementById("c-cli-output");
  const cSourceEl = document.getElementById("c-source-code");
  const cHeaderEl = document.getElementById("c-header-code");
  const cTabs = document.querySelectorAll(".c-tab");
  const cPanels = document.querySelectorAll(".c-panel");
  const copyCliBtn = document.getElementById("copy-cli-btn");

  function cleanZero(val) {
    return Math.abs(val) < EPSILON ? 0 : val;
  }

  function sanitizeParams(raw) {
    return {
      v0: Math.max(0, Number.isFinite(raw.v0) ? raw.v0 : 0),
      angle: Math.min(90, Math.max(0, Number.isFinite(raw.angle) ? raw.angle : 0)),
      h0: Math.max(0, Number.isFinite(raw.h0) ? raw.h0 : 0),
      g: raw.g > 0 && Number.isFinite(raw.g) ? raw.g : 9.81
    };
  }

  // Exact mirror of c/projectile.c: compute_kinematics()
  function computeKinematics(params) {
    const p = sanitizeParams(params);
    const rad = p.angle * DEG_TO_RAD;
    const vx = cleanZero(p.v0 * Math.cos(rad));
    const vy = cleanZero(p.v0 * Math.sin(rad));

    const discriminant = vy * vy + 2.0 * p.g * p.h0;
    const timeOfFlight = (vy + Math.sqrt(discriminant)) / p.g;
    const range = cleanZero(vx * timeOfFlight);

    const timeToApex = vy > 0 ? vy / p.g : 0;
    const maxHeight = p.h0 + (vy * vy) / (2.0 * p.g);
    const apexX = cleanZero(vx * timeToApex);

    const vyImpact = cleanZero(vy - p.g * timeOfFlight);
    const impactSpeed = Math.sqrt(vx * vx + vyImpact * vyImpact);
    const impactAngleDeg =
      impactSpeed > EPSILON ? Math.atan2(Math.abs(vyImpact), vx) * RAD_TO_DEG : 0;

    return {
      vx,
      vy,
      timeOfFlight,
      range,
      maxHeight,
      timeToApex,
      apexX,
      vyImpact,
      impactSpeed,
      impactAngleDeg
    };
  }

  // Exact mirror of c/projectile.c: sample_trajectory()
  function sampleTrajectory(params, t) {
    const p = sanitizeParams(params);
    const clampedT = Math.max(0, t);
    const rad = p.angle * DEG_TO_RAD;
    const vx = cleanZero(p.v0 * Math.cos(rad));
    const vy = cleanZero(p.v0 * Math.sin(rad));

    const x = vx * clampedT;
    let y = p.h0 + vy * clampedT - 0.5 * p.g * clampedT * clampedT;
    if (y < 0 && Math.abs(y) < 1e-9) {
      y = 0;
    }
    return { t: clampedT, x, y };
  }

  function niceStep(maxVal, targetTicks) {
    if (maxVal <= 0) return 1;
    const rawStep = maxVal / targetTicks;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    let step;
    if (norm <= 1) step = 1;
    else if (norm <= 2) step = 2;
    else if (norm <= 2.5) step = 2.5;
    else if (norm <= 5) step = 5;
    else step = 10;
    return step * mag;
  }

  function formatTick(val) {
    if (Math.abs(val) < 1e-9) return "0";
    if (Math.abs(val - Math.round(val)) < 1e-6) return String(Math.round(val));
    return val.toFixed(1);
  }

  function drawTrajectory() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(300, Math.floor(rect.width));
    const height = Math.max(200, Math.floor(rect.height));
    const dpr = window.devicePixelRatio || 1;

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const k = state.kinematics;
    const pad = { top: 18, right: 24, bottom: 42, left: 52 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxX = Math.max(k.range * 1.06, 10);
    const maxY = Math.max(k.maxHeight * 1.16, 5);

    const toPxX = (x) => pad.left + (x / maxX) * plotW;
    const toPxY = (y) => pad.top + plotH - (y / maxY) * plotH;

    // Grid & ticks
    const xStep = niceStep(maxX, 9);
    const yStep = niceStep(maxY, 3);

    ctx.lineWidth = 1;
    ctx.font = '11px "Inter", sans-serif';

    // Vertical gridlines + X tick labels
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let x = 0; x <= maxX + 1e-9; x += xStep) {
      const px = toPxX(x);
      ctx.strokeStyle = "#eef2f7";
      ctx.beginPath();
      ctx.moveTo(px, pad.top);
      ctx.lineTo(px, pad.top + plotH);
      ctx.stroke();

      ctx.fillStyle = "#64748b";
      ctx.fillText(formatTick(x), px, pad.top + plotH + 6);
    }

    // Horizontal gridlines + Y tick labels
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let y = 0; y <= maxY + 1e-9; y += yStep) {
      const py = toPxY(y);
      ctx.strokeStyle = "#eef2f7";
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(pad.left + plotW, py);
      ctx.stroke();

      ctx.fillStyle = "#64748b";
      ctx.fillText(formatTick(y), pad.left - 8, py);
    }

    // Axis titles
    ctx.fillStyle = "#475569";
    ctx.font = '11px "Inter", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("x (m)", pad.left + plotW / 2, height - 4);

    ctx.save();
    ctx.translate(14, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("y (m)", 0, 0);
    ctx.restore();

    // Ground line at y = 0
    const groundY = toPxY(0);
    ctx.strokeStyle = "#7c5338";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(pad.left, groundY);
    ctx.lineTo(pad.left + plotW, groundY);
    ctx.stroke();

    // Launch height pedestal if h0 > 0
    if (state.h0 > 0) {
      const launchPxX = toPxX(0);
      const launchPxY = toPxY(state.h0);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(launchPxX, groundY);
      ctx.lineTo(launchPxX, launchPxY);
      ctx.stroke();
    }

    // Apex dashed line
    if (k.timeToApex > 0) {
      const apexPxX = toPxX(k.apexX);
      const apexPxY = toPxY(k.maxHeight);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(apexPxX, apexPxY);
      ctx.lineTo(apexPxX, groundY);
      ctx.stroke();
      ctx.restore();
    }

    // Full faint parabola guide (when paused mid-flight or scrubbing)
    const totalT = k.timeOfFlight;
    const samples = 140;
    if (state.currentTime < totalT - 1e-4) {
      ctx.strokeStyle = "#c7d7fe";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const t = (i / samples) * totalT;
        const pt = sampleTrajectory(state, t);
        const px = toPxX(pt.x);
        const py = toPxY(Math.max(0, pt.y));
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Active parabolic trajectory up to currentTime
    const activeT = Math.min(state.currentTime, totalT);
    ctx.strokeStyle = "#1d4ed8";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const t = (i / samples) * activeT;
      const pt = sampleTrajectory(state, t);
      const px = toPxX(pt.x);
      const py = toPxY(Math.max(0, pt.y));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Projectile dot
    const curPt = sampleTrajectory(state, activeT);
    const dotX = toPxX(curPt.x);
    const dotY = toPxY(Math.max(0, curPt.y));

    ctx.beginPath();
    ctx.arc(dotX, dotY, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(29, 78, 216, 0.16)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(dotX, dotY, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#1d4ed8";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  }

  function updateResults() {
    const k = state.kinematics;
    resTime.textContent = `${k.timeOfFlight.toFixed(2)} s`;
    resRange.textContent = `${k.range.toFixed(2)} m`;
    resHeight.textContent = `${k.maxHeight.toFixed(2)} m`;
    resSpeed.textContent = `${k.impactSpeed.toFixed(2)} m/s`;
    resAngle.textContent = `${k.impactAngleDeg.toFixed(1)} °`;
  }

  function updateWorkedSolution() {
    const k = state.kinematics;
    const steps = [
      {
        title: "Given",
        body: `v₀ = ${state.v0.toFixed(1)} m/s, θ = ${state.angle.toFixed(1)}°, h₀ = ${state.h0.toFixed(1)} m, g = ${state.g.toFixed(2)} m/s².`
      },
      {
        title: "Resolve the launch velocity",
        body: `vₓ = ${state.v0.toFixed(1)} cos ${state.angle.toFixed(1)}° = ${k.vx.toFixed(3)} m/s, vᵧ = ${state.v0.toFixed(1)} sin ${state.angle.toFixed(1)}° = ${k.vy.toFixed(3)} m/s.`
      },
      {
        title: "Time of flight",
        body: `Set y = 0 in y = h₀ + vᵧ t − ½gt² and take the positive root: T = ${k.timeOfFlight.toFixed(3)} s.`
      },
      {
        title: "Range",
        body: `R = vₓT = ${k.vx.toFixed(3)} × ${k.timeOfFlight.toFixed(3)} = ${k.range.toFixed(2)} m.`
      },
      {
        title: "Maximum height",
        body:
          k.timeToApex > 0
            ? `At the top vᵧ = 0, so H = h₀ + vᵧ²/2g = ${k.maxHeight.toFixed(2)} m, reached at t = ${k.timeToApex.toFixed(3)} s.`
            : `With vᵧ = 0 at launch, maximum height is H = h₀ = ${k.maxHeight.toFixed(2)} m, at t = 0.000 s.`
      },
      {
        title: "Impact",
        body: `vᵧ at landing = vᵧ − gT = ${k.vyImpact.toFixed(3)} m/s, so the speed is ${k.impactSpeed.toFixed(2)} m/s at ${k.impactAngleDeg.toFixed(1)}° below the horizontal.`
      }
    ];

    workedList.replaceChildren();
    steps.forEach((step) => {
      const li = document.createElement("li");
      const titleDiv = document.createElement("div");
      titleDiv.className = "solution-step-title";
      titleDiv.textContent = step.title;

      const bodyDiv = document.createElement("div");
      bodyDiv.className = "solution-step-body";
      bodyDiv.textContent = step.body;

      li.appendChild(titleDiv);
      li.appendChild(bodyDiv);
      workedList.appendChild(li);
    });
  }

  function updateCPreview() {
    const k = state.kinematics;
    const cmd =
      `gcc -std=c99 -O2 c/main.c c/projectile.c -lm -o projectile && ` +
      `./projectile --v0 ${state.v0.toFixed(1)} --angle ${state.angle.toFixed(1)} --h0 ${state.h0.toFixed(1)} --g ${state.g.toFixed(2)}`;
    cliCommandEl.textContent = cmd;

    const stdout = [
      `=== Projectile Motion Lab (Ideal Kinematics) ===`,
      `1. Given:`,
      `   v0 = ${state.v0.toFixed(1)} m/s, theta = ${state.angle.toFixed(1)} deg, h0 = ${state.h0.toFixed(1)} m, g = ${state.g.toFixed(2)} m/s^2`,
      ``,
      `2. Resolve launch velocity:`,
      `   vx = ${state.v0.toFixed(1)} cos(${state.angle.toFixed(1)} deg) = ${k.vx.toFixed(3)} m/s`,
      `   vy = ${state.v0.toFixed(1)} sin(${state.angle.toFixed(1)} deg) = ${k.vy.toFixed(3)} m/s`,
      ``,
      `3. Time of flight:`,
      `   T = (vy + sqrt(vy^2 + 2*g*h0)) / g = ${k.timeOfFlight.toFixed(3)} s (${k.timeOfFlight.toFixed(2)} s)`,
      ``,
      `4. Horizontal range:`,
      `   R = vx * T = ${k.vx.toFixed(3)} * ${k.timeOfFlight.toFixed(3)} = ${k.range.toFixed(2)} m`,
      ``,
      `5. Maximum height:`,
      `   H = h0 + vy^2 / (2*g) = ${k.maxHeight.toFixed(2)} m (reached at t = ${k.timeToApex.toFixed(3)} s)`,
      ``,
      `6. Impact:`,
      `   vy_impact = ${k.vyImpact.toFixed(3)} m/s, speed = ${k.impactSpeed.toFixed(2)} m/s at ${k.impactAngleDeg.toFixed(1)} deg below horizontal`
    ].join("\n");

    cliOutputEl.textContent = stdout;
  }

  function syncTimeControls() {
    const T = state.kinematics.timeOfFlight;
    timeSlider.max = String(T);
    timeSlider.step = String(Math.max(0.001, T / 400));
    timeSlider.value = String(state.currentTime);
    timeReadout.textContent = `t = ${state.currentTime.toFixed(2)} s`;
  }

  function stopAnimation() {
    state.playing = false;
    state.lastFrameTs = null;
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    playBtn.textContent = "Play";
  }

  function animate(ts) {
    if (!state.playing) return;
    if (state.lastFrameTs === null) {
      state.lastFrameTs = ts;
    }

    const elapsedSec = (ts - state.lastFrameTs) / 1000;
    state.lastFrameTs = ts;

    const T = state.kinematics.timeOfFlight;
    // Keep very long flights (e.g., Moon shot) comfortable to watch (~6s max)
    const playbackScale = T > 6 ? T / 6 : 1;
    state.currentTime = Math.min(T, state.currentTime + elapsedSec * playbackScale);

    syncTimeControls();
    drawTrajectory();

    if (state.currentTime >= T) {
      stopAnimation();
    } else {
      state.rafId = requestAnimationFrame(animate);
    }
  }

  function startAnimation() {
    const T = state.kinematics.timeOfFlight;
    if (state.currentTime >= T - 1e-4) {
      state.currentTime = 0;
    }
    state.playing = true;
    state.lastFrameTs = null;
    playBtn.textContent = "Pause";
    state.rafId = requestAnimationFrame(animate);
  }

  function recalculate(resetToEnd = true) {
    state.kinematics = computeKinematics(state);
    if (resetToEnd) {
      stopAnimation();
      state.currentTime = state.kinematics.timeOfFlight;
    } else {
      state.currentTime = Math.min(state.currentTime, state.kinematics.timeOfFlight);
    }

    speedValue.textContent = `${state.v0.toFixed(1)} m/s`;
    angleValue.textContent = `${state.angle.toFixed(1)}°`;
    syncTimeControls();
    updateResults();
    updateWorkedSolution();
    updateCPreview();
    drawTrajectory();
  }

  function clearActivePreset() {
    presetBtns.forEach((btn) => btn.classList.remove("active"));
  }

  // Event listeners
  speedSlider.addEventListener("input", () => {
    clearActivePreset();
    state.v0 = parseFloat(speedSlider.value);
    recalculate(true);
  });

  angleSlider.addEventListener("input", () => {
    clearActivePreset();
    state.angle = parseFloat(angleSlider.value);
    recalculate(true);
  });

  heightInput.addEventListener("input", () => {
    clearActivePreset();
    const val = parseFloat(heightInput.value);
    state.h0 = Number.isFinite(val) && val >= 0 ? val : 0;
    recalculate(true);
  });

  gravityInput.addEventListener("input", () => {
    clearActivePreset();
    const val = parseFloat(gravityInput.value);
    state.g = Number.isFinite(val) && val > 0 ? val : 9.81;
    recalculate(true);
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = PRESETS[btn.dataset.preset];
      if (!preset) return;

      clearActivePreset();
      btn.classList.add("active");

      state.v0 = preset.v0;
      state.angle = preset.angle;
      state.h0 = preset.h0;
      state.g = preset.g;

      speedSlider.value = String(preset.v0);
      angleSlider.value = String(preset.angle);
      heightInput.value = String(preset.h0);
      gravityInput.value = String(preset.g);

      recalculate(true);
      startAnimation();
    });
  });

  playBtn.addEventListener("click", () => {
    if (state.playing) {
      stopAnimation();
    } else {
      startAnimation();
    }
  });

  timeSlider.addEventListener("input", () => {
    stopAnimation();
    state.currentTime = parseFloat(timeSlider.value);
    syncTimeControls();
    drawTrajectory();
  });

  cTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.tab;
      cTabs.forEach((t) => t.classList.remove("active"));
      cPanels.forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(`c-panel-${target}`).classList.add("active");
    });
  });

  function attachCopyHandler(btn, textGetter) {
    btn.addEventListener("click", async () => {
      const original = btn.textContent;
      try {
        await navigator.clipboard.writeText(textGetter());
        btn.textContent = "Copied!";
      } catch {
        btn.textContent = "Copy failed";
      }
      setTimeout(() => {
        btn.textContent = original;
      }, 1500);
    });
  }

  attachCopyHandler(copyCliBtn, () => cliCommandEl.textContent);
  document.querySelectorAll(".copy-btn[data-copy-target]").forEach((btn) => {
    const targetEl = document.getElementById(btn.dataset.copyTarget);
    attachCopyHandler(btn, () => targetEl.textContent);
  });

  window.addEventListener("resize", () => drawTrajectory());

  // Initialize C code viewer and initial state
  cSourceEl.textContent = C_SOURCE_SNIPPET;
  cHeaderEl.textContent = C_HEADER_SNIPPET;
  recalculate(true);
})();
