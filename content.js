//Detect and Resize Interactables here
const weights = {
    "tabStressScore" : 0.1,
    "clickStressScore" : 0.5,
    "mousePathStressScore" : 0.5,
    "typingErrorStressScore" : 0.5
}

async function calculateStressScore() {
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


//ClickstressScore
document.addEventListener('click', async (event) => {
    const now = Date.now();

    let {clicks = [], stressScore = {}} = await chrome.storage.local.get(["clicks", "stressScore"]);

    stressScore.clickStressScore ??= 0;

    //Remove too old clicks
    for (let i = 0; i < clicks.length; i++) {
        if (now - clicks[i].timestamp > 1000) {
            clicks.splice(i, 1);
            i--;
        }
        else
            break;
    }

    //If this click is too far away from last clear the previous series
    if (clicks.length > 0) {
        const dist = Math.sqrt(Math.pow(clicks[clicks.length - 1].x - event.clientX, 2) + Math.pow(clicks[clicks.length - 1].y - event.clientY, 2));
        if (dist > 50)
            clicks = [];
    }

    //Add new click
    clicks.push({ timestamp: now, x: event.clientX, y: event.clientY });

    if (clicks.length > 2)
        stressScore.clickStressScore = Math.min(100, Math.max(clicks.length * 25, stressScore.clickStressScore));

    await chrome.storage.local.set({ stressScore: stressScore, clicks: clicks });
});

//TypingErrorStressScore
document.addEventListener('keydown', async (event) => {
    const now = Date.now();

    const {errorKeyPresses = [], stressScore = {}} = await chrome.storage.local.get(["errorKeyPresses", "stressScore"]);

    stressScore.typingErrorStressScore ??= 0;

    //Remove too old key presses
    for (let i = 0; i < errorKeyPresses.length; i++) {
        if (now - errorKeyPresses[i].timestamp > 60000) {
            errorKeyPresses.splice(i, 1);
            i--;
        }
        else
            break;
    }

    if (event.key === "Backspace" || event.key === "Delete")
        errorKeyPresses.push({ timestamp: now});

    if (errorKeyPresses.length > 2) {
        stressScore.typingErrorStressScore = Math.min(100, Math.max(errorKeyPresses.length * 25, stressScore.typingErrorStressScore));
        await chrome.storage.local.set({ stressScore: stressScore });
    }

    await chrome.storage.local.set({ errorKeyPresses: errorKeyPresses });
});