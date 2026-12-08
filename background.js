chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((error) => console.error(error));

const MAX_TIME_FOR_SWITCHES = 10000; // 10 seconds

chrome.tabs.onActivated.addListener(async (activeInfo) => {

    // Load Variables from storage
    let {recentTabSwitches = [],
        stressScore = {tabStressScore: 0}
    } = await chrome.storage.local.get(["recentTabSwitches", "stressScore"]);

    recentTabSwitches ??= [];

    // If multiple tab switches occur in a short time, count only one.
    const timeSinceLastSwitch = recentTabSwitches.length > 0 ? Date.now() - recentTabSwitches[recentTabSwitches.length - 1] : Infinity;
    if (timeSinceLastSwitch <= 50) { // 50 milliseconds threshold
        return;
    }

    // Remove irrelevant switches
    const now = Date.now();
    recentTabSwitches = recentTabSwitches.filter((timestamp) => now - timestamp < MAX_TIME_FOR_SWITCHES);

    // Add the current switch
    recentTabSwitches.push(now);

    // Calculate Stress Score clamped at 100
    const newStressScore = Math.min(100, recentTabSwitches.length * 10);

    // Stress should remain consistent, no radical jumps.
    stressScore.tabStressScore = Math.max(stressScore.tabStressScore || 0, newStressScore);
    await chrome.storage.local.set({
        recentTabSwitches: recentTabSwitches,
        stressScore: stressScore });
});

const STRESS_DECAY_RATE = 0.1; // Decay rate per second

// Set up alarm to decay stress score every 30 seconds
chrome.runtime.onInstalled.addListener(() => {
    chrome.alarms.create('stressDecay', { periodInMinutes: 0.5 });
});

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create("stressDecay", { periodInMinutes: 0.5 });
});

async function applyDecay() {
    const now = Date.now();

    // Load Variables from storage
    const {stressScore = {}, lastUpdated = now} = await chrome.storage.local.get(["stressScore", "lastUpdated"]);

    const elapsedSeconds = (now - lastUpdated) / 1000;
    if (elapsedSeconds <= 0) {
        await chrome.storage.local.set({lastUpdated: now });
        return;
    }
    const decayAmount = STRESS_DECAY_RATE * elapsedSeconds;

    for (const key in stressScore) {
        if (key === 'clickStressScore')
            stressScore[key] = Math.max(0, (stressScore[key] || 0) - decayAmount * 2);
        else
            stressScore[key] = Math.max(0, (stressScore[key] || 0) - decayAmount);
    }

    await chrome.storage.local.set({ stressScore: stressScore, lastUpdated: now });
}

chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'stressDecay') {
        applyDecay();
    }
});