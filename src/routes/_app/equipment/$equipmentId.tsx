import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Package, Trash2, History } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CONDITION_LABEL, STATUS_LABEL, statusColor } from "@/lib/labels";
import { format, parseISO } from "date-fns";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/equipment/$equipmentId")({
  component: EquipmentDetail,
});

function EquipmentDetail() {
  const { equipmentId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { isAdmin } = useAuth();

  const { data: eq, isLoading } = useQuery({
    queryKey: ["equipment", equipmentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("equipment")
        .select("*")
        .eq("id", equipmentId)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const { data: history } = useQuery({
    queryKey: ["equipment-history", equipmentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rental_items")
        .select(
          "id, quantity, condition_out, condition_in, returned, returned_at, notes_in, damaged, missing, rental:rentals(id, rental_number, checkout_date, expected_return_date, actual_return_date, client:clients(company_name))",
        )
        .eq("equipment_id", equipmentId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  async function handleDelete() {
    if (!confirm("Sigurno obrisati ovu opremu?")) return;
    const { error } = await supabase.from("equipment").delete().eq("id", equipmentId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Obrisano");
    qc.invalidateQueries({ queryKey: ["equipment"] });
    navigate({ to: "/equipment" });
  }

  if (isLoading) return <div className="text-muted-foreground">Učitavanje...</div>;
  if (!eq) return <div>Nije pronađeno</div>;

  return (
    <div className="space-y-6 max-w-5xl">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/equipment">
          <ArrowLeft className="w-4 h-4" /> Nazad
        </Link>
      </Button>

      <div className="grid lg:grid-cols-2 gap-6">
        <div>
          {eq.images?.length ? (
            <div className="space-y-2">
              <img
                src={eq.images[0]}
                alt={eq.name}
                className="w-full aspect-video object-cover rounded-lg"
              />
              {eq.images.length > 1 && (
                <div className="grid grid-cols-4 gap-2">
                  {eq.images.slice(1).map((url, i) => (
                    <img key={i} src={url} className="aspect-square object-cover rounded" alt="" />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="aspect-video bg-muted rounded-lg flex items-center justify-center">
              <Package className="w-16 h-16 text-muted-foreground/40" />
            </div>
          )}
        </div>

        <div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <Badge variant="outline" className={statusColor(eq.status)}>
                {STATUS_LABEL[eq.status]}
              </Badge>
              <h1 className="text-3xl font-bold mt-2">{eq.name}</h1>
              {eq.internal_id && (
                <div className="text-sm text-muted-foreground mt-1 font-mono">{eq.internal_id}</div>
              )}
            </div>
            {isAdmin && (
              <Button variant="ghost" size="icon" onClick={handleDelete}>
                <Trash2 className="w-4 h-4 text-destructive" />
              </Button>
            )}
          </div>

          <Card className="mt-6 p-5 grid grid-cols-2 gap-4 text-sm">
            <InfoRow label="Stanje" value={CONDITION_LABEL[eq.condition]} />
            <InfoRow label="Količina" value={String(eq.quantity)} />
            <InfoRow label="Kategorija" value={eq.category || "—"} />
            <InfoRow label="Lokacija" value={eq.location || "—"} />
            <InfoRow label="Serijski broj" value={eq.serial_number || "—"} />
            <InfoRow label="Dodano" value={format(parseISO(eq.created_at), "dd.MM.yyyy")} />
          </Card>

          {eq.description && (
            <Card className="mt-4 p-5">
              <div className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Opis</div>
              <div className="text-sm whitespace-pre-wrap">{eq.description}</div>
            </Card>
          )}

          {eq.notes && (
            <Card className="mt-4 p-5">
              <div className="text-xs text-muted-foreground uppercase tracking-wide mb-2">
                Napomene
              </div>
              <div className="text-sm whitespace-pre-wrap">{eq.notes}</div>
            </Card>
          )}
        </div>
      </div>

      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <History className="w-5 h-5" />
          <h2 className="text-xl font-bold">Historija rentanja</h2>
        </div>
        {!history?.length ? (
          <div className="text-sm text-muted-foreground py-6 text-center">
            Još nije rentano.
          </div>
        ) : (
          <div className="space-y-3">
            {history.map((h) => (
              <Link
                key={h.id}
                to="/rentals/$rentalId"
                params={{ rentalId: h.rental?.id ?? "" }}
                className="block p-4 rounded-lg border border-border hover:bg-muted/50 transition-colors"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-medium">
                      {h.rental?.client?.company_name ?? "—"}{" "}
                      <span className="text-xs text-muted-foreground font-mono">
                        {h.rental?.rental_number}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {h.rental && format(parseISO(h.rental.checkout_date), "dd.MM.yyyy")} →{" "}
                      {h.rental?.actual_return_date
                        ? format(parseISO(h.rental.actual_return_date), "dd.MM.yyyy")
                        : h.rental && format(parseISO(h.rental.expected_return_date), "dd.MM.yyyy")}
                      {" · Kol: "}
                      {h.quantity}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {h.damaged && <Badge variant="destructive">Oštećeno</Badge>}
                    {h.missing && <Badge variant="destructive">Nedostaje</Badge>}
                    {h.returned ? (
                      <Badge variant="outline" className="bg-success/15 text-success border-success/30">
                        Vraćeno · {h.condition_in ? CONDITION_LABEL[h.condition_in] : "—"}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-info/15 text-info border-info/30">
                        Izdato
                      </Badge>
                    )}
                  </div>
                </div>
                {h.notes_in && (
                  <div className="text-xs text-muted-foreground mt-2 italic">"{h.notes_in}"</div>
                )}
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground uppercase tracking-wide">{label}</div>
      <div className="font-medium mt-0.5">{value}</div>
    </div>
  );
}
