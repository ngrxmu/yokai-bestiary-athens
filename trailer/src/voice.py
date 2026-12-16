import asyncio
import hashlib
import json
import random
from pathlib import Path

import edge_tts


async def gen(i, line):
    at, rate, pitch, txt, *opt = line
    s = opt[0] if opt else txt
    name = hashlib.md5(str(line[1:]).encode()).hexdigest()[:14]
    f = Path("work/voice") / (name + ".mp3")
    f.parent.mkdir(exist_ok=True)
    if not (f.exists() and f.stat().st_size > 3500):
        for attempt in range(4):
            try:
                async with lim:
                    audio = edge_tts.Communicate(
                        s,
                        voice="zh-CN-YunjianNeural",
                        rate="%+d%%" % rate,
                        pitch="%+dHz" % pitch,
                        boundary="WordBoundary",
                    )
                    await audio.save(str(f), str(f.with_suffix(".jsonl")))
                    break
            except Exception as e:
                print("retry", i, e)
                await asyncio.sleep(1.5 + attempt * 2 + random.random())
    assert f.stat().st_size > 3500
    print(i, name, round(f.stat().st_size / 6000, 2), s, flush=True)
    return dict(i=i, at=at, rate=rate, pitch=pitch, text=txt, spoken=s, file=str(f))


async def main():
    global lim
    lim = asyncio.Semaphore(3)
    all_lines = json.load(open("src/lines.json"))
    voices = await asyncio.gather(*(gen(i, l) for i, l in enumerate(all_lines)))
    json.dump(voices, open("work/vo.json", "w"), ensure_ascii=False, indent=2)


asyncio.run(main())
