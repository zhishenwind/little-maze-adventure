export type Profile = { name: string; photo: string };
export const animals = { bear: "小熊", cat: "小猫", bunny: "小兔" };
export type Friend = Profile & { animal: keyof typeof animals };
export type Family = { hero: Profile; friend: Friend | null };
export const initialFamily: Family = {
  hero: { name: "", photo: "" },
  friend: { animal: "bear", name: "", photo: "" },
};
export type FamilyStore = {
  saved?: Family;
  write: (family: Family | null) => Promise<void>;
};

function valid(p: Profile) {
  return (
    p &&
    typeof p.name === "string" &&
    p.name.length <= 6 &&
    typeof p.photo === "string" &&
    p.photo.length < 200000 &&
    (!p.photo ||
      /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(p.photo))
  );
}

export function readFamily(data: string | null) {
  if (!data) return;
  const family: Family = JSON.parse(data);
  if (
    !valid(family.hero) ||
    (family.friend !== null &&
      (!valid(family.friend) ||
        !Object.prototype.hasOwnProperty.call(animals, family.friend.animal)))
  )
    throw new Error("Invalid family");
  return family;
}
