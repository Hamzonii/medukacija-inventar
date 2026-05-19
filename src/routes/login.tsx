import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Boxes } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { session, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && session) navigate({ to: "/" });
  }, [session, loading, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      navigate({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Greška");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex" style={{ background: "var(--gradient-hero)" }}>
      <div className="hidden lg:flex flex-1 flex-col justify-between p-12 text-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center">
            <Boxes className="w-5 h-5" />
          </div>
          <span className="font-display font-bold text-xl">Medukacija - Program Inventura</span>
        </div>
        <div className="space-y-4 max-w-lg">
          <h1 className="font-display text-5xl font-bold leading-tight">
            Upravljajte opremom bez papira
          </h1>
          <p className="text-white/80 text-lg">
            Interni sistem za evidenciju, izdavanje, povrat i historiju opreme.
          </p>
        </div>
        <div className="text-white/60 text-sm">© Medukacija - Program Inventura</div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-card rounded-2xl shadow-2xl p-8">
          <div className="lg:hidden flex items-center gap-2 mb-6">
            <Boxes className="w-6 h-6 text-primary" />
            <span className="font-display font-bold text-lg">Medukacija - Program Inventura</span>
          </div>
          <h2 className="font-display text-2xl font-bold">Prijava</h2>
          <p className="text-muted-foreground text-sm mt-1 mb-6">
            Pristup samo za ovlaštene korisnike firme.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Lozinka</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Učitavam..." : "Prijava"}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Nove naloge kreira administrator iz backend panela.
          </p>
        </div>
      </div>
    </div>
  );
}
