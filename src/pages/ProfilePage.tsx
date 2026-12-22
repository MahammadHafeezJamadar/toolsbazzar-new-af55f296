import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { LogOut, Shield, ArrowLeft, Save, KeyRound, Eye, EyeOff, Copy, Check, Home, LayoutDashboard, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useTheme } from "next-themes";

const ProfilePage = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [apiKey, setApiKey] = useState<string>("");
  const [showKey, setShowKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile_number: "",
    street_address: "",
    city: "",
    state: "",
    pin_code: "",
    country: "India",
  });
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { navigate("/login"); return; }

      const { data: rawData, error } = await supabase
        .from("profiles")
        .select("name, email, is_admin, mobile_number, street_address, city, state, pin_code, country, api_key" as any)
        .eq("id", session.user.id)
        .single();
      const data: any = rawData;

      if (error) { toast.error("Failed to load profile"); }
      else {
        setForm({
          name: data.name || "",
          email: data.email || "",
          mobile_number: (data as any).mobile_number || "",
          street_address: (data as any).street_address || "",
          city: (data as any).city || "",
          state: (data as any).state || "",
          pin_code: (data as any).pin_code || "",
          country: (data as any).country || "India",
        });
        const { data: adminAccess } = await supabase.rpc("is_admin", { _user_id: session.user.id });
        setIsAdmin(adminAccess === true);
        setApiKey((data as any).api_key || "");
      }
      setLoading(false);
    };
    load();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      if (!session) navigate("/login");
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleSave = async () => {
    setSaving(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { toast.error("Session expired"); setSaving(false); return; }

    const { error } = await supabase
      .from("profiles")
      .update({
        name: form.name.trim() || null,
        mobile_number: form.mobile_number.trim() || null,
        street_address: form.street_address.trim() || null,
        city: form.city.trim() || null,
        state: form.state.trim() || null,
        pin_code: form.pin_code.trim() || null,
        country: form.country.trim() || "India",
      } as any)
      .eq("id", session.user.id);

    setSaving(false);
    if (error) toast.error("Failed to save profile");
    else toast.success("Profile saved successfully!");
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login");
  };

  const initials = (form.name || form.email || "U").split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="storefront-theme min-h-screen bg-background pb-[calc(6rem_+_env(safe-area-inset-bottom,0px))] text-foreground md:pb-0">
      {/* Nav */}
      <nav className="sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4">
          <Link to="/" className="flex shrink-0 items-center gap-2 font-display text-sm font-extrabold tracking-tight sm:text-lg"><img src="/logo.png" alt="" className="h-8 w-8 rounded-lg sm:h-9 sm:w-9" />ToolsBazzar</Link>
          <div className="flex items-center gap-1 sm:gap-2">
            <Button variant="ghost" size="sm" asChild className="h-8 gap-1 px-1.5 text-muted-foreground hover:text-foreground sm:h-9 sm:px-2">
              <Link to="/" className="flex items-center gap-1"><Home className="h-4 w-4" /> <span className="hidden sm:inline">Home</span></Link>
            </Button>
            <Button variant="ghost" size="sm" asChild className="h-8 gap-1 px-1.5 text-muted-foreground hover:text-foreground sm:h-9 sm:px-2">
              <Link to="/dashboard" className="flex items-center gap-1"><LayoutDashboard className="h-4 w-4" /> <span className="hidden sm:inline">Dashboard</span></Link>
            </Button>
            {isAdmin && (
              <Button variant="ghost" size="sm" asChild className="h-8 gap-1 px-1.5 sm:h-9 sm:px-2">
                <Link to="/admin" className="flex items-center gap-1 text-accent"><Shield className="h-4 w-4" /> <span className="hidden sm:inline">Admin</span></Link>
              </Button>
            )}
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 sm:h-10 sm:w-10" aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLogout} className="h-8 gap-1 px-1.5 text-muted-foreground hover:text-foreground sm:h-9 sm:px-2">
              <LogOut className="h-4 w-4 sm:mr-1" /> <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
        </Link>

        <div>
          <div className="mb-7"><p className="text-xs font-semibold uppercase tracking-[0.15em] text-primary">Account settings</p><h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">My Profile</h1><p className="mt-2 text-sm text-muted-foreground">Manage your contact details and keep your account information up to date.</p></div>

          {/* Avatar */}
          <div className="flex justify-center mb-8">
            <div
              className="flex h-24 w-24 items-center justify-center rounded-full border border-primary/30 bg-gradient-to-br from-primary/20 via-primary/10 to-accent/20 text-2xl font-bold text-primary shadow-lg"
            >
              {initials}
            </div>
          </div>

          {/* API License Key */}
          <div
            className="mb-5 rounded-2xl border border-border/80 bg-card/70 p-5 shadow-sm"
          >
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
              <KeyRound className="h-3.5 w-3.5" />
              <span className="tracking-wider">API LICENSE KEY</span>
            </div>
            <div className="flex items-center gap-2">
              <code
                className={`flex-1 select-all truncate rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm text-foreground transition-all ${showKey ? "" : "blur-[5px]"}`}
              >
                {apiKey || "—"}
              </code>
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:text-foreground"
                title={showKey ? "Hide" : "Show"}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!apiKey) return;
                  await navigator.clipboard.writeText(apiKey);
                  setCopied(true);
                  toast.success("Copied!");
                  setTimeout(() => setCopied(false), 2000);
                }}
                className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${copied ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:text-foreground"}`}
                title="Copy"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
            {copied && (
              <div className="mt-2 text-xs text-primary">Copied!</div>
            )}
            <div className="text-[10px] text-muted-foreground/70 mt-2">
              Read-only. Keep this key private — it identifies your account.
            </div>
          </div>

          {/* Form */}
          <div className="space-y-5 rounded-2xl border border-border/80 bg-card/70 p-5 shadow-sm sm:p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Full Name</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  maxLength={100}
                  className="bg-background focus-visible:ring-primary"
                  placeholder="Enter your name"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Email Address</Label>
                <Input
                  value={form.email}
                  readOnly
                  className="cursor-not-allowed bg-muted text-muted-foreground"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Mobile Number</Label>
              <Input
                value={form.mobile_number}
                onChange={(e) => setForm((f) => ({ ...f, mobile_number: e.target.value.replace(/[^0-9+\- ]/g, "") }))}
                maxLength={20}
                className="bg-background focus-visible:ring-primary"
                placeholder="Enter your WhatsApp number"
              />
            </div>

            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Street Address</Label>
              <Input
                value={form.street_address}
                onChange={(e) => setForm((f) => ({ ...f, street_address: e.target.value }))}
                maxLength={200}
                className="bg-background focus-visible:ring-primary"
                placeholder="Enter your street address"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">City</Label>
                <Input
                  value={form.city}
                  onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                  maxLength={100}
                  className="bg-background focus-visible:ring-primary"
                  placeholder="City"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">State</Label>
                <Select value={form.state} onValueChange={(v) => setForm((f) => ({ ...f, state: v }))}>
                  <SelectTrigger className="bg-background focus-visible:ring-primary">
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent>
                    {["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Delhi","Jammu & Kashmir","Ladakh","Puducherry","Chandigarh"].map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">PIN Code</Label>
                <Input
                  value={form.pin_code}
                  onChange={(e) => setForm((f) => ({ ...f, pin_code: e.target.value.replace(/\D/g, "") }))}
                  maxLength={10}
                  className="bg-background focus-visible:ring-primary"
                  placeholder="560001"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Country</Label>
                <Select value={form.country} onValueChange={(v) => setForm((f) => ({ ...f, country: v }))}>
                  <SelectTrigger className="bg-background focus-visible:ring-primary">
                    <SelectValue placeholder="Select country" />
                  </SelectTrigger>
                  <SelectContent>
                    {["India","United States","United Kingdom","Canada","Australia","UAE","Saudi Arabia","Singapore","Malaysia","Other"].map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="h-11 w-full font-semibold"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Profile"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
