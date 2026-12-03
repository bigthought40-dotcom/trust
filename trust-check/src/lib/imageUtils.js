import { supabase } from "./supabaseClient";
export async function prepareImage(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const jpg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n);
  const webp =
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  const extension = file.name.split(".").pop().toLowerCase();
  if (
    !(
      (jpg &&
        file.type === "image/jpeg" &&
        ["jpg", "jpeg"].includes(extension)) ||
      (png && file.type === "image/png" && extension === "png") ||
      (webp && file.type === "image/webp" && extension === "webp")
    )
  )
    throw new Error("JPG, PNG, WebP 파일의 확장자·형식을 확인해 주세요.");
  if (file.size > 5 * 1024 * 1024)
    throw new Error("이미지는 한 장에 5MB 이하여야 합니다.");
  const bitmap = await createImageBitmap(file);
  try {
    const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas
      .getContext("2d")
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    // 다시 그린 픽셀만 저장하여 원본 EXIF와 파일명을 제거한다.
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.86),
    );
    if (!blob || blob.type !== "image/webp" || blob.size > 5 * 1024 * 1024)
      throw new Error("이미지 변환에 실패했습니다.");
    return blob;
  } finally {
    bitmap.close();
  }
}
export async function uploadImages(files, userId) {
  const paths = [];
  try {
    for (const file of files) {
      const blob = await prepareImage(file);
      const path = `${userId}/${crypto.randomUUID()}.webp`;
      const { error } = await supabase.storage
        .from("report-images")
        .upload(path, blob, { contentType: "image/webp", upsert: false });
      if (error) throw error;
      paths.push(path);
    }
    return paths;
  } catch (error) {
    if (paths.length) await removeImages(paths);
    throw error;
  }
}
export async function removeImages(paths) {
  if (!paths.length) return;
  const { error } = await supabase.storage.from("report-images").remove(paths);
  if (error) throw error;
}
export async function signedImages(paths) {
  if (!paths.length) return [];
  const { data, error } = await supabase.storage
    .from("report-images")
    .createSignedUrls(paths, 3600);
  if (error) throw error;
  return data.filter((d) => !d.error);
}
