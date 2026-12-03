# CalmerInteractions

A Browser Extension that increases the size of Interactables when it detects the user to be stressed

## Features

- Estimate stress level of User.
- Dynamically increase size of interactables given the detected stress level of a user.

## Stress measurement

- Variable: tabStressScore
  - Description: Frequent tab switches (attention switiching) can be used as a metric for stress.
  - Study: https://ics.uci.edu/~gmark/chi08-mark.pdf
  - Additional Info: Mainly considered a secondary metric, keep impact on stress score low (0.1).

- Variable: clickStressScore
  - Description: Short intervals between clicks combined with very little mouse movement can be used as a metric for stress.
  - Study: https://www.sciencedirect.com/science/article/abs/pii/S0925231215010590?via%3Dihub
  - Additional Info: High impact on stress score when this happens: increase stress score quickly, but decay quickly (\*2) as well.

- Variable: mousePathStressScore
  - Description: Deviaton of mouse movements from a straight line are an indicator of stress with 78% accuracy.
  - Study: https://www.researchgate.net/publication/320161481_Design_and_Lab_Experiment_of_a_Stress_Detection_Service_based_on_Mouse_Movements
  - Additional Info: High impact metric (0.5) since this is a primary metric for stress.

- Variable: typingErrorStressScore
  - Description: Amount of backspace/delete key presses (more than 2 per minute) are an Indicator of stress
  - Study: https://www.sciencedirect.com/science/article/pii/S1532046423000205?via%253Dihub
  - Additional Info: High impact on stress score (0.5) since this is a primary metric.

## Instalation Guide

1. Download this Project
2. Open Chrome and go to chrome://extensions
3. Enable **Developer mode** (Top Right Corner)
4. Click **Load Unpacked** and select the extension folder

## Additional Features

- Adapts UI to Browser Settings
- Animations
- Color coded UI
