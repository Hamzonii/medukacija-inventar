import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Upload, X, Check, Calendar, User, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  CONDITION_LABEL,
  RENTAL_STATUS_LABEL,
  rentalStatusColor,
} from "@/lib/labels";
import type { EquipmentCondition } from "@/lib/labels";
import { format, parseISO, isAfter } from "date-fns";
import { uploadEquipmentPhotos } from "@/lib/storage";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/rentals/$rentalId")({
  component: RentalDetail,
});

function RentalDetail() {
  const { rentalId } = Route.useParams();
  const qc = useQueryClient();

  const { data: rental, isLoading } = useQuery({
    queryKey: ["rental", rentalId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rentals")
        .select(
          "*, clients(*), rental_items(*, equipment(id, name, internal_id, status))",
        )
        .eq("id", rentalId)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const [returnItem, setReturnItem] = useState<{
    id: string;
    name: string;
    equipment_id: string;
  } | null>(null);

  if (isLoading) return <div className="text-muted-foreground">Učitavanje...</div>;
  if (!rental) return <div>Nije pronađeno</div>;

  const today = new Date();
  const overdue =
    rental.status !== "returned" && isAfter(today, parseISO(rental.expected_return_date));
  const displayStatus = overdue && rental.status === "active" ? "overdue" : rental.status;

  const totalItems = rental.rental_items?.length ?? 0;
  const returnedItems = rental.rental_items?.filter((i) => i.returned).length ?? 0;
  const allReturned = totalItems > 0 && returnedItems === totalItems;

  async function markRentalReturned() {
    await supabase
      .from("rentals")
      .update({ status: "returned", actual_return_date: format(new Date(), "yyyy-MM-dd") })
      .eq("id", rentalId);
    toast.success("Rental zatvoren.");
    qc.invalidateQueries({ queryKey: ["rental", rentalId] });
    qc.invalidateQueries({ queryKey: ["rentals"] });
  }

  return (
    <div className="max-w-4xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/rentals">
          <ArrowLeft className="w-4 h-4" /> Nazad
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold font-mono">{rental.rental_number}</h1>
            <Badge variant="outline" className={rentalStatusColor(displayStatus)}>
              {RENTAL_STATUS_LABEL[displayStatus]}
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1">{rental.clients?.company_name}</p>
        </div>
        {allReturned && rental.status !== "returned" && (
          <Button onClick={markRentalReturned}>
            <Check className="w-4 h-4" /> Zatvori rental
          </Button>
        )}
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <InfoCard
          icon={User}
          label="Klijent"
          value={rental.clients?.company_name ?? "—"}
          sub={rental.clients?.phone || rental.clients?.contact_person || undefined}
        />
        <InfoCard
          icon={Calendar}
          label="Izdato"
          value={format(parseISO(rental.checkout_date), "dd.MM.yyyy")}
        />
        <InfoCard
          icon={Calendar}
          label={rental.actual_return_date ? "Vraćeno" : "Planirani povrat"}
          value={
            rental.actual_return_date
              ? format(parseISO(rental.actual_return_date), "dd.MM.yyyy")
              : format(parseISO(rental.expected_return_date), "dd.MM.yyyy")
          }
          sub={overdue && !rental.actual_return_date ? "Kasni!" : undefined}
          danger={overdue && !rental.actual_return_date}
        />
      </div>

      {rental.notes && (
        <Card className="p-5">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground mb-2">
            <FileText className="w-3 h-3" /> Napomene
          </div>
          <div className="text-sm whitespace-pre-wrap">{rental.notes}</div>
        </Card>
      )}

      <div>
        <h2 className="text-xl font-bold mb-3">
          Stavke{" "}
          <span className="text-sm text-muted-foreground font-normal">
            ({returnedItems}/{totalItems} vraćeno)
          </span>
        </h2>
        <div className="space-y-3">
          {rental.rental_items?.map((it) => (
            <Card key={it.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <Link
                    to="/equipment/$equipmentId"
                    params={{ equipmentId: it.equipment_id }}
                    className="font-medium hover:text-primary"
                  >
                    {it.equipment?.name}{" "}
                    {it.equipment?.internal_id && (
                      <span className="text-xs text-muted-foreground font-mono">
                        {it.equipment.internal_id}
                      </span>
                    )}
                  </Link>
                  <div className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    <span>Kol: {it.quantity}</span>
                    <span>Izdato u stanju: {CONDITION_LABEL[it.condition_out]}</span>
                    {it.returned && it.condition_in && (
                      <span>Vraćeno u stanju: {CONDITION_LABEL[it.condition_in]}</span>
                    )}
                  </div>
                  {it.notes_out && (
                    <div className="text-xs text-muted-foreground mt-1 italic">
                      Pri izdavanju: "{it.notes_out}"
                    </div>
                  )}
                  {it.notes_in && (
                    <div className="text-xs text-muted-foreground mt-1 italic">
                      Pri povratu: "{it.notes_in}"
                    </div>
                  )}
                  {(it.damaged || it.missing) && (
                    <div className="flex gap-1 mt-2">
                      {it.damaged && <Badge variant="destructive">Oštećeno</Badge>}
                      {it.missing && <Badge variant="destructive">Nedostaje</Badge>}
                    </div>
                  )}
                </div>
                {it.returned ? (
                  <Badge variant="outline" className="bg-success/15 text-success border-success/30">
                    <Check className="w-3 h-3" /> Vraćeno
                  </Badge>
                ) : (
                  <Button
                    size="sm"
                    onClick={() =>
                      setReturnItem({
                        id: it.id,
                        name: it.equipment?.name ?? "",
                        equipment_id: it.equipment_id,
                      })
                    }
                  >
                    Vrati stavku
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      </div>

      <CheckInDialog
        item={returnItem}
        rentalId={rentalId}
        onClose={() => setReturnItem(null)}
      />
    </div>
  );
}

function InfoCard({
  icon: Icon,
  label,
  value,
  sub,
  danger,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub?: string;
  danger?: boolean;
}) {
  return (
    <Card className="p-4 flex items-start gap-3">
      <Icon className="w-4 h-4 text-muted-foreground mt-0.5" />
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground uppercase tracking-wide">{label}</div>
        <div className="font-medium mt-0.5 truncate">{value}</div>
        {sub && (
          <div className={`text-xs mt-0.5 ${danger ? "text-destructive font-medium" : "text-muted-foreground"}`}>
            {sub}
          </div>
        )}
      </div>
    </Card>
  );
}

function CheckInDialog({
  item,
  rentalId,
  onClose,
}: {
  item: { id: string; name: string; equipment_id: string } | null;
  rentalId: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [conditionIn, setConditionIn] = useState<EquipmentCondition>("good");
  const [damaged, setDamaged] = useState(false);
  const [missing, setMissing] = useState(false);
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

  if (!item) return null;

  async function handleSubmit() {
    if (!item) return;
    setBusy(true);
    try {
      const images_in = photos.length ? await uploadEquipmentPhotos(photos) : [];
      const { error } = await supabase
        .from("rental_items")
        .update({
          returned: true,
          returned_at: new Date().toISOString(),
          condition_in: conditionIn,
          damaged,
          missing,
          notes_in: notes || null,
          images_in,
        })
        .eq("id", item.id);
      if (error) throw error;

      // update equipment status based on return
      const newStatus = damaged ? "damaged" : conditionIn === "service" ? "service" : "available";
      await supabase
        .from("equipment")
        .update({ status: newStatus, condition: conditionIn })
        .eq("id", item.equipment_id);

      // check if all items returned to update rental
      const { data: items } = await supabase
        .from("rental_items")
        .select("returned")
        .eq("rental_id", rentalId);
      const allReturned = items?.every((i) => i.returned);
      if (allReturned) {
        await supabase
          .from("rentals")
          .update({ status: "returned", actual_return_date: format(new Date(), "yyyy-MM-dd") })
          .eq("id", rentalId);
      } else {
        await supabase.from("rentals").update({ status: "partial" }).eq("id", rentalId);
      }

      toast.success("Stavka vraćena.");
      qc.invalidateQueries({ queryKey: ["rental", rentalId] });
      qc.invalidateQueries({ queryKey: ["rentals"] });
      qc.invalidateQueries({ queryKey: ["equipment"] });
      onClose();
      // reset
      setConditionIn("good");
      setDamaged(false);
      setMissing(false);
      setNotes("");
      setPhotos([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Greška");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Povrat: {item.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Stanje pri povratu</Label>
            <Select value={conditionIn} onValueChange={(v) => setConditionIn(v as EquipmentCondition)}>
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

          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox checked={damaged} onCheckedChange={(v) => setDamaged(!!v)} />
              Oštećeno
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox checked={missing} onCheckedChange={(v) => setMissing(!!v)} />
              Nešto nedostaje
            </label>
          </div>

          <div>
            <Label>Napomena</Label>
            <Textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="npr. 'Vraćen bez jednog kabla', 'ogrebotina na ekranu'..."
            />
          </div>

          <div>
            <Label>Slike pri povratu</Label>
            <label className="flex items-center justify-center gap-2 border-2 border-dashed border-input rounded-lg py-4 cursor-pointer hover:bg-muted/50 mt-2">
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
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Odustani
          </Button>
          <Button onClick={handleSubmit} disabled={busy}>
            {busy ? "Spremam..." : "Potvrdi povrat"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
