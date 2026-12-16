#!/bin/bash
# Рендер по кускам (можно перезапускать: готовые куски пропускаются), потом склейка + звук.
SCALE=${1:-0.5}; OUT=${2:-preview}; CHUNK=200
mkdir -p out/parts_$OUT
TOTAL=$(node -e "console.log(require('./src/plan.json').total)")
for ((s=0; s<TOTAL; s+=CHUNK)); do
  e=$((s+CHUNK-1)); [ $e -ge $TOTAL ] && e=$((TOTAL-1))
  f=out/parts_$OUT/p_$(printf %05d $s).mp4
  [ -s $f ] && continue
  npx remotion render src/index.ts Video $f --frames=$s-$e --scale=$SCALE --concurrency=3 --timeout=240000 --muted --log=error || exit 1
  echo "done $s-$e $(date +%T)"
done
ls out/parts_$OUT/p_*.mp4 | sed "s|^out/parts_$OUT/|file '|; s|$|'|" > out/parts_$OUT/list.txt
ffmpeg -v error -y -f concat -safe 0 -i out/parts_$OUT/list.txt -c copy out/parts_$OUT/video.mp4
[ -s out/audio.wav ] || npx remotion render src/index.ts Video out/audio.wav --codec=wav --log=error
ffmpeg -v error -y -i out/parts_$OUT/video.mp4 -i out/audio.wav -c:v copy -c:a aac -b:a 192k -shortest out/$OUT.mp4
echo FINISHED out/$OUT.mp4
