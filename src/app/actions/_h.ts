export const s = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return v === null ? "" : String(v).trim();
};
export const so = (fd: FormData, k: string) => s(fd, k) || null;
export const n = (fd: FormData, k: string, d = 0) => {
  const v = Number(s(fd, k).replace(",", "."));
  return isNaN(v) || s(fd, k) === "" ? d : v;
};
export const d = (fd: FormData, k: string) => (s(fd, k) ? new Date(s(fd, k)) : null);
export const b = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
export const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
