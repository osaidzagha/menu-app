"use client";

import { useActionState, useEffect, useState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { downloadPdf, downloadPng, type CardInput } from "@/lib/qr-card";
import { strings } from "@/lib/strings";
import { deleteTable, regenerateToken, renameTable, setTableActive, type TableFormState } from "./actions";

const t = strings.tables;
const smallButton = "rounded-md border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-40 dark:border-zinc-700";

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
        className="h-10 w-24 rounded-lg border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500"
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
        <p className="text-zinc-600 dark:text-zinc-400">{t.empty}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {tables.map((table) => (
            <li key={table.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <RenameForm table={table} />
                {!table.is_active && (
                  <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs dark:bg-zinc-800">{t.disabled}</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={smallButton} disabled={!origin} onClick={() => void downloadPng(card(table))}>
                  {t.png}
                </button>
                <button
                  type="button"
                  className={smallButton}
                  disabled={!origin}
                  onClick={() => void downloadPdf([card(table)], `table-${table.label}.pdf`)}
                >
                  {t.pdf}
                </button>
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
                  <ConfirmButton message={t.confirmDelete(table.label)} className={smallButton}>{t.delete}</ConfirmButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
