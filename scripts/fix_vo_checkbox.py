import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Toolbar.tsx"
s = io.open(p, encoding="utf-8").read()

old = """        <div className="chk-row" onClick={() => onPlace({ vo: !place.vo })}>
          <Check on={place.vo} label="直着下落（voFlag = 2）" />"""
new = """        <div className="chk-row" onClick={() => onPlace({ vo: !place.vo })}>
          <Check on={!place.vo} label="直着下落（voFlag = 0）" />"""
assert old in s
s = s.replace(old, new)

s = s.replace(
    '        <p className="hint">勾选 = voFlag 2（箭头贴图）；客户端对两者都按轨道直落显示</p>',
    '        <p className="hint">勾选 = 直落（voFlag 0）；不勾选 = 斜着入场并用箭头贴图（voFlag 2）</p>',
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("checkbox inverted to match reality")
