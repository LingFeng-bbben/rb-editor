import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
t = io.open(p, encoding="utf-8").read()

# 1) 工程文件输入框 + 对话框接真数据 + 导出执行
old = """      {dialog === "song" && <SongInfoDialog onClose={() => setDialog(null)} />}
      {dialog === "cover" && <CoverDialog onClose={() => setDialog(null)} />}
      {dialog === "preview" && <PreviewDialog onClose={() => setDialog(null)} />}
      {dialog === "export" && <ExportDialog onClose={() => setDialog(null)} />}"""
new = """      <input
        ref={projRef}
        type="file"
        accept=".rbproj,application/zip"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void openProjectFile(f);
          e.target.value = "";
        }}
      />

      {dialog === "song" && (
        <SongInfoDialog
          info={meta.info}
          duration={duration}
          onClose={() => setDialog(null)}
          onSave={(info) => {
            setMeta((m) => ({ ...m, info }));
            setDialog(null);
          }}
        />
      )}
      {dialog === "cover" && (
        <CoverDialog
          current={meta.coverUrl}
          onClose={() => setDialog(null)}
          onPick={(bytes) => {
            setMeta((m) => ({
              ...m,
              cover: bytes,
              coverUrl: bytes ? URL.createObjectURL(new Blob([bytes as unknown as BlobPart])) : null,
            }));
            setDialog(null);
          }}
        />
      )}
      {dialog === "preview" && <PreviewDialog onClose={() => setDialog(null)} />}
      {dialog === "export" && (
        <ExportDialog
          songName={songName()}
          onClose={() => setDialog(null)}
          onExport={() => {
            doExport();
            setDialog(null);
          }}
        />
      )}"""
assert old in t
t = t.replace(old, new)

# 2) 难度切换走 switchDifficulty
t = t.replace("onDifficulty={setDifficulty}", "onDifficulty={switchDifficulty}")

io.open(p, "w", encoding="utf-8", newline="\n").write(t)
print("render wiring ok")
