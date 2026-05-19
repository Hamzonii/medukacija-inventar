import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, ArrowRightLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RENTAL_STATUS_LABEL, rentalStatusColor } from "@/lib/labels";
import type { RentalStatus } from "@/lib/labels";
import { format, parseISO, isAfter } from "date-fns";

export const Route = createFileRoute("/_app/rentals/")({
  component: RentalsList,
});

function RentalsList() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "returned">("active");

  const { data: rentals, isLoading } = useQuery({
    queryKey: ["rentals", filter],
    queryFn: async () => {
      let q = supabase
        .from("rentals")
        .select("*, clients(company_name), rental_items(id, returned)")
        .order("created_at", { ascending: false });
      if (filter === "active") q = q.in("status", ["active", "overdue", "partial"]);
      else if (filter === "returned") q = q.eq("status", "returned");
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const today = new Date();
  const filtered = rentals?.filter(
    (r) =>
      !search ||
      r.rental_number.toLowerCase().includes(search.toLowerCase()) ||
      r.clients?.company_name?.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Rentals</h1>
          <p className="text-muted-foreground mt-1">Izdavanje i povrat opreme</p>
        </div>
        <Button asChild>
          <Link to="/rentals/new">
            <Plus className="w-4 h-4" /> Novi rental
          </Link>
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Pretraži po broju ili klijentu..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex gap-1 bg-muted p-1 rounded-md">
          {(["active", "returned", "all"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                filter === k
                  ? "bg-background shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {k === "active" ? "Aktivni" : k === "returned" ? "Vraćeni" : "Svi"}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="text-center text-muted-foreground py-12">Učitavanje...</div>
      ) : !filtered?.length ? (
        <Card className="p-12 text-center">
          <ArrowRightLeft className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <h3 className="font-semibold">Nema rentala</h3>
          <p className="text-sm text-muted-foreground mt-1 mb-4">Kreirajte prvi rental.</p>
          <Button asChild>
            <Link to="/rentals/new">
              <Plus className="w-4 h-4" /> Novi rental
            </Link>
          </Button>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y">
            {filtered.map((r) => {
              const overdue =
                r.status !== "returned" && isAfter(today, parseISO(r.expected_return_date));
              const displayStatus: RentalStatus =
                overdue && r.status === "active" ? "overdue" : r.status;
              const total = r.rental_items?.length ?? 0;
              const returned = r.rental_items?.filter((i) => i.returned).length ?? 0;
              return (
                <Link
                  key={r.id}
                  to="/rentals/$rentalId"
                  params={{ rentalId: r.id }}
                  className="flex flex-wrap items-center gap-4 p-4 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1 min-w-[200px]">
                    <div className="font-medium">{r.clients?.company_name ?? "—"}</div>
                    <div className="text-xs text-muted-foreground font-mono mt-0.5">
                      {r.rental_number}
                    </div>
                  </div>
                  <div className="text-sm">
                    <div className="text-muted-foreground text-xs">Izdato</div>
                    <div className="font-medium">
                      {format(parseISO(r.checkout_date), "dd.MM.yyyy")}
                    </div>
                  </div>
                  <div className="text-sm">
                    <div className="text-muted-foreground text-xs">Povrat</div>
                    <div className="font-medium">
                      {format(parseISO(r.expected_return_date), "dd.MM.yyyy")}
                    </div>
                  </div>
                  <div className="text-sm">
                    <div className="text-muted-foreground text-xs">Stavki</div>
                    <div className="font-medium">
                      {returned}/{total}
                    </div>
                  </div>
                  <Badge variant="outline" className={rentalStatusColor(displayStatus)}>
                    {RENTAL_STATUS_LABEL[displayStatus]}
                  </Badge>
                </Link>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
