import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\MenuBar.tsx"
s = io.open(p, encoding="utf-8").read()
old = '{songTitle && <div className="songtitle">{songTitle}</div>}'
new = '''{songTitle && (
        <div className="songtitle">
          {songTitle}
          {dirty && <i className="menubar__dot" title="有未保存的修改" />}
        </div>
      )}'''
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("songtitle dirty dot ok")
