import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";

import { Animal, Portrait, Treat } from "../Artwork";
import {
  animals,
  initialFamily,
  type Family,
  type FamilyStore,
  type Friend,
  type Profile,
} from "./family";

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

export function FriendAvatar({ friend }: { friend: Friend }) {
  return (
    <Portrait.Provider value={friend.photo}>
      <Animal kind={friend.photo ? "personal" : friend.animal} />
    </Portrait.Provider>
  );
}

function PersonRow({
  label,
  profile,
  edit,
  choose,
}: {
  label: string;
  profile: Profile;
  edit: (p: Profile) => void;
  choose: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="family-row">
      <input
        type="text"
        autoComplete="off"
        spellCheck={false}
        aria-label={label + "昵称"}
        maxLength={6}
        placeholder={label + "昵称"}
        value={profile.name}
        onChange={(e) => edit({ ...profile, name: e.currentTarget.value })}
      />
      <input
        ref={input}
        type="file"
        hidden
        accept="image/*"
        aria-label={label === "主角" ? "选择本机照片" : "选择朋友照片"}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) choose(file);
        }}
      />
      <button
        aria-describedby="photo-info"
        onClick={() => input.current?.click()}
      >
        <Camera size={16} />
        {profile.photo ? "换照片" : "选照片"}
      </button>
      {profile.photo && (
        <button
          aria-label={"移除" + label + "照片"}
          onClick={() => edit({ ...profile, photo: "" })}
        >
          移除
        </button>
      )}
    </div>
  );
}

export default function ProfileEditor({
  family,
  update,
  store,
}: {
  family: Family;
  update: (value: Family) => void;
  store?: FamilyStore;
}) {
  const { hero, friend } = family;
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  function edit(next: Family) {
    setStatus("");
    setError("");
    update(next);
  }
  async function choose(file: File, who: "hero" | "friend") {
    setBusy(true);
    setStatus("正在处理照片…");
    setError("");
    try {
      const photo = await portrait(file);
      if (mounted.current)
        edit({ ...family, [who]: { ...family[who], photo } });
    } catch {
      setError("照片未更换，请选 12 MB 以内的 JPG、PNG 或 WebP 图片。");
    } finally {
      setBusy(false);
      setStatus("");
    }
  }
  async function persist(clear: boolean) {
    setBusy(true);
    setError("");
    setStatus(clear ? "正在清除…" : "正在保存…");
    if (clear) update(initialFamily);
    try {
      if (store) await store.write(clear ? null : family);
      setStatus(
        clear
          ? store
            ? "已清除两人资料"
            : "已清除本次设置"
          : "已保存，下次打开直接玩",
      );
    } catch {
      setStatus("");
      setError(
        clear ? "未能确认本机资料已清除，请重试。" : "未能确认保存，请重试。",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset className="family" disabled={busy}>
      <strong>我是谁？</strong>
      <PersonRow
        label="主角"
        profile={hero}
        edit={(hero) => edit({ ...family, hero })}
        choose={(file) => void choose(file, "hero")}
      />
      <strong>终点找谁？</strong>
      <div className="friends">
        {(Object.keys(animals) as Friend["animal"][]).map((animal) => (
          <button
            key={animal}
            aria-pressed={friend?.animal === animal && !friend.photo}
            onClick={() =>
              edit({
                hero,
                friend: { animal, name: friend?.name ?? "", photo: "" },
              })
            }
          >
            <Animal kind={animal} />
            {animals[animal]}
          </button>
        ))}
        <button
          aria-pressed={!friend}
          onClick={() => edit({ hero, friend: null })}
        >
          <Treat kind="personal" />
          蝴蝶
        </button>
      </div>
      {friend && (
        <>
          <p>给小动物起个朋友的小名就好，不用照片。</p>
          {friend.photo && (
            <div className="friend-preview">
              <FriendAvatar friend={friend} />
              {friend.name || "好朋友"}
            </div>
          )}
          <PersonRow
            label="朋友"
            profile={friend}
            edit={(p) => edit({ hero, friend: { ...friend, ...p } })}
            choose={(file) => void choose(file, "friend")}
          />
        </>
      )}
      <p id="photo-info">
        昵称和照片选填，请家长仅使用获授权的照片。游戏不上传资料。
        {store
          ? "点保存后，本机会记住昵称和头像。修改后请再次保存，清除会移除两人资料。"
          : "本次仅临时使用，关闭后不保留本次修改。"}
      </p>
      <div className="family-row actions">
        {store && (
          <button onClick={() => void persist(false)}>保存到本机</button>
        )}
        <button onClick={() => void persist(true)}>清除</button>
      </div>
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
