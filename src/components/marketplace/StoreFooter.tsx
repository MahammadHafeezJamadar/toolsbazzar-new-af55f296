import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Instagram, Facebook, Youtube, Send, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_MARKETPLACE_UPI_ID, readMarketplaceSettingText } from "@/lib/marketplace-payment";
import { useNavigate } from "react-router-dom";

const SUPPORT_PHONE = "919448646624";
const socialLinks = [
  { key: "social_instagram_url", label: "Instagram", icon: Instagram },
  { key: "social_facebook_url", label: "Facebook", icon: Facebook },
  { key: "social_youtube_url", label: "YouTube", icon: Youtube },
  { key: "social_telegram_url", label: "Telegram", icon: Send },
];

const StoreFooter = () => {
  const navigate = useNavigate();
  const { data: settings = {} } = useQuery({
    queryKey: ["storefront-public-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("marketplace_storefront_settings").select("key,value").eq("is_public", true);
      if (error) throw error;
      return Object.fromEntries((data ?? []).map(({ key, value }) => [key, readMarketplaceSettingText(value)]));
    },
    staleTime: 60_000,
  });
  const configuredSocials = socialLinks.flatMap(({ key, label, icon: Icon }) => {
    const value = settings[key] ?? "";
    return /^https:\/\//i.test(value) ? [{ label, Icon, url: value }] : [];
  });
  const openSupport = (message: string) => {
    window.open(`https://wa.me/${SUPPORT_PHONE}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  };
  const goToSupport = () => {
    const supportSection = document.getElementById("support");
    if (window.location.pathname === "/" && supportSection) supportSection.scrollIntoView({ behavior: "smooth", block: "start" });
    else navigate("/#support");
  };
  const link = (label: string, action: () => void) => (
    <Button key={label} type="button" variant="link" onClick={action} className="h-auto justify-start p-0 text-left text-sm text-muted-foreground hover:text-foreground">
      {label}<ArrowUpRight className="ml-1 h-3 w-3 opacity-60" />
    </Button>
  );

  return (
    <footer className="store-footer border-t border-border/70 bg-card/30">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          <div className="space-y-4">
            <Button type="button" variant="ghost" onClick={() => navigate("/")} className="h-auto gap-2 px-0 hover:bg-transparent">
              <img src="/logo.png" alt="" className="h-9 w-9 rounded-lg" />
              <span className="font-display text-lg font-extrabold">ToolsBazzar</span>
            </Button>
            <p className="max-w-xs text-sm text-muted-foreground">{settings.store_description || "Affordable digital products with reliable customer service."}</p>
            <div className="flex flex-wrap gap-2" aria-label="Social media links">
              {configuredSocials.map(({ label, Icon, url }) => <Button key={label} type="button" variant="outline" size="icon" aria-label={label} title={label} onClick={() => window.open(url, "_blank", "noopener,noreferrer")}><Icon className="h-4 w-4" /></Button>)}
              {!configuredSocials.length && <span className="text-xs text-muted-foreground">Social links are not configured yet.</span>}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-sm font-bold">Quick links</h2>
            {link("Home", () => navigate("/"))}
            {link("Products", () => navigate("/marketplace"))}
            {link("About Us", () => navigate("/about"))}
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-sm font-bold">Customer support</h2>
            {link("Support center", goToSupport)}
            {link("My orders", () => navigate("/marketplace/account"))}
            {link("My account", () => navigate("/profile"))}
            <Button type="button" variant="link" onClick={() => openSupport("Hi ToolsBazzar Support, I need help with my order.")} className="h-auto justify-start p-0 text-left text-sm text-muted-foreground hover:text-foreground">
              <MessageCircle className="mr-2 h-4 w-4" />WhatsApp · +91 94486 46624
            </Button>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-sm font-bold">Legal</h2>
            {link("Privacy policy", () => openSupport("Hi, please share the current Privacy Policy for ToolsBazzar."))}
            {link("Terms and conditions", () => navigate("/terms"))}
            {link("Refund policy", () => openSupport("Hi, please share the current Refund Policy for ToolsBazzar."))}
            <p className="pt-2 text-xs text-muted-foreground">Payment method: UPI · INR</p>
            <p className="text-xs text-muted-foreground">UPI ID: {settings.payment_upi_id || DEFAULT_MARKETPLACE_UPI_ID}</p>
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} ToolsBazzar. All rights reserved.</span>
          <span>Digital products · Human-verified UPI payments · Secure delivery</span>
        </div>
      </div>
    </footer>
  );
};

export default StoreFooter;