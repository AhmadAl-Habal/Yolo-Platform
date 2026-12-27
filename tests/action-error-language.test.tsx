// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { LanguageProvider } from "@/components/language-provider";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { ActionError } from "@/lib/action-error";

it("keeps a failed confirmation open and shows the localized reason", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
  await act(async () => root.render(<LanguageProvider initialLocale="ar"><ConfirmAction label="تنفيذ" title="تأكيد" description="مراجعة" onConfirm={async () => { throw new ActionError("engineTimeout", "Safe diagnostic"); }}/></LanguageProvider>));
  await act(async () => element.querySelector("button")!.click());
  const buttons = [...element.querySelectorAll("button")];
  await act(async () => buttons.at(-1)!.click());
  expect(element.querySelector('[role="alertdialog"]')).not.toBeNull();
  expect(element.querySelector('[role="alert"]')?.textContent).toContain("لم يستجب محرك الذكاء الاصطناعي في الوقت المحدد");
  act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
});
