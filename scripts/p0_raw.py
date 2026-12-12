import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\package.ts"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    "  bgm: Uint8Array | null;",
    "  bgm: Uint8Array | null;\n  /** 原始（仍加密）的 zip 条目，导出时原样复用 */\n  raw: Record<string, Uint8Array>;",
)
s = s.replace(
    """      bgm: entries.bgm ?? null,
      cover: entries.artwork ?? null,
      entryNames: names.sort(),""",
    """      bgm: entries.bgm ?? null,
      cover: entries.artwork ?? null,
      entryNames: names.sort(),
      raw,""",
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("raw wired")
