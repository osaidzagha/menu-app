/** Money is handled in fils (1 JOD = 1000 fils) to avoid float errors. */
export const toFils = (v: number | string) => Math.round(Number(v) * 1000);
export const formatFils = (f: number) => `${(f / 1000).toFixed(3)} JOD`;
