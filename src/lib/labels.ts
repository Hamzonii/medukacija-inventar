import type { Database } from "@/integrations/supabase/types";

export type EquipmentCondition = Database["public"]["Enums"]["equipment_condition"];
export type EquipmentStatus = Database["public"]["Enums"]["equipment_status"];
export type RentalStatus = Database["public"]["Enums"]["rental_status"];

export const CONDITION_LABEL: Record<EquipmentCondition, string> = {
  new: "Novo",
  good: "Dobro",
  damaged: "Oštećeno",
  service: "Servis",
};

export const STATUS_LABEL: Record<EquipmentStatus, string> = {
  available: "Dostupno",
  rented: "Izdato",
  reserved: "Rezervisano",
  service: "Servis",
  damaged: "Oštećeno",
};

export const RENTAL_STATUS_LABEL: Record<RentalStatus, string> = {
  active: "Aktivan",
  returned: "Vraćeno",
  overdue: "Kasni",
  partial: "Djelimično vraćeno",
};

export function statusColor(s: EquipmentStatus): string {
  switch (s) {
    case "available":
      return "bg-success/15 text-success border-success/30";
    case "rented":
      return "bg-info/15 text-info border-info/30";
    case "reserved":
      return "bg-warning/15 text-warning border-warning/30";
    case "service":
      return "bg-muted text-muted-foreground border-border";
    case "damaged":
      return "bg-destructive/15 text-destructive border-destructive/30";
  }
}

export function rentalStatusColor(s: RentalStatus): string {
  switch (s) {
    case "active":
      return "bg-info/15 text-info border-info/30";
    case "returned":
      return "bg-success/15 text-success border-success/30";
    case "overdue":
      return "bg-destructive/15 text-destructive border-destructive/30";
    case "partial":
      return "bg-warning/15 text-warning border-warning/30";
  }
}
