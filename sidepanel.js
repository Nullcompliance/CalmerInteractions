// Display Score in sidepanel.html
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

async function updateStressScoreDisplay() {
    const stressScore = await calculateStressScore();
    const stressScoreElement = document.getElementById("stressScore");
    const stressBarFillElement = document.getElementById("stressBarFill");

    if (stressScore <= 40){
        stressScoreElement.className = "stress-score lowStressText";
        stressBarFillElement.className = "stress-bar-fill lowStress";
    }
    else if (stressScore <= 60){
        stressScoreElement.className = "stress-score mediumStressText";
        stressBarFillElement.className = "stress-bar-fill mediumStress";
    }
    else if (stressScore <= 80){
        stressScoreElement.className = "stress-score highStressText";
        stressBarFillElement.className = "stress-bar-fill highStress";
    }
    else{
        stressScoreElement.className = "stress-score veryHighStressText";
        stressBarFillElement.className = "stress-bar-fill veryHighStress";
    }

    stressScoreElement.textContent = stressScore.toFixed(0);
    stressBarFillElement.style.width = `${stressScore}%`;
}

document.addEventListener("DOMContentLoaded", updateStressScoreDisplay);

async function resetStressScore() {
    await chrome.storage.local.set({
        stressScore: {},
        recentTabSwitches: [],
        clicks: [],
        errorKeyPresses: []
    });
    updateStressScoreDisplay();
}

document.getElementById("resetButton").addEventListener("click", resetStressScore);

chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && changes.stressScore) {
        updateStressScoreDisplay();
    }
});