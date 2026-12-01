"use client";

import { useActionState, useEffect, useState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { downloadPdf, downloadPng, type CardInput } from "@/lib/qr-card";
import { strings } from "@/lib/strings";
import { deleteTable, regenerateToken, renameTable, setTableActive, type TableFormState } from "./actions";

const t = strings.tables;
const smallButton = "min-h-10 rounded-lg border border-zinc-300 px-3.5 py-2 text-sm disabled:opacity-40 dark:border-zinc-700";
const bigButton = "h-11 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-medium hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700";

/** Small live preview of the table's QR code. */
function QrThumb({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    import("qrcode").then((q) =>
      q.toDataURL(url, { margin: 1, width: 160, errorCorrectionLevel: "Q" }).then((d) => alive && setSrc(d)),
    );
    return () => {
      alive = false;
    };
  }, [url]);
  return (
    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-white p-1 dark:border-zinc-700">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className="h-full w-full" /> : null}
    </div>
  );
}

export type TableRowData = { id: string; label: string; token: string; is_active: boolean };
export type Branding = { slug: string; name: string; logoUrl: string | null; brandColor: string };

function RenameForm({ table }: { table: TableRowData }) {
  const [state, action] = useActionState<TableFormState, FormData>(renameTable, undefined);
  return (
    <form action={action} className="flex min-w-0 items-center gap-2">
      <input type="hidden" name="id" value={table.id} />
      <input
        name="label"
        required
        maxLength={20}
        defaultValue={table.label}
        aria-label={t.label}
        className="h-11 w-full min-w-0 rounded-lg border border-zinc-300 bg-transparent px-3 text-lg font-semibold outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500"
      />
      <button type="submit" className={smallButton}>{t.save}</button>
      {state?.error && <span role="alert" className="text-sm text-red-600">{state.error}</span>}
    </form>
  );
}

export function TableList({ tables, branding }: { tables: TableRowData[]; branding: Branding }) {
  const [origin, setOrigin] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // The address customers will scan depends on where the owner opens this page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOrigin(window.location.origin);
  }, []);

  const card = (table: TableRowData): CardInput => ({
    restaurantName: branding.name,
    logoUrl: branding.logoUrl,
    brandColor: branding.brandColor,
    label: table.label,
    url: `${origin}/r/${branding.slug}/${table.token}`,
  });

  const isLocal = origin !== "" && /localhost|127\.0\.0\.1|\[::1\]/.test(origin);

  return (
    <div className="flex flex-col gap-4">
      {isLocal && (
        <p role="alert" className="rounded-lg bg-amber-100 p-3 text-sm text-amber-900">{t.localWarning}</p>
      )}
      {tables.length > 0 && (
        <button
          type="button"
          disabled={busy || !origin}
          className="h-11 self-start rounded-lg bg-emerald-700 hover:bg-emerald-800 px-5 font-medium text-white disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
          onClick={async () => {
            setBusy(true);
            try {
              await downloadPdf(tables.filter((x) => x.is_active).map(card), `${branding.slug}-qr-cards.pdf`);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? t.preparing : t.downloadAll}
        </button>
      )}
      {tables.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          {t.empty}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tables.map((table) => (
            <li
              key={table.id}
              className={`flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 ${table.is_active ? "" : "opacity-60"}`}
            >
              <div className="flex items-start gap-4">
                <QrThumb url={origin ? `${origin}/r/${branding.slug}/${table.token}` : ""} />
                <div className="min-w-0 flex-1">
                  <RenameForm table={table} />
                  {!table.is_active && (
                    <span className="mt-2 inline-block rounded-full bg-zinc-200 px-2 py-0.5 text-xs dark:bg-zinc-800">{t.disabled}</span>
                  )}
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" className={`${bigButton} flex-1`} disabled={!origin} onClick={() => void downloadPng(card(table))}>
                  {t.png}
                </button>
                <button
                  type="button"
                  className={`${bigButton} flex-1`}
                  disabled={!origin}
                  onClick={() => void downloadPdf([card(table)], `table-${table.label}.pdf`)}
                >
                  {t.pdf}
                </button>
              </div>
              <details className="group">
                <summary className="cursor-pointer list-none text-sm text-zinc-600 select-none dark:text-zinc-400">
                  <span className="underline">{t.more}</span>
                </summary>
                <div className="mt-3 flex flex-wrap gap-2">
                  <form action={setTableActive}>
                    <input type="hidden" name="id" value={table.id} />
                    <input type="hidden" name="active" value={String(!table.is_active)} />
                    <button type="submit" className={smallButton}>{table.is_active ? t.disable : t.enable}</button>
                  </form>
                  <form action={regenerateToken}>
                    <input type="hidden" name="id" value={table.id} />
                    <ConfirmButton message={t.confirmRegenerate(table.label)} className={smallButton}>{t.regenerate}</ConfirmButton>
                  </form>
                  <form action={deleteTable}>
                    <input type="hidden" name="id" value={table.id} />
                    <ConfirmButton message={t.confirmDelete(table.label)} className={`${smallButton} text-red-700 dark:text-red-400`}>{t.delete}</ConfirmButton>
                  </form>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
