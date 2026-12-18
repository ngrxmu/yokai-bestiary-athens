from pathlib import Path
import json, sys, cv2
import numpy as np

prefix = sys.argv[1]
draft = "draft" in sys.argv
src = "work/" + prefix + "-draft.mp4" if draft else "output/" + prefix + ".mp4"
cap = cv2.VideoCapture(src)
rows = json.load(open("work/" + prefix + ".json"))
frames = []
n = 0
shot = 0
while True:
    valid, image = cap.read()
    if not valid:
        break
    if shot < len(rows):
        r = rows[shot]
        target = (
            n + int((r["stop"] - r["begin"]) / (5 if draft else 1) * 0.46)
            if n == 0
            else target
        )
        if n >= target:
            small = cv2.resize(image, (256, 144), interpolation=cv2.INTER_AREA)
            cv2.putText(
                small,
                str(shot + 1),
                (5, 22),
                cv2.FONT_HERSHEY_DUPLEX,
                0.46,
                (20, 220, 255),
                1,
                cv2.LINE_AA,
            )
            frames.append(small)
            shot += 1
            if shot < len(rows):
                t = rows[shot]
                target = (
                    sum((s["stop"] - s["begin"] + 4) // 5 for s in rows[:shot])
                    if draft
                    else t["begin"]
                ) + int((t["stop"] - t["begin"]) / (5 if draft else 1) * 0.46)
    n += 1
while len(frames) % 5:
    frames.append(np.zeros_like(frames[0]))
cv2.imwrite(
    "work/" + prefix + ("-draft" if draft else "") + "-review.jpg",
    np.vstack([np.hstack(frames[i : i + 5]) for i in range(0, len(frames), 5)]),
)
print("frames", n, shot)
