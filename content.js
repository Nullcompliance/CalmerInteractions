//Detect and Resize Interactables here


//ClickstressScore
const clicks = [];

document.addEventListener('click', (event) => {
    const now = Date.now();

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
    const dist = Math.sqrt(Math.pow(clicks[clicks.length - 1].x - event.clientX, 2) + Math.pow(clicks[clicks.length - 1].y - event.clientY, 2));
    if (dist > 50)
        clicks = [];

    //Add new click
    clicks.push({ timestamp: now, x: event.clientX, y: event.clientY });

    let {stressScore = {clickStressScore : 0}} = chrome.storage.local.get("stressScore");
    if (clicks.length > 2)
        stressScore.clickStressScore = Math.min(100, Math.max(clicks.length * 25, stressScore.clickStressScore));

    chrome.storage.local.set({ stressScore: stressScore });
});

//TypingErrorStressScore
const errorKeyPresses = [];

document.addEventListener('keydown', (event) => {
    const now = Date.now();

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
        let {stressScore = {typingErrorStressScore : 0}} = chrome.storage.local.get("stressScore");
        stressScore.typingErrorStressScore = Math.min(100, Math.max(errorKeyPresses.length * 25, stressScore.typingErrorStressScore));
        chrome.storage.local.set({ stressScore: stressScore });
    }
});