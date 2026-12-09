const MAX_TIME_FOR_SWITCHES = 10000; // 10 seconds

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  // Load Variables from storage
  let { recentTabSwitches = [], stressScore = { tabStressScore: 0 } } =
    await chrome.storage.local.get(["recentTabSwitches", "stressScore"]);

  recentTabSwitches ??= [];

  // If multiple tab switches occur in a short time, count only one.
  const timeSinceLastSwitch =
    recentTabSwitches.length > 0
      ? Date.now() - recentTabSwitches[recentTabSwitches.length - 1]
      : Infinity;
  if (timeSinceLastSwitch <= 50) {
    // 50 milliseconds threshold
    return;
  }

  // Remove irrelevant switches
  const now = Date.now();
  recentTabSwitches = recentTabSwitches.filter(
    (timestamp) => now - timestamp < MAX_TIME_FOR_SWITCHES,
  );

  // Add the current switch
  recentTabSwitches.push(now);

  // Calculate Stress Score clamped at 100
  const newStressScore = Math.min(100, recentTabSwitches.length * 10);

  // Stress should remain consistent, no radical jumps.
  stressScore.tabStressScore = Math.max(
    stressScore.tabStressScore || 0,
    newStressScore,
  );
  await chrome.storage.local.set({
    recentTabSwitches: recentTabSwitches,
    stressScore: stressScore,
  });
});

const STRESS_DECAY_RATE = 0.1; // Decay rate per second

// Set up alarm to decay stress score every 30 seconds
chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("stressDecay", { periodInMinutes: 0.5 });
});

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create("stressDecay", { periodInMinutes: 0.5 });
});

async function applyDecay() {
  const now = Date.now();

  // Load Variables from storage
  const { stressScore = {}, lastUpdated = now } =
    await chrome.storage.local.get(["stressScore", "lastUpdated"]);

  const elapsedSeconds = (now - lastUpdated) / 1000;
  if (elapsedSeconds <= 0) {
    await chrome.storage.local.set({ lastUpdated: now });
    return;
  }
  const decayAmount = STRESS_DECAY_RATE * elapsedSeconds;

  for (const key in stressScore) {
    if (key === "clickStressScore")
      stressScore[key] = Math.max(0, (stressScore[key] || 0) - decayAmount * 2);
    else stressScore[key] = Math.max(0, (stressScore[key] || 0) - decayAmount);
  }

  await chrome.storage.local.set({
    stressScore: stressScore,
    lastUpdated: now,
  });
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "stressDecay") {
    applyDecay();
  }
});

async function redrawIcon() {
    async function CalculateStressScore() {
        const weights = {
            "tabStressScore" : 0.1,
            "clickStressScore" : 0.5,
            "mousePathStressScore" : 0.5,
            "typingErrorStressScore" : 0.5
        }
        const {stressScore = {}} = await chrome.storage.local.get("stressScore");
        
        let value = 0;
        let totalWeight = 0;

        for (const key in weights) {
            const score = stressScore[key] ?? 0;
            value += score * weights[key];

            totalWeight += weights[key];
        }

        return totalWeight > 0 ? value / totalWeight : 0;
    }

    let stressScore = await CalculateStressScore()
    const sizes = [16, 32];
    const colors = {
    low: "rgb(109, 214, 91)",
    medium: "rgb(214, 175, 59)",
    high: "rgb(236, 132, 63)",
    "very high": "rgb(223, 72, 72) ",
    };
    let imageData = {};
    for (const size of sizes) {
    const canvas = new OffscreenCanvas(size, size);
    const ctx = canvas.getContext("2d");

    const center = size / 2;
    const lineWidth = Math.max(1, size * 0.06); // ~1px at 16x16, ~2px at 32x32
    const radius = center - lineWidth / 2;

    ctx.save();
    ctx.beginPath();

    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();

    //Fill BG

    ctx.fillStyle = "#c7c7c7";
    ctx.fillRect(0,0,size,size);
    
    //Fill Progress in right col

    let stressLevel = "low";
    if (stressScore > 40 && stressScore <= 60) stressLevel = "medium";
    else if (stressScore > 60 && stressScore <= 80) stressLevel = "high";
    else if (stressScore > 80) stressLevel = "very high";

    ctx.fillStyle = colors[stressLevel];
    const fillHeight = (size * stressScore) / 100;
    ctx.fillRect(0, size - fillHeight, size, fillHeight);
    ctx.restore();

    //Outline
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, Math.PI * 2);
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = "rgba(156, 163, 175, 0.7)"; // Subtle neutral gray that works on light & dark toolbars
    ctx.stroke();

    //Fill letter
    ctx.fillStyle = "#353535";
    if (Math.round(stressScore).toString().length < 3)
        ctx.font = `900 ${Math.round(size * 0.68)}px manrope`;
    else
        ctx.font = `900 ${Math.round(size * 0.45)}px manrope`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(Math.round(stressScore).toString(), size / 2, size / 2 + size * 0.05);

    imageData[size] = ctx.getImageData(0, 0, size, size);
  }

  await chrome.action.setIcon({ imageData });
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") return;
  if (!changes.stressScore) return;

  redrawIcon();
});

chrome.runtime.onStartup.addListener(redrawIcon);