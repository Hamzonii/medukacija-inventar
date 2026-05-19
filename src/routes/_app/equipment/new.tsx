import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Upload, X } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CONDITION_LABEL, STATUS_LABEL } from "@/lib/labels";
import type { EquipmentCondition, EquipmentStatus } from "@/lib/labels";
import { uploadEquipmentPhotos } from "@/lib/storage";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/equipment/new")({
  component: NewEquipment,
});

function NewEquipment() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
  const [form, setForm] = useState({
    name: "",
    internal_id: "",
    serial_number: "",
    category: "",
    location: "",
    quantity: 1,
    condition: "good" as EquipmentCondition,
    status: "available" as EquipmentStatus,
    description: "",
    notes: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const images = photos.length ? await uploadEquipmentPhotos(photos) : [];
      const { data, error } = await supabase
        .from("equipment")
        .insert({ ...form, images })
        .select()
        .single();
      if (error) throw error;
      toast.success("Oprema dodana.");
      navigate({ to: "/equipment/$equipmentId", params: { equipmentId: data.id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Greška");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/equipment">
          <ArrowLeft className="w-4 h-4" /> Nazad
        </Link>
      </Button>

      <div>
        <h1 className="text-3xl font-bold">Nova oprema</h1>
        <p className="text-muted-foreground mt-1">Dodaj komad opreme u inventar.</p>
      </div>

      <form onSubmit={handleSubmit}>
        <Card className="p-6 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="name">Naziv *</Label>
            <Input
              id="name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="npr. LED ekran P3 panel"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="internal_id">Interni ID</Label>
              <Input
                id="internal_id"
                value={form.internal_id}
                onChange={(e) => setForm({ ...form, internal_id: e.target.value })}
                placeholder="LED-P3-001"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="serial">Serijski broj</Label>
              <Input
                id="serial"
                value={form.serial_number}
                onChange={(e) => setForm({ ...form, serial_number: e.target.value })}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cat">Kategorija</Label>
              <Input
                id="cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="LED, Zvuk, Rasvjeta..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="loc">Lokacija</Label>
              <Input
                id="loc"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Skladište A, Polica 3"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="qty">Količina *</Label>
              <Input
                id="qty"
                type="number"
                min={0}
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div className="space-y-2">
              <Label>Stanje</Label>
              <Select
                value={form.condition}
                onValueChange={(v) => setForm({ ...form, condition: v as EquipmentCondition })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CONDITION_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                value={form.status}
                onValueChange={(v) => setForm({ ...form, status: v as EquipmentStatus })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="desc">Opis</Label>
            <Textarea
              id="desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Napomene</Label>
            <Textarea
              id="notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>Slike</Label>
            <label className="flex items-center justify-center gap-2 border-2 border-dashed border-input rounded-lg py-6 cursor-pointer hover:bg-muted/50 transition-colors">
              <Upload className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Dodaj slike</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => setPhotos([...photos, ...Array.from(e.target.files ?? [])])}
              />
            </label>
            {photos.length > 0 && (
              <div className="grid grid-cols-4 gap-2 mt-2">
                {photos.map((f, i) => (
                  <div key={i} className="relative aspect-square">
                    <img
                      src={URL.createObjectURL(f)}
                      className="w-full h-full object-cover rounded"
                      alt=""
                    />
                    <button
                      type="button"
                      onClick={() => setPhotos(photos.filter((_, idx) => idx !== i))}
                      className="absolute top-1 right-1 w-5 h-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" type="button" asChild>
              <Link to="/equipment">Odustani</Link>
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Spremam..." : "Spremi"}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
