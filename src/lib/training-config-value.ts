import { translate, type Locale, type MessageKey } from "@/lib/i18n";

const values: Record<string, MessageKey> = {
  "init_mode:pretrained": "uiOfficialPretrainedWeights", "init_mode:custom": "uiFineTuneTrustedCustomModel", "init_mode:scratch": "uiTrainFromScratch", "init_mode:resume": "uiResumeInterruptedRun", "optimizer:auto": "trainingAutomatic", "cache:none": "uiNone", "cache:disk": "uiDisk", "amp:true": "trainingEnabled", "amp:false": "trainingDisabled", "deterministic:true": "trainingEnabled", "deterministic:false": "trainingDisabled",
};
/** Translate only documented machine values; retain all other recorded or user-provided values. */
export function trainingConfigValue(locale: Locale, key: string, value: string | number | boolean): string {
  const original = String(value);
  const combined = `${key}:${original}`;
  return Object.hasOwn(values, combined) ? translate(locale, values[combined]) : original;
}
