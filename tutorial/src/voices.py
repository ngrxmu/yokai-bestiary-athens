"""One performance per thought, not per subtitle. Keep the engine's alignment."""

import asyncio
import hashlib
import json
import re
import sys
from pathlib import Path

import edge_tts
import numpy as np
import soundfile as sf

ROOT = Path("work/v5.0.0")
CAST = "zh-CN-YunxiNeural"
DIGITS = "零一二三四五六七八九"


def num(m):
    i = int(m[0])
    if i < 10:
        return DIGITS[i]
    if i >= 100:
        return "".join(DIGITS[int(c)] for c in m[0])
    return (DIGITS[i // 10] if i >= 20 else "") + "十" + (DIGITS[i % 10] if i % 10 else "")


def read(s):
    for a, b in [
        ("第2", "第二"),
        ("2张", "两张"),
        ("2层", "两层"),
        ("2件", "两件"),
        ("2次", "两次"),
        ("2战", "两战"),
        ("2道", "两道"),
        ("2个", "两个"),
        ("雷荷", "雷贺"),
    ]:
        s = re.sub(r"(?<!\d)" + re.escape(a), b, s)
    return re.sub(r"\d+", num, s.replace("「", "").replace("」", ""))


def clean(s):
    return re.sub("[^a-zA-Z0-9\u4e00-\u9fff]", "", s).lower()


def script():
    rows = []
    for line in Path("src/lines.txt").read_text().splitlines():
        if not line.strip():
            continue
        if line.startswith("# "):
            ch, title, chapter, ref = line[2:].split("|")
            continue
        mode, label, notes, text, rate, *t = (line + "||").split("|")
        words = (t[0] or read(text)).split("~")
        assert len(words) == text.count("~") + 1, line
        rows.append(
            {
                "id": len(rows) + 1,
                "key": mode,
                "label": label,
                "marks": notes.split(">"),
                "text": text.split("~"),
                "spoken": words,
                "pace": int(rate or "-2"),
                "ch": int(ch),
                "title": title,
                "chapter": chapter,
                "ref": ref,
            }
        )
    return rows


async def synth(row, sem):
    words = row["spoken"]
    raw = "".join(words)
    path = (
        ROOT
        / "voice"
        / (hashlib.sha256(f"{CAST}{row['pace']}{raw}".encode()).hexdigest()[:20] + ".mp3")
    )
    meta = path.with_suffix(".jsonl")
    path.parent.mkdir(exist_ok=True, parents=True)
    for trial in range(5):
        try:
            if not (
                path.exists() and meta.exists() and path.stat().st_size > 4000 and meta.stat().st_size
            ):
                async with sem:
                    speaker = edge_tts.Communicate(
                        raw,
                        voice=CAST,
                        rate=f"{row['pace']:+d}%",
                        boundary="WordBoundary",
                        pitch="-2Hz",
                    )
                    await speaker.save(str(path), str(meta))
            tokens = [json.loads(x) for x in meta.read_text().splitlines()]
            data, hz = sf.read(path)
            assert len(tokens) > 1 and len(data) > hz
            break
        except Exception:
            path.unlink(missing_ok=True)
            if trial == 4:
                raise
            await asyncio.sleep(1 + trial * 2)
    assert clean("".join(x["text"] for x in tokens)) == clean(raw), [
        raw,
        "".join(x["text"] for x in tokens),
    ]
    voiced = np.flatnonzero(abs(data) > 0.002)
    start = max(0, int(voiced[0]) - round(0.065 * hz))
    end = min(len(data), int(voiced[-1]) + round(0.094 * hz))
    cuts = []
    a = 0
    count = 0
    for i, s in enumerate(words):
        k = a
        count += len(clean(s))
        while a < len(tokens) and len(clean("".join(x["text"] for x in tokens[:a]))) < count:
            a += 1
        assert k < a and len(clean("".join(x["text"] for x in tokens[:a]))) == count, (
            s,
            tokens[max(0, a - 2) : a + 1],
        )
        cuts.append(
            [tokens[k]["offset"] / 1e7, (tokens[a - 1]["offset"] + tokens[a - 1]["duration"]) / 1e7]
        )
    row.update(
        file=str(path), start=start, end=end, hz=hz, boundaries=cuts, seconds=(end - start) / hz
    )
    print(row["id"], row["label"], round((end - start) / hz, 2), flush=True)


async def main():
    rows = script()[: int(sys.argv[1]) if len(sys.argv) > 1 else None]
    sem = asyncio.Semaphore(3)
    await asyncio.gather(*(synth(r, sem) for r in rows))
    (ROOT / "voice.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2))
    print("total", len(rows), sum(r["seconds"] for r in rows))


if __name__ == "__main__":
    asyncio.run(main())
