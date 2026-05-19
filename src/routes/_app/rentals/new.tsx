import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Plus, X, Search } from "lucide-react";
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
import { CONDITION_LABEL } from "@/lib/labels";
import type { EquipmentCondition } from "@/lib/labels";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import { format } from "date-fns";

export const Route = createFileRoute("/_app/rentals/new")({
  component: NewRental,
});

interface ItemRow {
  equipment_id: string;
  name: string;
  available: number;
  quantity: number;
  condition_out: EquipmentCondition;
  notes_out: string;
}

function NewRental() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [clientId, setClientId] = useState("");
  const [newClient, setNewClient] = useState({ company_name: "", contact_person: "", phone: "" });
  const [showNewClient, setShowNewClient] = useState(false);
  const [checkoutDate, setCheckoutDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [returnDate, setReturnDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<ItemRow[]>([]);
  const [equipSearch, setEquipSearch] = useState("");

  const { data: clients } = useQuery({
    queryKey: ["clients-list"],
    queryFn: async () => {
      const { data } = await supabase.from("clients").select("id, company_name").order("company_name");
      return data ?? [];
    },
  });

  const { data: equipment } = useQuery({
    queryKey: ["equipment-available"],
    queryFn: async () => {
      const { data } = await supabase
        .from("equipment")
        .select("id, name, quantity, status, internal_id, category")
        .in("status", ["available", "rented"]);
      return data ?? [];
    },
  });

  function addItem(eq: { id: string; name: string; quantity: number }) {
    if (items.find((i) => i.equipment_id === eq.id)) return;
    setItems([
      ...items,
      {
        equipment_id: eq.id,
        name: eq.name,
        available: eq.quantity,
        quantity: 1,
        condition_out: "good",
        notes_out: "",
      },
    ]);
    setEquipSearch("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!items.length) {
      toast.error("Dodajte barem jednu stavku opreme.");
      return;
    }
    setBusy(true);
    try {
      let finalClientId = clientId;
      if (showNewClient) {
        if (!newClient.company_name.trim()) throw new Error("Naziv klijenta je obavezan.");
        const { data, error } = await supabase
          .from("clients")
          .insert(newClient)
          .select()
          .single();
        if (error) throw error;
        finalClientId = data.id;
      }
      if (!finalClientId) throw new Error("Odaberite klijenta.");

      const { data: rental, error: rErr } = await supabase
        .from("rentals")
        .insert({
          client_id: finalClientId,
          checkout_date: checkoutDate,
          expected_return_date: returnDate,
          notes,
          created_by: user?.id,
          status: "active",
        })
        .select()
        .single();
      if (rErr) throw rErr;

      const { error: iErr } = await supabase.from("rental_items").insert(
        items.map((i) => ({
          rental_id: rental.id,
          equipment_id: i.equipment_id,
          quantity: i.quantity,
          condition_out: i.condition_out,
          notes_out: i.notes_out || null,
        })),
      );
      if (iErr) throw iErr;

      // mark equipment as rented
      await supabase
        .from("equipment")
        .update({ status: "rented" })
        .in(
          "id",
          items.map((i) => i.equipment_id),
        );

      toast.success("Rental kreiran.");
      navigate({ to: "/rentals/$rentalId", params: { rentalId: rental.id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Greška");
    } finally {
      setBusy(false);
    }
  }

  const equipSearchResults = equipment?.filter(
    (e) =>
      equipSearch &&
      (e.name.toLowerCase().includes(equipSearch.toLowerCase()) ||
        e.internal_id?.toLowerCase().includes(equipSearch.toLowerCase())) &&
      !items.find((i) => i.equipment_id === e.id),
  );

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/rentals">
          <ArrowLeft className="w-4 h-4" /> Nazad
        </Link>
      </Button>

      <div>
        <h1 className="text-3xl font-bold">Novi rental</h1>
        <p className="text-muted-foreground mt-1">Izdavanje opreme klijentu.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="p-6 space-y-5">
          <h2 className="font-semibold">1. Klijent</h2>
          {!showNewClient ? (
            <div className="flex gap-2">
              <Select value={clientId} onValueChange={setClientId}>
                <SelectTrigger>
                  <SelectValue placeholder="Odaberi klijenta" />
                </SelectTrigger>
                <SelectContent>
                  {clients?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.company_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="button" variant="outline" onClick={() => setShowNewClient(true)}>
                <Plus className="w-4 h-4" /> Novi
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label>Firma / ime *</Label>
                  <Input
                    value={newClient.company_name}
                    onChange={(e) => setNewClient({ ...newClient, company_name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label>Kontakt osoba</Label>
                  <Input
                    value={newClient.contact_person}
                    onChange={(e) => setNewClient({ ...newClient, contact_person: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>Telefon</Label>
                  <Input
                    value={newClient.phone}
                    onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })}
                  />
                </div>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowNewClient(false)}>
                Odustani
              </Button>
            </div>
          )}
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="font-semibold">2. Datumi</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Datum izdavanja *</Label>
              <Input
                type="date"
                required
                value={checkoutDate}
                onChange={(e) => setCheckoutDate(e.target.value)}
              />
            </div>
            <div>
              <Label>Planirani povrat *</Label>
              <Input
                type="date"
                required
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
              />
            </div>
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="font-semibold">3. Oprema</h2>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Pretraži opremu za dodavanje..."
              value={equipSearch}
              onChange={(e) => setEquipSearch(e.target.value)}
              className="pl-9"
            />
            {equipSearchResults && equipSearchResults.length > 0 && (
              <div className="absolute z-10 mt-1 w-full bg-popover border border-border rounded-md shadow-lg max-h-64 overflow-auto">
                {equipSearchResults.slice(0, 8).map((e) => (
                  <button
                    type="button"
                    key={e.id}
                    onClick={() => addItem(e)}
                    className="w-full text-left px-3 py-2 hover:bg-muted text-sm flex justify-between"
                  >
                    <span>
                      {e.name}{" "}
                      {e.internal_id && (
                        <span className="text-xs text-muted-foreground font-mono">
                          {e.internal_id}
                        </span>
                      )}
                    </span>
                    <span className="text-xs text-muted-foreground">x{e.quantity}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {items.length > 0 && (
            <div className="space-y-3">
              {items.map((it, idx) => (
                <div key={it.equipment_id} className="border border-border rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="font-medium text-sm">{it.name}</div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setItems(items.filter((_, i) => i !== idx))}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-2">
                    <div>
                      <Label className="text-xs">Količina</Label>
                      <Input
                        type="number"
                        min={1}
                        max={it.available}
                        value={it.quantity}
                        onChange={(e) => {
                          const v = [...items];
                          v[idx].quantity = parseInt(e.target.value) || 1;
                          setItems(v);
                        }}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="text-xs">Stanje pri izdavanju</Label>
                      <Select
                        value={it.condition_out}
                        onValueChange={(val) => {
                          const v = [...items];
                          v[idx].condition_out = val as EquipmentCondition;
                          setItems(v);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(CONDITION_LABEL).map(([val, l]) => (
                            <SelectItem key={val} value={val}>
                              {l}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Textarea
                    placeholder="Napomena (opcionalno)"
                    rows={1}
                    value={it.notes_out}
                    onChange={(e) => {
                      const v = [...items];
                      v[idx].notes_out = e.target.value;
                      setItems(v);
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 space-y-3">
          <Label>Napomene rentala</Label>
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Card>

        <div className="flex justify-end gap-2">
          <Button variant="outline" type="button" asChild>
            <Link to="/rentals">Odustani</Link>
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Spremam..." : "Kreiraj rental"}
          </Button>
        </div>
      </form>
    </div>
  );
}
