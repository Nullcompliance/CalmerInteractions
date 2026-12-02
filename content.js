//Detect and Resize Interactables here
const weights = {
    "tabStressScore" : 0.1,
    "clickStressScore" : 0.5,
    "mousePathStressScore" : 0.5,
    "typingErrorStressScore" : 0.5
}

async function CalculateStressScore() {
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

function GetInteractables() {
    return document.querySelectorAll('button, a, input, select, textarea, [role="button"], [role="link"]');
}

async function ResizeInteractables() {
    const interactables = GetInteractables();
    const stressScore = await CalculateStressScore();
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

function GetRelativeElementDimension(elem) {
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

//mousePathStressScore
let lastMouseUpdate = Date.now();
let startOfPathMouseX = 0;
let startOfPathMouseY = 0;
let lastMouseX = null;
let lastMouseY = null;
const targetInteractables = [];

function SetTargets(){
    targetInteractables.length = 0;
    const interactables = GetInteractables();

    startOfPathMouseX = lastMouseX;
    startOfPathMouseY = lastMouseY;

    for (let elem of interactables){
        const dim = GetRelativeElementDimension(elem);
        const rect = elem.getBoundingClientRect();

        const pos = {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2
        };
        targetInteractables.push({element: elem, pos, dim, onPath: true});
    }
}

function FilterOnPath(event){
    const dx = event.clientX - startOfPathMouseX;
    const dy = event.clientY - startOfPathMouseY;

    const distanceSquared = dx * dx + dy * dy;

    if (distanceSquared === 0) {
        return;
    }

    for (let target of targetInteractables) {
        if (!target.onPath)
            continue;

        const px = target.pos.x - startOfPathMouseX;
        const py = target.pos.y - startOfPathMouseY;

        const t = (px * dx + py * dy) / distanceSquared;

        //target is before the start of the line or after the end of the line
        if (t < 0) {
            target.onPath = false;
            continue;
        }

        const closestX = startOfPathMouseX + t * dx;
        const closestY = startOfPathMouseY + t * dy;

        const dist = Math.hypot(
            target.pos.x - closestX,
            target.pos.y - closestY
        );

        if (dist > target.dim.width / 2){
            target.onPath = false;
        }
    }
}

document.addEventListener("mousemove", async (event) => {
    const now = Date.now();
    //After longer time of no cursor movement get targets again
    if (lastMouseX === null || now - lastMouseUpdate > 1000){
        lastMouseX = event.clientX;
        lastMouseY = event.clientY;

        SetTargets();
    } else{
        FilterOnPath(event);
    }

    lastMouseX = event.clientX;
    lastMouseY = event.clientY;
    lastMouseUpdate = now;
});

//ClickstressScore
document.addEventListener("click", async (event) => {
    const now = Date.now();
    let {clicks = [], stressScore = {}} = await chrome.storage.local.get(["clicks", "stressScore"]);

    //If clicked on an interactable, check if moved directly to it.
    if (event.target instanceof Element){
        const target = event.target.closest('button, a, input, select, textarea, [role="button"], [role="link"]');
        if (target !== null){
            for (let interactable of targetInteractables){
                if (interactable.element !== target){
                    continue;
                }

                //If didnt move to interactable in a straight line, increase stress score
                if (!interactable.onPath){
                    stressScore.mousePathStressScore ??= 0;
                    stressScore.mousePathStressScore = Math.min(100, stressScore.mousePathStressScore + 10);
                }
                break;
            }
        }
        
    }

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
document.addEventListener("keydown", async (event) => {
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

//MutationObserver to detect changes in the DOM and resize interactables accordingly
const observer = new MutationObserver(() => {
    UpdateInteractables();
});

observer.observe(document.body, {
    childList: true,
    subtree: true
});

chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && changes.stressScore) {
        UpdateInteractables();
    }
});

async function UpdateInteractables() {
    await ResizeInteractables();

    if (lastMouseX !== null && lastMouseY !== null) {
        SetTargets();
    }
}

UpdateInteractables();