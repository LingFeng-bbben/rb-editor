import { useEffect, useRef, useState } from "react";
import type { RbInfo } from "../rb/package";
import { decodeAudio, defaultPreviewRange, encodeAudioSet, type PreviewSegment } from "../audioEncode";
import { fmt } from "../util";
import {
  CoverPicker,
  Modal,
  PreviewRangeEditor,
  SongInfoFields,
  songInfoDraft,
  songInfoDraftToInfo,
  type SongInfoDraft,
} from "./Dialogs";

export interface NewProjectResult {
  audioBytes: Uint8Array;
  audioName: string;
  preBytes: Uint8Array;
  preview: PreviewSegment;
  info: Partial<RbInfo>;
  cover: Uint8Array | null;
}

interface AudioDraft {
  bytes: Uint8Array;
  name: string;
  buffer: AudioBuffer;
}

const STEPS = ["选择音频", "预览时段", "歌曲封面", "歌曲信息"];

export function NewProjectWizard({
  onCancel,
  onFinish,
}: {
  onCancel: () => void;
  onFinish: (result: NewProjectResult) => void;
}) {
  const [step, setStep] = useState(0);
  const [audio, setAudio] = useState<AudioDraft | null>(null);
  const [preview, setPreview] = useState<PreviewSegment | null>(null);
  const [cover, setCover] = useState<Uint8Array | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [draft, setDraft] = useState<SongInfoDraft>(() => songInfoDraft({}));
  const [decoding, setDecoding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const coverUrlRef = useRef<string | null>(null);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current);
    };
  }, []);

  const pickAudio = async (file: File) => {
    setDecoding(true);
    setError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const buffer = await decodeAudio(bytes);
      if (!(buffer.duration > 0)) throw new Error("音频长度为 0");
      if (!aliveRef.current) return;
      setAudio({ bytes, name: file.name, buffer });
      setPreview(defaultPreviewRange(buffer.duration));
      setStep(1);
    } catch (err) {
      if (aliveRef.current) setError(`无法读取音频：${(err as Error).message}`);
    } finally {
      if (aliveRef.current) setDecoding(false);
    }
  };

  const pickCover = async (file: File) => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!aliveRef.current) return;
      if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current);
      const url = URL.createObjectURL(new Blob([bytes as unknown as BlobPart]));
      coverUrlRef.current = url;
      setCover(bytes);
      setCoverUrl(url);
    } catch (err) {
      if (aliveRef.current) setError(`无法读取封面：${(err as Error).message}`);
    }
  };

  const clearCover = () => {
    if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current);
    coverUrlRef.current = null;
    setCover(null);
    setCoverUrl(null);
  };

  const finish = async () => {
    if (!audio || !preview) return;
    setBusy(true);
    setError(null);
    try {
      const encoded = await encodeAudioSet(
        { buffer: audio.buffer, bytes: audio.bytes, name: audio.name },
        preview,
      );
      if (!aliveRef.current) return;
      const info = { ...songInfoDraftToInfo(draft), bpmMin: 150, bpmMax: 150 };
      onFinish({
        audioBytes: encoded.bgm,
        audioName: "bgm.m4a",
        preBytes: encoded.pre,
        preview,
        info,
        cover,
      });
    } catch (err) {
      if (aliveRef.current) {
        setError(`音频重编码失败：${(err as Error).message}`);
        setBusy(false);
      }
    }
  };

  const close = () => {
    if (!busy) onCancel();
  };

  return (
    <Modal
      title="新建谱面"
      sub={`步骤 ${step + 1} / ${STEPS.length} · ${STEPS[step]}`}
      onClose={close}
      wide
      footer={
        <>
          <span className="dialog__note">
            {busy ? "正在重新编码音频…" : decoding ? "正在读取音频…" : "完成后保存为新的谱面工程"}
          </span>
          <button className="btn" disabled={busy} onClick={close}>
            取消
          </button>
          {step > 0 && (
            <button className="btn" disabled={busy} onClick={() => setStep((s) => s - 1)}>
              上一步
            </button>
          )}
          {step < STEPS.length - 1 ? (
            <button
              className="btn btn--primary"
              disabled={busy || decoding || (step === 0 && !audio) || (step === 1 && !preview)}
              onClick={() => setStep((s) => s + 1)}
            >
              下一步
            </button>
          ) : (
            <button
              className="btn btn--primary"
              disabled={busy || decoding || !audio || !preview}
              onClick={() => void finish()}
            >
              {busy ? "重编码中…" : "完成"}
            </button>
          )}
        </>
      }
    >
      <div className="wizard">
        <div className="wizard__steps">
          {STEPS.map((label, i) => (
            <div
              key={label}
              className={`wizard__step ${i === step ? "is-active" : ""} ${i < step ? "is-done" : ""}`}
            >
              <b>{i + 1}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>

        {step === 0 && (
          <div className="wizard__audio">
            <button
              className="btn btn--primary"
              disabled={decoding || busy}
              onClick={() => audioInputRef.current?.click()}
            >
              {audio ? "更换音频文件" : "选择音频文件"}
            </button>
            <p className="hint">可选择浏览器能解码的任意音频文件，完成后会重新编码为 m4a。</p>
            {audio && (
              <p className="wizard__file">
                {audio.name} · {fmt(audio.buffer.duration * 1000)} · {audio.buffer.sampleRate} Hz ·{" "}
                {audio.buffer.numberOfChannels} 声道
              </p>
            )}
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*,.m4a,.aac,.mp3,.wav,.flac,.ogg,.opus"
              style={{ display: "none" }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void pickAudio(f);
              }}
            />
          </div>
        )}

        {step === 1 && audio && preview && (
          <PreviewRangeEditor
            buffer={audio.buffer}
            start={preview.start}
            end={preview.end}
            onChange={setPreview}
          />
        )}

        {step === 2 && (
          <div className="wizard__cover">
            <CoverPicker preview={coverUrl} onFile={(f) => void pickCover(f)} />
            {cover && (
              <button className="btn" onClick={clearCover}>
                清除封面
              </button>
            )}
          </div>
        )}

        {step === 3 && (
          <SongInfoFields
            value={draft}
            bpmMin={150}
            bpmMax={150}
            onChange={setDraft}
          />
        )}

        {error && <p className="wizard__error">{error}</p>}
      </div>
    </Modal>
  );
}
