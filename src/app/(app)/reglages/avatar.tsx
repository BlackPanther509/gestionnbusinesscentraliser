"use client";
/* eslint-disable @next/next/no-img-element -- aperçu d'une image locale */
import { useRef, useState } from "react";

/** Choix de la photo : redimensionnée à 256 px dans le navigateur avant l'envoi (léger et rapide). */
export function AvatarUpload({ current, name }: { current?: string | null; name: string }) {
  const [preview, setPreview] = useState<string | null>(current ?? null);
  const [value, setValue] = useState("");
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const onFile = (f?: File) => {
    setErr("");
    if (!f) return;
    if (!f.type.startsWith("image/")) return setErr("Choisis une image (JPG, PNG…)");
    const img = new Image();
    img.onload = () => {
      const size = 256, c = document.createElement("canvas");
      c.width = size; c.height = size;
      const s = Math.min(img.width, img.height);
      c.getContext("2d")!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      const url = c.toDataURL("image/jpeg", 0.85);
      setPreview(url); setValue(url); URL.revokeObjectURL(img.src);
    };
    img.onerror = () => setErr("Image illisible");
    img.src = URL.createObjectURL(f);
  };
  return (
    <div className="flex items-center gap-4">
      {preview ? <img src={preview} alt="" className="h-20 w-20 rounded-full object-cover" /> : <span className="av av--lg av--t3 !h-20 !w-20 !text-2xl">{name.slice(0, 2).toUpperCase()}</span>}
      <div className="grid gap-2">
        <input type="hidden" name="avatar" value={value} />
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <div className="flex gap-2">
          <button type="button" className="btn-ghost btn-sm" onClick={() => input.current?.click()}>{preview ? "Changer la photo" : "Ajouter ma photo"}</button>
          {preview && <button type="button" className="btn-danger" onClick={() => { setPreview(null); setValue("__remove"); }}>Retirer</button>}
        </div>
        {err && <span className="text-xs text-red-600">{err}</span>}
        <span className="text-xs text-muted">Pense à enregistrer après avoir choisi la photo.</span>
      </div>
    </div>
  );
}
