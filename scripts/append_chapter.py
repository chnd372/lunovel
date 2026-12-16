#!/usr/bin/env python3
"""Append translated chapter(s) to an existing chunked novel.

Handles the tail-chunk growth case: a novel's last chunk is partial (here chunk 18
holds 901..924 of a 50-per-chunk layout), so a new chapter just appends to that
chunk's array and gets a new chapter_map entry. No chunk renumbering needed unless
the tail chunk is already full — then a new chunk file is created.

Usage: append_chapter.py <novel_id> <id_text_file> "<Title>" [<number>]
Number defaults to (current max + 1).
"""
import json
import sys

D = "/root/lv2/data/chapters"
PUBLISHED = "2026-12-15T00:00:00Z"


def main():
    novel_id, src, title = sys.argv[1], sys.argv[2], sys.argv[3]
    meta_path = f"{D}/{novel_id}-meta.json"
    meta = json.load(open(meta_path, encoding="utf-8"))
    keys = sorted(int(k) for k in meta["chapter_map"])
    number = int(sys.argv[4]) if len(sys.argv) > 4 else keys[-1] + 1
    if str(number) in meta["chapter_map"]:
        sys.exit(f"chapter {number} already exists")

    body = open(src, encoding="utf-8").read().strip()
    body = "\n\n".join(p.strip() for p in body.split("\n\n") if p.strip())
    if len(body) < 1500:
        sys.exit(f"refusing: body only {len(body)} chars")
    cjk = [c for c in body if "\u4e00" <= c <= "\u9fff"]
    if cjk:
        sys.exit(f"refusing: {len(cjk)} untranslated CJK chars remain")

    chunk_idx = meta["chapter_map"][str(keys[-1])]["chunk_idx"]
    chunk_path = f"{D}/{novel_id}-content-{chunk_idx:02d}.json"
    chunk = json.load(open(chunk_path, encoding="utf-8"))

    entry = {
        "id": f"{novel_id}-ch{number}",
        "novel_id": novel_id,
        "number": number,
        "title": title,
        "content": body,
        "word_count": len(body.split()),
        "published_at": PUBLISHED,
    }

    if len(chunk) >= meta["chunk_size"]:
        chunk_idx += 1
        chunk = []
        chunk_path = f"{D}/{novel_id}-content-{chunk_idx:02d}.json"
        meta["chunks"] = chunk_idx + 1
        local = 0
    else:
        local = len(chunk)

    chunk.append(entry)
    json.dump(chunk, open(chunk_path, "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))
    meta["chapter_map"][str(number)] = {
        "chunk_idx": chunk_idx,
        "local_idx": local,
        "title": title,
        "word_count": entry["word_count"],
    }
    meta["total_chapters"] = len(meta["chapter_map"])
    json.dump(meta, open(meta_path, "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))

    print(f"appended ch{number} '{title}' -> chunk {chunk_idx} local {local}")
    print(f"  chars {len(body)}, words {entry['word_count']}")
    print(f"  meta total {meta['total_chapters']}, chunks {meta['chunks']}")

    back = json.load(open(chunk_path, encoding="utf-8"))[local]
    assert back["number"] == number and len(back["content"]) == len(body)
    print("  round-trip ok")


if __name__ == "__main__":
    main()
