#!/usr/bin/env bash
# Spirit Duel move sounds and the soft hit. Usage: tools/make_move_sounds.sh <folder with the packs>   (run from the repo root, needs ffmpeg)
# The folder is public/sounds of the npm package game-sound-effects@0.2.6 (CC0; npm pack game-sound-effects@0.2.6), a repackaging of Kenney's packs and OpenGameArt recordings.
# Each is trimmed to its animation, high hiss is filtered off, and the last number sets the volume so they match (the hop and shield are quieter: they are heard most).
set -euo pipefail
P="$1"
m() { ffmpeg -y -v error -ss "$3" -t "$4" -i "$P/$2.mp3" -af "$5,volume=$6" -ac 1 -ar 44100 -c:a aac -b:a 96k -movflags +faststart "assets/kenney/sfx/$1.m4a"; }
m sp_hop    digital-audio/phaseJump1               0    0.34 "lowpass=f=1400,afade=t=in:d=0.01,afade=t=out:st=0.2:d=0.14" 0.57
m sp_flame  sci-fi-sounds/thrusterFire_003         0.3  0.8  "highpass=f=90,lowpass=f=2600,afade=t=in:d=0.12:curve=qsin,afade=t=out:st=0.28:d=0.52" 1.51
m sp_earth  sci-fi-sounds/explosionCrunch_000      0    0.7  "highpass=f=70,lowpass=f=2200,afade=t=out:st=0.3:d=0.4" 1.36
m sp_wind   opengameart/wind-3                     0.3  0.95 "highpass=f=120,afade=t=in:d=0.12,afade=t=out:st=0.5:d=0.45" 0.96
m sp_shield opengameart/bubbles-2                  0.05 0.5  "lowpass=f=2500,afade=t=in:d=0.02,afade=t=out:st=0.32:d=0.18" 0.78
m sp_splash opengameart/splash-2                   0    0.55 "lowpass=f=2400,lowpass=f=3500,afade=t=out:st=0.35:d=0.2" 1.48
m hit_soft  impact-sounds/impactPunch_medium_000   0    0.3  "afade=t=out:st=0.18:d=0.12" 1.22
