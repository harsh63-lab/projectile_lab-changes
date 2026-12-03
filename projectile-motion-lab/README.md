# Projectile Lab — Projection of Projectile Motion

**AISSMS College of Engineering**  
Department of Engineering Sciences and Humanities  
**Engineering Mechanics (ESC-104) — CCA - 2**  
Guided by: **Mrs. Merilyn D'Cruz**

## Team Members

| Sr. No. | Roll No. | Name of Student |
| :---: | :---: | :--- |
| 1 | 26VL016 | Chinmay Lohokare |
| 2 | 26VL017 | Disha Powar |
| 3 | 26VL018 | Divya Patil |
| 4 | 26VL019 | Harsh Pimpalapure |
| 5 | 26VL020 | Kavya Khopkar |

## Overview

An interactive **Projectile Motion Lab** built with **HTML, CSS, JavaScript, and C** for studying ideal parabolic kinematics of a particle under uniform gravity (without air drag).

### Features
- **Interactive Launch Controls**: Presets (`Football kick`, `Cliff throw`, `Moon shot`, `Cricket six`), speed ($v_0$), angle ($\theta$), initial height ($h_0$), and gravity ($g$).
- **Live Trajectory Plot**: High-DPI HTML5 Canvas plot with gridlines, apex marker, parabolic arc, and Play/Pause time scrubber.
- **Kinematics Results Table**: Time of flight, horizontal range, maximum height, impact speed, and impact angle below horizontal.
- **Step-by-Step Worked Solution & Equations**: Dynamically updates with the exact numbers for the current launch setup.
- **Standalone C99 Physics Engine**: Complete C implementation in `c/projectile.h`, `c/projectile.c`, and `c/main.c` with CLI support (`--v0`, `--angle`, `--h0`, `--g`, `--json`, `--csv`).

## Project Structure

```text
projectile-motion-lab/
├── index.html          # Main webpage (academic cover + interactive lab)
├── css/
│   └── style.css       # Responsive styling and layout
├── js/
│   └── projectile.js   # Interactive canvas, playback, and kinematics solver
├── c/
│   ├── projectile.h    # C99 kinematics structs and API declarations
│   ├── projectile.c    # C99 ideal projectile physics implementation
│   └── main.c          # CLI runner (worked solution, JSON, CSV output)
├── Makefile            # Build automation for C binary
├── .gitignore          # Git ignore rules
└── README.md           # Project documentation
```

## Building & Running the C Engine

Using `gcc` (or `make`):

```bash
make
./projectile --v0 30.0 --angle 45.0 --h0 0.0 --g 9.81
```

Or compile directly without `make`:

```bash
gcc -std=c99 -O2 -Wall -Wextra c/main.c c/projectile.c -lm -o projectile
./projectile --v0 30.0 --angle 45.0 --h0 0.0 --g 9.81
```

Output formats:
- Default: Step-by-step worked solution
- `--json`: JSON summary of inputs and computed kinematics
- `--csv`: Sampled `(t, x, y)` trajectory table

## Deploying to GitHub Pages

1. Create a new repository on GitHub (e.g., `projectile-motion-lab`).
2. Upload all files from this folder (or push via Git):
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Projectile Motion Lab (HTML/CSS/JS/C)"
   git branch -M main
   git remote add origin https://github.com/<your-username>/projectile-motion-lab.git
   git push -u origin main
   ```
3. On GitHub, open **Settings → Pages**.
4. Under **Build and deployment → Source**, select **Deploy from a branch**, choose **`main`** and **`/ (root)`**, then click **Save**.
5. Your live website will be available at `https://<your-username>.github.io/projectile-motion-lab/`.
