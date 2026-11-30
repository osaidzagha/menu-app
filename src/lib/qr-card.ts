"use client";

import QRCode from "qrcode";
import { strings } from "@/lib/strings";
import { onColor } from "@/lib/branding";

// A6 at 300 dpi.
export const CARD_W = 1240;
export const CARD_H = 1748;

export type CardInput = {
  restaurantName: string;
  logoUrl: string | null;
  brandColor: string;
  label: string;
  url: string;
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, startSize: number, weight = "700") {
  let size = startSize;
  do {
    ctx.font = `${weight} ${size}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
    size -= 4;
  } while (ctx.measureText(text).width > maxWidth && size > 24);
}

export async function renderCard(input: CardInput): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d")!;
  const text = onColor(input.brandColor);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Brand band with logo and name.
  const band = 400;
  ctx.fillStyle = input.brandColor;
  ctx.fillRect(0, 0, CARD_W, band);
  const logo = input.logoUrl ? await loadImage(input.logoUrl) : null;
  let textY = band / 2;
  if (logo) {
    const size = 170;
    const x = CARD_W / 2 - size / 2;
    const y = 55;
    ctx.save();
    ctx.beginPath();
    ctx.arc(CARD_W / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.clip();
    const scale = Math.max(size / logo.width, size / logo.height);
    ctx.drawImage(logo, CARD_W / 2 - (logo.width * scale) / 2, y + size / 2 - (logo.height * scale) / 2, logo.width * scale, logo.height * scale);
    ctx.restore();
    void x;
    textY = y + size + 90;
  }
  ctx.fillStyle = text;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fitText(ctx, input.restaurantName, CARD_W - 160, 96);
  ctx.fillText(input.restaurantName, CARD_W / 2, textY);

  // Call to action.
  ctx.fillStyle = "#111111";
  fitText(ctx, strings.tables.card.scan, CARD_W - 160, 110);
  ctx.fillText(strings.tables.card.scan, CARD_W / 2, band + 120);

  // QR: error correction Q, 4-module quiet zone on a white square.
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, input.url, { errorCorrectionLevel: "Q", margin: 4, width: 860, color: { dark: "#000000", light: "#ffffff" } });
  ctx.drawImage(qr, CARD_W / 2 - 430, band + 200, 860, 860);

  // Table number.
  ctx.fillStyle = input.brandColor;
  fitText(ctx, `${strings.tables.card.table} ${input.label}`, CARD_W - 160, 190, "800");
  ctx.fillText(`${strings.tables.card.table} ${input.label}`, CARD_W / 2, band + 200 + 860 + 180);

  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/png"));
}

export function download(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function downloadPng(input: CardInput) {
  download(await canvasToBlob(await renderCard(input)), `table-${input.label.replace(/[^a-z0-9]+/gi, "-")}.png`);
}

export async function downloadPdf(inputs: CardInput[], filename: string) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a6", orientation: "portrait" });
  for (const [i, input] of inputs.entries()) {
    if (i > 0) pdf.addPage("a6", "portrait");
    const canvas = await renderCard(input);
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 105, 148, undefined, "FAST");
  }
  pdf.save(filename);
}
