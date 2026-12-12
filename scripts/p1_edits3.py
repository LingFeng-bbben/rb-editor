import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

old = """    } else if (tool === "slide") {
      if (!slideStart) {
        if (!id) return; // 第一次必须点在某颗音符上
        setSlideStart({ id, lane: hit.lane });
        onMakeSlide(id, hit.lane, t); // 立刻把它标成 slide
      } else if (id && id !== slideStart.id) {
        // 点到别的音符：换一个头
        setSlideStart({ id, lane: hit.lane });
        onMakeSlide(id, hit.lane, t);
      } else {
        // 继续追加一段（点到空白处也可以）
        onSlideNode(slideStart.id, hit.lane, t);
      }
    }"""
new = """    } else if (tool === "slide") {
      if (!slideStart) {
        if (!id) return; // 第一次必须点在某颗音符上，选它的头
        setSlideStart({ id, lane: hit.lane });
        return;
      }
      // 之后每次点击（音符上或空白处都行）都往末尾追加一段
      onSlideNode(slideStart.id, hit.lane, t);
    }"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("slide append simplified")
