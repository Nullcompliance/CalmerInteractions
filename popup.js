//Display Score in popup.html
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