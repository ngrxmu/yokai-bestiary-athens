import sys
import time

import cv2 as cv

from picture import build, fit

a, b = map(int, sys.argv[1:3])
width = int(sys.argv[3])
stride = int(sys.argv[4])
start = time.time()
for i in range(a, b, stride):
    im = build(i / 30)
    if width < 1920:
        im = fit(im, width, round(width * 9 / 16))
    if len(sys.argv) > 5:
        cv.imwrite(f"{sys.argv[5]}/{i}.jpg", im, [cv.IMWRITE_JPEG_QUALITY, 93])
    else:
        sys.stdout.buffer.write(im.data)
    if (i - a) % 300 == 0:
        print(i, round(time.time() - start, 3), file=sys.stderr)
