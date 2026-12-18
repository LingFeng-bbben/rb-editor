/** 通用小工具（都是纯函数） */

/** 毫秒 → mm:ss.mmm */
export function fmt(ms: number): string {
  const safe = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const m = Math.floor(safe / 60000);
  const s = Math.floor((safe % 60000) / 1000);
  const f = Math.floor(safe % 1000);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(f).padStart(3, "0")}`;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function bytesToBlob(bytes: Uint8Array, type = "application/octet-stream"): Blob {
  return new Blob([bytes as unknown as BlobPart], { type });
}

/** 触发浏览器下载 */
export function downloadBytes(bytes: Uint8Array, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(bytesToBlob(bytes));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

function isNonTextInputType(type: string | undefined): boolean {
  return NON_TEXT_INPUT_TYPES.has((type || "text").toLowerCase());
}

/** 滑块 / 选择框 / 下拉框 / 文件选择等不接收文本输入的表单控件 */
export function isNonTextControl(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== "string") return false;
  const tag = el.tagName.toLowerCase();
  if (tag === "select") return true;
  if (tag !== "input") return false;
  return isNonTextInputType((el as HTMLInputElement).type);
}

/** 焦点在输入控件里时，全局快捷键要让路 */
export function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== "string") return false;
  const tag = el.tagName.toLowerCase();
  if (tag === "textarea" || el.isContentEditable) return true;
  if (tag !== "input") return false;
  return !isNonTextInputType((el as HTMLInputElement).type);
}
