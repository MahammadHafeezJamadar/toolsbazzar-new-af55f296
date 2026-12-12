import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, LogOut, ShoppingBag, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useStoreCart } from "./StoreCartProvider";

const StoreHeader = () => {
  const navigate = useNavigate();
  const { itemCount } = useStoreCart();
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setLoggedIn(!!data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setLoggedIn(!!session));
    return () => subscription.unsubscribe();
  }, []);

  const logout = async () => {
    await supabase.auth.signOut();
    navigate("/marketplace");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <Button type="button" variant="ghost" size="icon" aria-label="Back to ToolsBazzar" onClick={() => navigate("/")} className="shrink-0">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button type="button" variant="ghost" onClick={() => navigate("/marketplace")} className="h-auto min-w-0 justify-start px-1 text-left">
            <span className="truncate font-display text-base font-bold sm:text-lg">ToolsBazzar</span>
            <span className="ml-2 hidden rounded-sm border border-accent/30 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-accent sm:inline">Market</span>
          </Button>
        </div>

        <nav className="flex shrink-0 items-center gap-1 sm:gap-2" aria-label="Marketplace">
          <Button type="button" variant="ghost" size="sm" onClick={() => navigate("/about")} className="hidden sm:inline-flex">About</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => navigate("/marketplace/cart")} className="relative px-2.5 sm:px-3">
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            <span className="min-w-5 rounded-full bg-accent px-1 text-center text-xs font-bold text-accent-foreground">{itemCount}</span>
          </Button>
          {loggedIn ? (
            <>
              <Button type="button" variant="ghost" size="icon" aria-label="Orders and account" title="Orders and account" onClick={() => navigate("/marketplace/account")}>
                <UserRound className="h-4 w-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" aria-label="Sign out" title="Sign out" onClick={() => void logout()}>
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <Button type="button" variant="secondary" size="sm" onClick={() => navigate("/login")} className="px-2.5 sm:px-3">Sign in</Button>
          )}
        </nav>
      </div>
    </header>
  );
};

export default StoreHeader;