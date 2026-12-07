#!/usr/bin/env bash
# Turn record_demo.py's raw.webm into the demo MP4 (for posts) and GIF (for the README).
#   docs/promo/make_media.sh <dir with raw.webm> <output dir>
# Scene times come from record_demo.py's printed marks; adjust ORBIT/TOUR/TRACE if they move.
set -euo pipefail
IN=$1/raw.webm; OUT=$2; mkdir -p "$OUT"
ORBIT="4:36"      # city overview + orbit, played 6x
TOUR="43.5:63"    # boot tour steps 1-6, 1x
TRACE="64:77"     # driver tour step 9 + trace replay, 1x
o0=${ORBIT%:*}; o1=${ORBIT#*:}; t0=${TOUR%:*}; t1=${TOUR#*:}; r0=${TRACE%:*}; r1=${TRACE#*:}
FC="[0:v]trim=$o0:$o1,setpts=(PTS-STARTPTS)/6[a];\
[0:v]trim=$t0:$t1,setpts=PTS-STARTPTS[b];\
[0:v]trim=$r0:$r1,setpts=PTS-STARTPTS[c];\
[a][b][c]concat=n=3:v=1:a=0,fps=30[v]"
ffmpeg -v error -y -i "$IN" -filter_complex "$FC" -map "[v]" -c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p -movflags +faststart "$OUT/kernel-city-demo.mp4"
# GIF: 800 px, 8 fps, 96 colours (about 5 MB), one palette for the whole clip.
ffmpeg -v error -y -i "$OUT/kernel-city-demo.mp4" -vf "fps=8,scale=800:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=96:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" "$OUT/kernel-city-demo.gif"
ls -la "$OUT"/kernel-city-demo.*
ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/kernel-city-demo.mp4"
