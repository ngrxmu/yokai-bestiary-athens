"""Decode H.264 separately so PyAV and OpenCV do not load competing FFmpeg libraries."""

import sys
from pathlib import Path
import av
import numpy as np

if __name__ == "__main__":
    path, directory, frames, *indices = sys.argv[1:]
    last = int(frames)
    targets = set(map(int, indices))
    with av.open(path) as f:
        v = f.streams.video[0]
        a = f.streams.audio[0]
        assert (
            v.codec_context.codec.name == "h264"
            and v.average_rate == 30
            and v.codec_context.width == 1920
            and v.codec_context.height == 1080
        )
        assert (
            a.codec_context.codec.name == "aac"
            and a.codec_context.rate == 48000
            and a.codec_context.channels == 2
        )
        assert abs(float(a.duration * a.time_base) - last / 30) < 0.002
        v.codec_context.thread_type = "AUTO"
        count = 0
        for decoded in f.decode(v):
            assert abs(decoded.time - count / 30) < 0.0001
            if count in targets:
                np.save(
                    Path(directory) / str(count), decoded.to_ndarray(format="bgr24")
                )
            count += 1
        assert count == last
