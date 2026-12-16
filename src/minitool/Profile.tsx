import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";

export type Profile = { name: string; photo: string };

async function portrait(file: File) {
  if (
    !/^image\/(jpeg|png|webp)$/i.test(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw new Error("Unsupported photo");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = reject;
      image.src = url;
    });
    const size = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    const ctx = canvas.getContext("2d");
    if (!ctx || !size) throw new Error("Image unavailable");
    ctx.drawImage(
      image,
      (image.naturalWidth - size) / 2,
      (image.naturalHeight - size) / 2,
      size,
      size,
      0,
      0,
      192,
      192,
    );
    return canvas.toDataURL("image/jpeg", 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ProfileEditor({
  profile,
  update,
}: {
  profile: Profile;
  update: (profile: Profile) => void;
}) {
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      // A late decode must not restore a photo after the user switched roles.
      request.current++;
    },
    [],
  );
  function clear() {
    request.current++;
    setBusy(false);
    setError(false);
    update({ name: "", photo: "" });
  }
  async function choose(file?: File) {
    if (!file) return;
    const id = ++request.current;
    setBusy(true);
    setError(false);
    try {
      const photo = await portrait(file);
      if (id === request.current) update({ name: profile.name, photo });
    } catch {
      if (id === request.current) setError(true);
    } finally {
      if (id === request.current) setBusy(false);
    }
  }
  return (
    <div className="family">
      <p id="photo-info">
        请家长选择有权使用的照片。昵称和照片仅在本次游戏中显示，不上传，关闭后清除。
      </p>
      <div className="family-row">
        <input
          type="text"
          autoComplete="off"
          spellCheck={false}
          aria-label="主角昵称"
          maxLength={6}
          disabled={busy}
          placeholder="昵称（选填）"
          value={profile.name}
          onChange={(e) => update({ ...profile, name: e.currentTarget.value })}
        />
        <input
          ref={input}
          type="file"
          hidden
          accept="image/*"
          aria-label="选择本机照片"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            void choose(file);
          }}
        />
        <button
          aria-describedby="photo-info"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <Camera size={16} />
          {busy ? "处理中" : profile.photo ? "换照片" : "选照片"}
        </button>
        <button onClick={clear}>清除</button>
      </div>
      {error && (
        <p role="alert">
          照片未更换，请选 12 MB 以内的 JPG、PNG 或 WebP 图片。
        </p>
      )}
    </div>
  );
}
