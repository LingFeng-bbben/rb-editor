import io

p = r"E:\RBDX_2.1.0\dec_test\param_test.py"
s = io.open(p, encoding="utf-8").read()
old = "    for i, f in enumerate((0x14, 0x04, 0x0C, 0x24, 0x34, 0x1C)):"
new = "    # 注意：flags 含 0x08 时必须写 chain 块，否则记录错位（客户端会拒绝）\n    for i, f in enumerate((0x14, 0x04, 0x06, 0x24, 0x34, 0x05)):"
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("probe flags fixed")
