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
    if (elapsedSeconds <= 0) return;

    const decayAmount = STRESS_DECAY_RATE * elapsedSeconds;

    /* Frequent tab switches (attention switiching) can be used as a metric for stress.
    Study: https://ics.uci.edu/~gmark/chi08-mark.pdf
    Mainly considered a secondary metric, keep impact on stress score low (0.1).
    */
    stressScore.tabStressScore = Math.max(0, (stressScore.tabStressScore || 0) - decayAmount);

    /* Short intervals between clicks combined with very little mouse movement can be used as a metric for stress.
    Study: https://www.sciencedirect.com/science/article/abs/pii/S0925231215010590?via%3Dihub
    High impact on stress score when this happens: increase stress score quickly, but decay quickly as well.
    */
    stressScore.clickStressScore = Math.max(0, (stressScore.clickStressScore || 0) - decayAmount * 2);

    /* Deviaton of mouse movements from a straight line are an indicator of stress with 78% accuracy.
    Study: https://www.researchgate.net/publication/320161481_Design_and_Lab_Experiment_of_a_Stress_Detection_Service_based_on_Mouse_Movements
    High impact metric (0.5) since this is a primary metric for stress.
    */
    stressScore.mousePathStressScore = Math.max(0, (stressScore.mousePathStressScore || 0) - decayAmount);

    /* Amount of backspace/delete key presses (more than 2 per minute) are an Indicator of stress
    Study: https://www.sciencedirect.com/science/article/pii/S1532046423000205?via%253Dihub
    High impact on stress score (0.5) since this is a primary metric.
    */
   stressScore.typingErrorStressScore = Math.max(0, (stressScore.typingErrorStressScore || 0) - decayAmount);

    await chrome.storage.local.set({ stressScore: stressScore, lastUpdated: now });
}

chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'stressDecay') {
        applyDecay();
    }
});