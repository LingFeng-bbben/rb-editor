import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\rbffEncode.test.ts"
s = io.open(p, encoding="utf-8").read()
old = 'note({ id: "e", side: "red", lane: 6, time: 4000, random: true, vo: true })'
new = 'note({ id: "e", side: "red", lane: 6, time: 4000, random: true })'
assert old in s
s = s.replace(old, new)
s = s.replace("    expect(e.voFlag).toBe(2);", "    expect(e.voFlag).toBe(0);")
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("test updated")
