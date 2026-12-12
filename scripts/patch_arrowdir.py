import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\SideTrack.tsx"
s = io.open(p, encoding="utf-8").read()

old = """      const arrows = nodes.slice(0, -1).map((p, i) => {
        const b = nodes[i + 1];
        const dir = b.x >= p.x ? "right" : "left";"""
new = """      // 箭头朝向：取最近一个「有横向位移」的相邻段，纯竖直段沿用前一段的方向
      const dirOf = (i: number): "left" | "right" => {
        for (let k = i; k < nodes.length - 1; k++) {
          const dx = nodes[k + 1].x - nodes[k].x;
          if (Math.abs(dx) > 0.5) return dx > 0 ? "right" : "left";
        }
        for (let k = i - 1; k >= 0; k--) {
          const dx = nodes[k + 1].x - nodes[k].x;
          if (Math.abs(dx) > 0.5) return dx > 0 ? "right" : "left";
        }
        return "right";
      };

      const arrows = nodes.slice(0, -1).map((p, i) => {
        const dir = dirOf(i);"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("arrow dir improved")
