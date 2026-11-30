"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { saveItem, type ItemFormState } from "./actions";
import { compressImage } from "@/lib/image";
import { strings } from "@/lib/strings";

const t = strings.menu.items;

export type ItemFormValues = {
  id?: string;
  name?: string;
  description?: string | null;
  base_price?: number | string;
  category_id?: string | null;
  is_available?: boolean;
  image_url?: string | null;
  group_ids?: string[];
};

const input =
  "h-11 w-full rounded-lg border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100";

export function ItemForm({
  item,
  categories,
  groups,
}: {
  item?: ItemFormValues;
  categories: { id: string; name: string }[];
  groups: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<ItemFormState, FormData>(saveItem, undefined);
  const [preview, setPreview] = useState<string | null>(item?.image_url ?? null);
  const [processing, setProcessing] = useState(false);

  // Replace the chosen file with a resized copy before it is submitted.
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    try {
      const small = await compressImage(file);
      const dt = new DataTransfer();
      dt.items.add(small);
      e.target.files = dt.files;
      setPreview(URL.createObjectURL(small));
    } catch {
      // Keep the original; the server validates type and size.
    } finally {
      setProcessing(false);
    }
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      {item?.id && <input type="hidden" name="id" value={item.id} />}

      <label className="flex flex-col gap-1 text-sm font-medium">
        {t.name}
        <input name="name" required maxLength={120} defaultValue={item?.name ?? ""} className={input} />
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        {t.description}
        <textarea
          name="description"
          maxLength={1000}
          rows={3}
          defaultValue={item?.description ?? ""}
          className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-base outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100"
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t.price}
          <input
            name="price"
            required
            inputMode="decimal"
            placeholder="0.000"
            defaultValue={item?.base_price !== undefined ? Number(item.base_price).toFixed(3) : ""}
            className={input}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t.category}
          <select name="category_id" defaultValue={item?.category_id ?? ""} className={input}>
            <option value="">{t.noCategory}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t.photo}</span>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="h-32 w-32 rounded-lg object-cover" />
        )}
        <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={onFile} className="text-sm" />
        <span className="text-xs text-zinc-600 dark:text-zinc-400">{t.photoHint}</span>
        {item?.image_url && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="remove_photo" /> {t.removePhoto}
          </label>
        )}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">{strings.menu.options.attach}</legend>
        {groups.length === 0 ? (
          <span className="text-sm text-zinc-600 dark:text-zinc-400">{strings.menu.options.attachNone}</span>
        ) : (
          <>
            <span className="text-xs text-zinc-600 dark:text-zinc-400">{strings.menu.options.attachHint}</span>
            {groups.map((g) => (
              <label key={g.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="group_ids"
                  value={g.id}
                  defaultChecked={item?.group_ids?.includes(g.id)}
                  className="h-4 w-4"
                />
                {g.name}
              </label>
            ))}
          </>
        )}
      </fieldset>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="is_available" defaultChecked={item?.is_available ?? true} className="h-4 w-4" />
        {t.available}
      </label>

      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending || processing}
          className="h-11 rounded-lg bg-zinc-900 px-5 font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {pending ? t.saving : t.save}
        </button>
        <Link href="/dashboard/menu/items" className="text-sm underline">
          {t.back}
        </Link>
      </div>
    </form>
  );
}
