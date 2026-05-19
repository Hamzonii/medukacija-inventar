import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Package,
  ArrowRightLeft,
  AlertTriangle,
  TrendingUp,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RENTAL_STATUS_LABEL, rentalStatusColor } from "@/lib/labels";
import { format, isAfter, parseISO } from "date-fns";

export const Route = createFileRoute("/_app/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const { data: stats } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: async () => {
      const [{ count: total }, { count: rented }, { count: damaged }, { count: service }] =
        await Promise.all([
          supabase.from("equipment").select("*", { count: "exact", head: true }),
          supabase.from("equipment").select("*", { count: "exact", head: true }).eq("status", "rented"),
          supabase.from("equipment").select("*", { count: "exact", head: true }).eq("status", "damaged"),
          supabase.from("equipment").select("*", { count: "exact", head: true }).eq("status", "service"),
        ]);
      return {
        total: total ?? 0,
        rented: rented ?? 0,
        damaged: damaged ?? 0,
        service: service ?? 0,
      };
    },
  });

  const { data: activeRentals } = useQuery({
    queryKey: ["active-rentals"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rentals")
        .select("*, clients(company_name), rental_items(id, returned)")
        .in("status", ["active", "overdue", "partial"])
        .order("expected_return_date", { ascending: true })
        .limit(10);
      if (error) throw error;
      return data;
    },
  });

  const { data: topEquipment } = useQuery({
    queryKey: ["top-equipment"],
    queryFn: async () => {
      const { data } = await supabase
        .from("rental_items")
        .select("equipment_id, equipment(name)")
        .limit(500);
      const counts = new Map<string, { name: string; count: number }>();
      data?.forEach((r: { equipment_id: string; equipment: { name: string } | null }) => {
        const name = r.equipment?.name ?? "—";
        const cur = counts.get(r.equipment_id);
        if (cur) cur.count++;
        else counts.set(r.equipment_id, { name, count: 1 });
      });
      return Array.from(counts.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
    },
  });

  const today = new Date();
  const overdueCount = activeRentals?.filter(
    (r) => isAfter(today, parseISO(r.expected_return_date)) && r.status !== "returned",
  ).length ?? 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Pregled rental aktivnosti i opreme.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Ukupno opreme" value={stats?.total ?? 0} icon={Package} tint="primary" />
        <StatCard label="Trenutno izdato" value={stats?.rented ?? 0} icon={ArrowRightLeft} tint="info" />
        <StatCard label="Kasni s vraćanjem" value={overdueCount} icon={Clock} tint="destructive" />
        <StatCard label="Oštećeno / servis" value={(stats?.damaged ?? 0) + (stats?.service ?? 0)} icon={AlertTriangle} tint="warning" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4" /> Aktivni rentali
            </CardTitle>
            <Link to="/rentals" className="text-sm text-primary hover:underline">
              Svi rentali →
            </Link>
          </CardHeader>
          <CardContent>
            {!activeRentals?.length ? (
              <EmptyState text="Nema aktivnih rentala." />
            ) : (
              <div className="divide-y">
                {activeRentals.map((r) => {
                  const overdue =
                    isAfter(today, parseISO(r.expected_return_date)) && r.status !== "returned";
                  const status = overdue && r.status === "active" ? "overdue" : r.status;
                  const total = r.rental_items?.length ?? 0;
                  const returned = r.rental_items?.filter((i) => i.returned).length ?? 0;
                  return (
                    <Link
                      key={r.id}
                      to="/rentals/$rentalId"
                      params={{ rentalId: r.id }}
                      className="flex items-center justify-between py-3 hover:bg-muted/50 -mx-2 px-2 rounded-md transition-colors"
                    >
                      <div>
                        <div className="font-medium">
                          {r.clients?.company_name ?? "—"}{" "}
                          <span className="text-xs text-muted-foreground font-mono">
                            {r.rental_number}
                          </span>
                        </div>
                        <div className="text-sm text-muted-foreground mt-0.5">
                          Povrat: {format(parseISO(r.expected_return_date), "dd.MM.yyyy")} ·{" "}
                          {returned}/{total} stavki vraćeno
                        </div>
                      </div>
                      <Badge variant="outline" className={rentalStatusColor(status)}>
                        {RENTAL_STATUS_LABEL[status]}
                      </Badge>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4" /> Najčešće rentano
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!topEquipment?.length ? (
              <EmptyState text="Još nema podataka." />
            ) : (
              <ol className="space-y-3">
                {topEquipment.map((e, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-md bg-primary/10 text-primary font-bold text-xs flex items-center justify-center">
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{e.name}</div>
                    </div>
                    <div className="text-xs text-muted-foreground">{e.count}x</div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  tint,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  tint: "primary" | "info" | "destructive" | "warning";
}) {
  const tintMap = {
    primary: "bg-primary/10 text-primary",
    info: "bg-info/10 text-info",
    destructive: "bg-destructive/10 text-destructive",
    warning: "bg-warning/15 text-warning",
  };
  return (
    <Card>
      <CardContent className="p-5 flex items-center gap-4">
        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${tintMap[tint]}`}>
          <Icon className="w-6 h-6" />
        </div>
        <div>
          <div className="text-2xl font-bold font-display">{value}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="py-8 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
      <CheckCircle2 className="w-8 h-8 text-muted-foreground/40" />
      {text}
    </div>
  );
}
