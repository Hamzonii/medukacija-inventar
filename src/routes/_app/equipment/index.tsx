import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Package } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL, CONDITION_LABEL, statusColor } from "@/lib/labels";

export const Route = createFileRoute("/_app/equipment/")({
  component: EquipmentList,
});

function EquipmentList() {
  const [search, setSearch] = useState("");
  const { data: equipment, isLoading } = useQuery({
    queryKey: ["equipment"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("equipment")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const filtered = equipment?.filter(
    (e) =>
      !search ||
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.internal_id?.toLowerCase().includes(search.toLowerCase()) ||
      e.category?.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Oprema</h1>
          <p className="text-muted-foreground mt-1">{equipment?.length ?? 0} stavki ukupno</p>
        </div>
        <Button asChild>
          <Link to="/equipment/new">
            <Plus className="w-4 h-4" /> Nova oprema
          </Link>
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Pretraži po nazivu, ID, kategoriji..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="text-center text-muted-foreground py-12">Učitavanje...</div>
      ) : !filtered?.length ? (
        <Card className="p-12 text-center">
          <Package className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <h3 className="font-semibold">Nema opreme</h3>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            Dodajte prvi komad opreme za početak.
          </p>
          <Button asChild>
            <Link to="/equipment/new">
              <Plus className="w-4 h-4" /> Dodaj opremu
            </Link>
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((e) => (
            <Link
              key={e.id}
              to="/equipment/$equipmentId"
              params={{ equipmentId: e.id }}
              className="group"
            >
              <Card className="overflow-hidden hover:shadow-lg transition-shadow h-full">
                <div className="aspect-video bg-muted relative overflow-hidden">
                  {e.images?.[0] ? (
                    <img
                      src={e.images[0]}
                      alt={e.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                      <Package className="w-10 h-10" />
                    </div>
                  )}
                  <Badge
                    variant="outline"
                    className={`absolute top-2 right-2 backdrop-blur bg-background/80 ${statusColor(e.status)}`}
                  >
                    {STATUS_LABEL[e.status]}
                  </Badge>
                </div>
                <div className="p-4">
                  <div className="font-semibold truncate">{e.name}</div>
                  <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                    {e.internal_id && <span className="font-mono">{e.internal_id}</span>}
                    {e.category && <span>· {e.category}</span>}
                  </div>
                  <div className="flex items-center justify-between mt-3 text-xs">
                    <span className="text-muted-foreground">
                      Kol: <span className="font-medium text-foreground">{e.quantity}</span>
                    </span>
                    <span className="text-muted-foreground">{CONDITION_LABEL[e.condition]}</span>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
