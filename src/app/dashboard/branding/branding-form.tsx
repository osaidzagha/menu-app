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
  removeLabel,
  maxSide,
  onPreview,
}: {
  name: "logo" | "cover";
  label: string;
  current: string | null;
  removeLabel: string;
  maxSide: number;
  onPreview: (url: string | null) => void;
}) {
  const [removed, setRemoved] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{label}</span>
      <input
        name={name}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="text-sm"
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
      {current && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name={`remove_${name}`}
            checked={removed}
            onChange={(e) => {
              setRemoved(e.target.checked);
              onPreview(e.target.checked ? null : current);
            }}
          />
          {removeLabel}
        </label>
      )}
    </div>
  );
}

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
        <FilePicker name="logo" label={t.logo} current={values.logoUrl} removeLabel={t.removeLogo} maxSide={600} onPreview={setLogo} />
        <FilePicker name="cover" label={t.cover} current={values.coverUrl} removeLabel={t.removeCover} maxSide={1600} onPreview={setCover} />

        <div className="flex flex-col gap-2">
          <label htmlFor="brand_color" className="text-sm font-medium">{t.color}</label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              aria-label={t.color}
              value={isHexColor(color) ? color : "#111827"}
              onChange={(e) => setColor(e.target.value)}
              className="h-11 w-14 cursor-pointer rounded-lg border border-zinc-300 bg-transparent p-1 dark:border-zinc-700"
            />
            <input
              id="brand_color"
              name="brand_color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              maxLength={7}
              className="h-11 w-32 rounded-lg border border-zinc-300 bg-transparent px-3 font-mono text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500"
            />
          </div>
          <span className="text-xs text-zinc-600 dark:text-zinc-400">{t.colorHint}</span>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">{t.font}</legend>
          <div className="grid grid-cols-2 gap-2">
            {FONT_KEYS.map((k) => (
              <label
                key={k}
                className={`cursor-pointer rounded-lg border p-3 text-center ${
                  font === k ? "border-zinc-900 dark:border-zinc-100" : "border-zinc-300 dark:border-zinc-700"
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
