import io

# 1) hold 头也吃到 sim 光环
p = r"E:\RBDX_2.1.0\rb-editor\src\components\SideTrack.tsx"
s = io.open(p, encoding="utf-8").read()
old = 'className={`long long--${n.side}${n.top ? " long--top" : ""}${n.random ? " note--random" : ""}`}'
new = 'className={`long long--${n.side}${n.top ? " long--top" : ""}${n.random ? " note--random" : ""}${n.sim ? " note--sim" : ""}`}'
assert old in s, "long className not found"
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# 2) 光环放在 hold 头上，而不是整条胶囊
p2 = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
c = io.open(p2, encoding="utf-8").read()
anchor = "@keyframes simPulse {"
add = """/* hold 头的双压光环：挂在 head 上，和普通音符同一个光圈 */
.long.note--sim .long__head::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 50%;
  width: 54px;
  height: 54px;
  transform: translate(-50%, -50%);
  background: url("/assets/parts/ring_gold.png") center / contain no-repeat;
  animation: simPulse 1.1s ease-in-out infinite;
  pointer-events: none;
}

"""
if ".long.note--sim .long__head::after" not in c:
    c = c.replace(anchor, add + anchor, 1)
io.open(p2, "w", encoding="utf-8", newline="\n").write(c)
print("hold sim ok")
