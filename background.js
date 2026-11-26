const MAX_TIME_FOR_SWITCHES = 10000; // 10 seconds

chrome.tabs.onActivated.addListener(async (activeInfo) => {

    // Load Variables from storage
    const {recentTabSwitches = [],
        stressScore = {tabStressScore: 0}
    } = await chrome.storage.local.get(["recentTabSwitches", "stressScore"]);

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