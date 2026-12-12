import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

for frag in [
    "  showLinks: boolean;\n",
    "  onShowLinks: (v: boolean) => void;\n",
    "  showJudge: boolean;\n",
    "  onShowJudge: (v: boolean) => void;\n",
    "  showLinks,\n",
    "  onShowLinks,\n",
    "  showJudge,\n",
    "  onShowJudge,\n",
]:
    s = s.replace(frag, "")

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("playfield props cleaned")
