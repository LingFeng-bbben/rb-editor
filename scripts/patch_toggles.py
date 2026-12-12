import io

# ================= Toolbar：去掉两个开关 =================
p = r"E:\RBDX_2.1.0\rb-editor\src\components\Toolbar.tsx"
s = io.open(p, encoding="utf-8").read()

old = """        <div onClick={() => onShowLinks(!showLinks)}>
          <Check on={showLinks} label="反射虚线" />
        </div>
        <div onClick={() => onShowJudge(!showJudge)}>
          <Check on={showJudge} label="判定线" />
        </div>
"""
assert old in s
s = s.replace(old, "")

for frag in [
    "  showLinks,\n", "  onShowLinks,\n", "  showJudge,\n", "  onShowJudge,\n",
    "  showLinks: boolean;\n", "  onShowLinks: (v: boolean) => void;\n",
    "  showJudge: boolean;\n", "  onShowJudge: (v: boolean) => void;\n",
]:
    s = s.replace(frag, "")

io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ================= App：去掉对应 state 与传参 =================
p2 = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
t = io.open(p2, encoding="utf-8").read()
for frag in [
    "  const [showLinks, setShowLinks] = useState(true);\n",
    "  const [showJudge, setShowJudge] = useState(true);\n",
    "          showLinks={showLinks}\n",
    "          onShowLinks={setShowLinks}\n",
    "          showJudge={showJudge}\n",
    "          onShowJudge={setShowJudge}\n",
]:
    t = t.replace(frag, "")
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)
print("toggles removed")
