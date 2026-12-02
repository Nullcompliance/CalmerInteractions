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

function getInteractables() {
    return document.querySelectorAll('button, a, input, select, textarea, [role="button"], [role="link"]');
}

async function resizeInteractables() {
    const interactables = getInteractables();
    const stressScore = await calculateStressScore();
    let sizeMult = 1;
    if (stressScore <= 40){
        sizeMult = 1
    }
    else if (stressScore <= 60){
        sizeMult = 1.05;
    }
    else if (stressScore <= 80){
        sizeMult = 1.1;
    }
    else{
        sizeMult = 1.15;
    }

    for (let elem of interactables){
        if (!elem.dataset.originalWidth){
            const rect = elem.getBoundingClientRect();
            elem.dataset.originalWidth = rect.width;
            elem.dataset.originalHeight = rect.height;
        }
        

        elem.style.width = `${elem.dataset.originalWidth * sizeMult}px`;
        elem.style.height = `${elem.dataset.originalHeight * sizeMult}px`;
    }
}

function getRelativeElementDimension(elem) {
    const rect = elem.getBoundingClientRect();

    const dx = lastMouseX - (rect.left + rect.width / 2);
    const dy = lastMouseY - (rect.top + rect.height / 2);

    const angle = Math.atan2(dy, dx);

    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));

    const distance = Math.min(
        (rect.width / 2) / cos,
        (rect.height / 2) / sin
    );

    return {
        width: Math.abs(distance * cos) * 2,
        height: Math.abs(distance * sin) * 2
    };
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
    if (!(event.key === "Backspace" || event.key === "Delete"))
        return;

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

    errorKeyPresses.push({ timestamp: now});

    if (errorKeyPresses.length > 2) {
        stressScore.typingErrorStressScore = Math.min(100, Math.max(errorKeyPresses.length * 25, stressScore.typingErrorStressScore));
        await chrome.storage.local.set({ stressScore: stressScore });
    }

    await chrome.storage.local.set({ errorKeyPresses: errorKeyPresses });
});