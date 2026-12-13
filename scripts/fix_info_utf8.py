import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\packageWrite.ts"
s = io.open(p, encoding="utf-8").read()

old = """  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\\n' +
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\\n\\n' +
    '<plist version="1.0">\\n<dict>\\n' +
    body +
    "</dict>\\n</plist>\\n";

  const out = new Uint8Array(3 + xml.length);
  out[0] = 0xef;
  out[1] = 0xbb;
  out[2] = 0xbf;
  for (let i = 0; i < xml.length; i++) out[i + 3] = xml.charCodeAt(i) & 0xff;
  return out;"""
new = """  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\\n' +
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\\n\\n' +
    '<plist version="1.0">\\n<dict>\\n' +
    body +
    "</dict>\\n</plist>\\n";

  // 必须按 UTF-8 编码：日文/中文曲名直接截断成 8 位会变成乱码，客户端会认为包损坏
  const bytes = new TextEncoder().encode(xml);
  const out = new Uint8Array(3 + bytes.length);
  out[0] = 0xef;
  out[1] = 0xbb;
  out[2] = 0xbf;
  out.set(bytes, 3);
  return out;"""
assert old in s
s = s.replace(old, new)

# Version 对齐官方包（2）
s = s.replace('int("Version", info.levels ? 1 : 1);', 'int("Version", 2);')
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("info utf-8 fixed")
