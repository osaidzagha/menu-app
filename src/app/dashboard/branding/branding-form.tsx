"use client";

import { useActionState, useState } from "react";
import { saveBranding, type BrandingState } from "./actions";
import { compressImage } from "@/lib/image";
import { FONT_KEYS, FONTS, enforceContrast, isHexColor, makeTheme, themeStyle, type FontKey } from "@/lib/branding";
import { strings } from "@/lib/strings";

const t = strings.branding;

export type BrandingValues = {
  name: string;
  logoUrl: string | null;
  coverUrl: string | null;
  brandColor: string;
  fontKey: string;
};

function FilePicker({
  name,
  label,
  current,
  preview,
  removeLabel,
  maxSide,
  round,
  onPreview,
}: {
  name: "logo" | "cover";
  label: string;
  current: string | null;
  preview: string | null;
  removeLabel: string;
  maxSide: number;
  round?: boolean;
  onPreview: (url: string | null) => void;
}) {
  const [removed, setRemoved] = useState(false);
  return (
    <div className="flex items-center gap-4">
      <label
        className={`relative flex shrink-0 cursor-pointer items-center justify-center overflow-hidden border-2 border-dashed border-zinc-300 bg-white text-center text-xs text-zinc-500 hover:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-900 ${
          round ? "h-24 w-24 rounded-full" : "h-24 w-40 rounded-xl"
        }`}
      >
        <input
          name={name}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              const small = await compressImage(file, maxSide);
              const dt = new DataTransfer();
              dt.items.add(small);
              e.target.files = dt.files;
              onPreview(URL.createObjectURL(small));
              setRemoved(false);
            } catch {}
          }}
        />
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="h-full w-full object-cover" />
        ) : (
          <span>{t.upload}</span>
        )}
      </label>
      <div className="flex flex-col gap-1">
        <span className="font-medium">{label}</span>
        {current && !removed && (
          <button
            type="button"
            className="self-start text-sm text-zinc-600 underline dark:text-zinc-400"
            onClick={() => {
              setRemoved(true);
              onPreview(null);
            }}
          >
            {removeLabel}
          </button>
        )}
        {removed && <input type="hidden" name={`remove_${name}`} value="on" />}
      </div>
    </div>
  );
}

const PRESETS = ["#1f3d2f", "#7a1f2b", "#1d3557", "#b5651d", "#2d2a26", "#0f766e", "#5a6b2d", "#5b2a4e"];

export function BrandingForm({ values }: { values: BrandingValues }) {
  const [state, action, pending] = useActionState<BrandingState, FormData>(saveBranding, undefined);
  const [color, setColor] = useState(values.brandColor);
  const [font, setFont] = useState<FontKey>((values.fontKey as FontKey) in FONTS ? (values.fontKey as FontKey) : "inter");
  const [logo, setLogo] = useState<string | null>(values.logoUrl);
  const [cover, setCover] = useState<string | null>(values.coverUrl);

  // Preview uses the same adjustment the server will apply.
  const shown = isHexColor(color) ? enforceContrast(color).color : values.brandColor;
  const theme = makeTheme(shown, font);

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <form action={action} className="flex flex-col gap-5">
        <FilePicker name="logo" label={t.logo} current={values.logoUrl} preview={logo} removeLabel={t.removeLogo} maxSide={600} round onPreview={setLogo} />
        <FilePicker name="cover" label={t.cover} current={values.coverUrl} preview={cover} removeLabel={t.removeCover} maxSide={1600} onPreview={setCover} />

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 font-medium">{t.color}</legend>
          <input type="hidden" name="brand_color" value={color} />
          <div className="flex flex-wrap items-center gap-3">
            {PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                aria-pressed={color.toLowerCase() === c}
                onClick={() => setColor(c)}
                style={{ background: c }}
                className={`h-11 w-11 rounded-full ring-offset-2 ring-offset-white dark:ring-offset-zinc-950 ${
                  color.toLowerCase() === c ? "ring-2 ring-emerald-600" : ""
                }`}
              />
            ))}
            <label className="relative flex h-11 cursor-pointer items-center gap-2 rounded-full border border-zinc-300 px-4 text-sm dark:border-zinc-700">
              {t.custom}
              <input
                type="color"
                value={isHexColor(color) ? color : "#111827"}
                onChange={(e) => setColor(e.target.value)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-medium">{t.font}</legend>
          <div className="grid grid-cols-2 gap-2">
            {FONT_KEYS.map((k) => (
              <label
                key={k}
                className={`cursor-pointer rounded-xl border p-3 text-center ${
                  font === k ? "border-emerald-600 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950" : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
                }`}
                style={{ fontFamily: FONTS[k].family }}
              >
                <input type="radio" name="font_key" value={k} checked={font === k} onChange={() => setFont(k)} className="sr-only" />
                <span className="block text-lg">Aa</span>
                <span className="text-sm">{FONTS[k].label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {state?.error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state?.saved && <p role="status" className="text-sm text-emerald-700">{state.saved}</p>}

        <button
          type="submit"
          disabled={pending}
          className="h-11 self-start rounded-lg bg-emerald-700 hover:bg-emerald-800 px-6 font-medium text-white disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
        >
          {pending ? t.saving : t.save}
        </button>
      </form>

      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">{t.preview}</h2>
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800" style={themeStyle(theme, true)}>
          <div className="relative h-28" style={{ background: cover ? undefined : "var(--brand)" }}>
            {cover && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover} alt="" className="h-full w-full object-cover" />
            )}
          </div>
          <div className="flex items-center gap-3 px-4">
            {logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="-mt-8 h-16 w-16 rounded-full border-4 border-white bg-white object-cover" />
            )}
            <div className={`py-3 text-lg font-semibold ${logo ? "" : "pt-4"}`}>{values.name}</div>
            <span className="ml-auto rounded-full px-3 py-1 text-sm font-medium" style={{ background: "var(--brand)", color: "var(--on-brand)" }}>
              Table 7
            </span>
          </div>
          <div className="p-4">
            <div className="rounded-xl border border-zinc-200 p-3">
              <div className="font-medium">{t.sampleItem}</div>
              <div className="text-sm text-zinc-600">{t.sampleDesc}</div>
              <div className="mt-1 text-sm font-medium">2.500 JOD</div>
            </div>
            <div className="mt-3 rounded-lg px-4 py-3 text-center font-medium" style={{ background: "var(--brand)", color: "var(--on-brand)" }}>
              {t.sampleButton}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
