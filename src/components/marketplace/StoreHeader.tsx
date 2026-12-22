import { useEffect, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { ChevronDown, FileText, Headset, House, Info, Menu, Moon, Search, ShoppingBag, Sun, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { slugify, type MarketplaceCategory } from "@/lib/marketplace";
import { useStoreCart } from "./StoreCartProvider";

const primaryLinks = [
  { label: "Home", path: "/", icon: House },
  { label: "Products", path: "/marketplace", icon: ShoppingBag },
  { label: "About Us", path: "/about", icon: Info },
  { label: "Support", path: "/#support", icon: Headset },
  { label: "Terms & Conditions", path: "/terms", icon: FileText },
];

const StoreHeader = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { itemCount } = useStoreCart();
  const { theme, setTheme } = useTheme();
  const [loggedIn, setLoggedIn] = useState(false);
  const [email, setEmail] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const { data: categories = [] } = useQuery({
    queryKey: ["storefront-active-categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("marketplace_categories").select("id,name,slug,is_active,description,created_at,updated_at,sort_order").eq("is_active", true).order("sort_order").order("name");
      if (error) throw error;
      return (data ?? []) as MarketplaceCategory[];
    },
    staleTime: 60_000,
  });

  useEffect(() => {
    let active = true;
    const syncSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;
      setLoggedIn(!!session);
      setEmail(session?.user.email ?? "");
      if (!session) { setIsAdmin(false); return; }
      const { data, error } = await supabase.rpc("is_admin", { _user_id: session.user.id });
      if (active) setIsAdmin(!error && data === true);
    };
    void syncSession();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setLoggedIn(!!session);
      setEmail(session?.user.email ?? "");
      setIsAdmin(false);
      if (session) window.setTimeout(() => { void syncSession(); }, 0);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const go = (path: string) => {
    setMobileOpen(false);
    if (path === "/#support") {
      if (location.pathname === "/" && location.hash === "#support") {
        document.getElementById("support")?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else navigate(path);
      return;
    }
    navigate(path);
  };

  const goToCategory = (category: MarketplaceCategory) => go(`/marketplace?category=${encodeURIComponent(category.slug || slugify(category.name))}`);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const query = searchText.trim();
    setSearchOpen(false);
    if (query) navigate(`/marketplace?search=${encodeURIComponent(query)}`);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setMobileOpen(false);
    navigate("/");
  };

  const active = (path: string) => path === "/"
    ? location.pathname === "/" && location.hash !== "#support"
    : path === "/marketplace"
      ? location.pathname.startsWith("/marketplace")
      : path === "/#support"
        ? location.pathname === "/" && location.hash === "#support"
        : location.pathname === path;

  const linkButton = (link: typeof primaryLinks[number], mobile = false) => {
    const Icon = link.icon;
    return (
    <Button
      key={link.label}
      type="button"
      variant="ghost"
      onClick={() => go(link.path)}
      aria-current={active(link.path) ? "page" : undefined}
      className={`${mobile ? "h-11 w-full justify-start gap-3 rounded-xl px-3" : "h-9 gap-1.5 rounded-xl px-2.5 text-xs"} ${active(link.path) ? "store-nav-active" : "text-muted-foreground"}`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{link.label}
    </Button>
    );
  };

  return (
    <>
      <header className="store-header sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between gap-1 px-3 sm:gap-3 sm:px-6">
          <Button type="button" variant="ghost" onClick={() => go("/")} aria-label="ToolsBazzar home" className="h-auto shrink-0 gap-1.5 px-0 hover:bg-transparent sm:gap-2">
            <img src="/logo.png" alt="" className="h-8 w-8 rounded-lg object-cover sm:h-9 sm:w-9" />
            <span className="font-display text-sm font-extrabold tracking-tight text-foreground sm:text-lg">ToolsBazzar</span>
          </Button>

          <nav className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 xl:flex" aria-label="Main navigation">
            {primaryLinks.map((link) => linkButton(link))}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" className="h-9 gap-1 px-2.5 text-xs text-muted-foreground" aria-label="Browse categories">
                  Categories <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-60">
                <DropdownMenuLabel>Shop by category</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {categories.length ? categories.map((category) => (
                  <DropdownMenuItem key={category.id} onSelect={() => goToCategory(category)}>{category.name}</DropdownMenuItem>
                )) : <DropdownMenuItem disabled>No active categories yet</DropdownMenuItem>}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => go("/marketplace")}>View all products</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>

          <div className="flex shrink-0 items-center gap-0 sm:gap-2">
            <Button type="button" variant="ghost" size="icon" className="h-9 w-9 sm:h-10 sm:w-10" aria-label="Search marketplace" title="Search" onClick={() => setSearchOpen(true)}>
              <Search className="h-4 w-4" />
            </Button>
            <Button type="button" variant="ghost" size="icon" className="relative h-9 w-9 sm:h-10 sm:w-10" aria-label={`Shopping cart, ${itemCount} items`} title="Shopping cart" onClick={() => go("/marketplace/cart")}>
              <ShoppingBag className="h-4 w-4" />
              <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">{itemCount}</span>
            </Button>
            <Button type="button" variant="ghost" size="icon" className="h-9 w-9 sm:h-10 sm:w-10" aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            {loggedIn ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="hidden max-w-40 gap-2 sm:inline-flex">
                    <UserRound className="h-4 w-4 shrink-0" /><span className="truncate">My account</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="max-w-52 truncate">{email || "Customer account"}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => go("/marketplace/account")}>My orders and deliveries</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => go("/profile")}>Profile</DropdownMenuItem>
                  {isAdmin && <DropdownMenuItem onSelect={() => go("/super-admin")}>Super Admin</DropdownMenuItem>}
                  <DropdownMenuItem onSelect={() => go("/dashboard")}>Customer dashboard</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => void logout()}>Sign out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : <Button type="button" size="sm" onClick={() => go("/login")} className="hidden gap-2 sm:inline-flex"><UserRound className="h-4 w-4" />Login</Button>}

            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button type="button" variant="outline" size="icon" className="h-9 w-9 xl:hidden sm:h-10 sm:w-10" aria-label="Open menu"><Menu className="h-4 w-4" /></Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[min(88vw,360px)] overflow-y-auto border-border bg-background p-0">
                <SheetHeader className="border-b border-border p-5 text-left">
                  <SheetTitle className="flex items-center gap-2 font-display"><img src="/logo.png" alt="" className="h-8 w-8 rounded-md" />ToolsBazzar</SheetTitle>
                </SheetHeader>
                <nav aria-label="Mobile navigation" className="flex flex-col gap-1 p-4">
                  {primaryLinks.map((link) => linkButton(link, true))}
                  <p className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Categories</p>
                  {categories.length ? categories.map((category) => <Button key={category.id} type="button" variant="ghost" className="w-full justify-start pl-6" onClick={() => goToCategory(category)}>{category.name}</Button>) : <p className="px-3 py-2 text-sm text-muted-foreground">No active categories yet.</p>}
                  <div className="my-3 border-t border-border" />
                  {loggedIn ? <>
                    <Button type="button" variant="secondary" className="w-full justify-start" onClick={() => go("/marketplace/account")}>Orders and deliveries</Button>
                    <Button type="button" variant="ghost" className="w-full justify-start" onClick={() => go("/profile")}>Profile{email ? ` · ${email}` : ""}</Button>
                    <Button type="button" variant="ghost" className="w-full justify-start" onClick={() => void logout()}>Sign out</Button>
                    {isAdmin && <Button type="button" variant="outline" className="w-full justify-start" onClick={() => go("/super-admin")}>Super Admin</Button>}
                  </> : <>
                    <Button type="button" className="w-full" onClick={() => go("/login")}>Login</Button>
                    <Button type="button" variant="outline" className="w-full" onClick={() => go("/register")}>Create account</Button>
                  </>}
                  <div className="my-3 border-t border-border" />
                  <Button type="button" variant="outline" className="w-full justify-start gap-3" onClick={() => go("/marketplace/cart")}>
                    <ShoppingBag className="h-4 w-4" />Shopping cart<span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">{itemCount}</span>
                  </Button>
                  <Button type="button" variant="ghost" className="w-full justify-start gap-3" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                    {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    Switch to {theme === "dark" ? "light" : "dark"} theme
                  </Button>
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="top-[20%] max-w-xl translate-y-0">
          <DialogHeader>
            <DialogTitle>Search ToolsBazzar</DialogTitle>
            <DialogDescription>Find a product in the published marketplace catalog.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitSearch} className="flex gap-2">
            <Input autoFocus value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search products and categories" aria-label="Search products and categories" />
            <Button type="submit" disabled={!searchText.trim()}>Search</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default StoreHeader;