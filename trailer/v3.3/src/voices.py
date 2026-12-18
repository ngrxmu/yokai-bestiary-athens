import asyncio, json, hashlib, random, sys
from pathlib import Path
import edge_tts
import numpy as np
import soundfile as sf


def script():
    rows = []
    for line in Path("src/lines.txt").read_text().splitlines():
        if line.startswith("# "):
            chapter, claim, source = line[2:].split("|")
            continue
        key, label, text, spoken, rate = (line.split("|") + ["", ""])[:5]
        rows.append(
            dict(
                id=len(rows) + 1,
                key=key,
                label=label,
                text=text,
                spoken_text=spoken or text,
                rate=int(rate or -2),
                chapter=chapter,
                claim=claim,
                source=source,
            )
        )
    return rows


async def voice(row, sem):
    s = row["spoken_text"]
    v = "zh-CN-YunjianNeural"
    path = Path(
        "work/voice/"
        + hashlib.sha256(str((s, v, row["rate"])).encode()).hexdigest()[:14]
        + ".mp3"
    )
    path.parent.mkdir(exist_ok=True)
    if not path.exists():
        for attempt in range(5):
            try:
                async with sem:
                    t = edge_tts.Communicate(
                        s,
                        voice=v,
                        rate="%+d%%" % row["rate"],
                        pitch="-4Hz",
                        boundary="WordBoundary",
                    )
                    await t.save(str(path), str(path.with_suffix(".jsonl")))
                assert path.stat().st_size > 3000
                break
            except Exception as e:
                path.unlink(missing_ok=True)
                if attempt == 4:
                    raise
                print(e, flush=True)
                await asyncio.sleep(1 + attempt * 2 + random.random())
    x, hz = sf.read(path)
    voiced = np.flatnonzero(abs(x) > 0.004)
    start = max(0, voiced[0] - int(0.06 * hz))
    end = min(len(x), voiced[-1] + int(0.105 * hz))
    row.update(
        file=str(path),
        start=int(start),
        end=int(end),
        duration=float((end - start) / hz),
    )
    print(row["id"], row["key"], round(row["duration"], 2), flush=True)
    return row


async def main():
    sem = asyncio.Semaphore(3)
    rows = script()
    if len(sys.argv) > 1:
        rows = rows[: int(sys.argv[1])]
    await asyncio.gather(*(voice(row, sem) for row in rows))
    Path("work/voice.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2))
    print(len(rows), sum(r["duration"] for r in rows))


if __name__ == "__main__":
    asyncio.run(main())
