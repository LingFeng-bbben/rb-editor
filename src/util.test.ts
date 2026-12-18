import { describe, expect, it } from "vitest";
import { isEditableTarget, isNonTextControl } from "./util";

const target = (tagName: string, extra: Record<string, unknown> = {}) =>
  ({ tagName, ...extra }) as unknown as EventTarget;

describe("isEditableTarget", () => {
  it("文本输入框 / 文本域 / contenteditable 需要让出快捷键", () => {
    expect(isEditableTarget(target("INPUT", { type: "text" }))).toBe(true);
    expect(isEditableTarget(target("INPUT", { type: "number" }))).toBe(true);
    expect(isEditableTarget(target("INPUT"))).toBe(true);
    expect(isEditableTarget(target("TEXTAREA"))).toBe(true);
    expect(isEditableTarget(target("DIV", { isContentEditable: true }))).toBe(true);
  });

  it("滑块 / 复选框 / 下拉框 / 按钮不应让出空格播放", () => {
    expect(isEditableTarget(target("INPUT", { type: "range" }))).toBe(false);
    expect(isEditableTarget(target("INPUT", { type: "checkbox" }))).toBe(false);
    expect(isEditableTarget(target("INPUT", { type: "radio" }))).toBe(false);
    expect(isEditableTarget(target("SELECT"))).toBe(false);
    expect(isEditableTarget(target("BUTTON"))).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });
});

describe("isNonTextControl", () => {
  it("识别长条 / 选择框等控件，但不影响文本输入", () => {
    expect(isNonTextControl(target("INPUT", { type: "range" }))).toBe(true);
    expect(isNonTextControl(target("INPUT", { type: "checkbox" }))).toBe(true);
    expect(isNonTextControl(target("INPUT", { type: "radio" }))).toBe(true);
    expect(isNonTextControl(target("SELECT"))).toBe(true);
    expect(isNonTextControl(target("INPUT", { type: "file" }))).toBe(true);
    expect(isNonTextControl(target("INPUT", { type: "text" }))).toBe(false);
    expect(isNonTextControl(target("TEXTAREA"))).toBe(false);
    expect(isNonTextControl(target("DIV", { isContentEditable: true }))).toBe(false);
    expect(isNonTextControl(target("BUTTON"))).toBe(false);
  });
});
