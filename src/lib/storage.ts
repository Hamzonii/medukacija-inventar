import { supabase } from "@/integrations/supabase/client";

export async function uploadEquipmentPhotos(files: File[]): Promise<string[]> {
  const urls: string[] = [];
  for (const file of files) {
    const ext = file.name.split(".").pop() ?? "jpg";
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from("equipment-photos")
      .upload(path, file, { upsert: false });
    if (error) throw error;
    const { data } = supabase.storage.from("equipment-photos").getPublicUrl(path);
    urls.push(data.publicUrl);
  }
  return urls;
}
