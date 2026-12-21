import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowUpRight, BadgePercent, Boxes, ChartNoAxesCombined, CircleAlert, CreditCard, LayoutDashboard, LoaderCircle, Megaphone, Package, Settings2, ShoppingCart, Tags, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import ProductsManagement, { CategoriesManagement } from "@/components/marketplace/ProductsManagement";
import { CustomersManagement, OrdersManagement } from "@/components/marketplace/OrdersCustomersManagement";
import StorefrontControls from "@/components/marketplace/StorefrontControls";
import PaymentSettingsManagement from "@/components/marketplace/PaymentSettingsManagement";
import { toast } from "sonner";

const navigation = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "products", label: "Products", icon: Package },
  { key: "categories", label: "Categories", icon: Tags },
  { key: "orders", label: "Orders & Payments", icon: ShoppingCart },
  { key: "paymentSettings", label: "Payment Settings", icon: CreditCard },
  { key: "customers", label: "Customers", icon: Users },
  { key: "promotions", label: "Coupons & Banners", icon: BadgePercent },
  { key: "settings", label: "Store settings", icon: Settings2 },
] as const;

type TabKey = (typeof navigation)[number]["key"];

type DashboardCounts = {
  customers: number;
  products: number;
  published: number;
  orders: number;
  review: number;
  delivery: number;
};

const initialCounts: DashboardCounts = { customers: 0, products: 0, published: 0, orders: 0, review: 0, delivery: 0 };

const SuperAdminOverview = ({ onChangeTab }: { onChangeTab: (tab: TabKey) => void }) => {
  const [counts, setCounts] = useState(initialCounts);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("marketplace_products").select("id,status"),
      supabase.from("marketplace_orders").select("id,status,payment_status"),
    ]).then(([customersResult, productsResult, ordersResult]) => {
      if (customersResult.error || productsResult.error || ordersResult.error) toast.error("Some marketplace totals could not be loaded");
      const products = productsResult.data ?? [];
      const orders = ordersResult.data ?? [];
      setCounts({
        customers: customersResult.count ?? 0,
        products: products.length,
        published: products.filter((product) => product.status === "published").length,
        orders: orders.length,
        review: orders.filter((order) => order.payment_status === "pending_review").length,
        delivery: orders.filter((order) => order.status === "paid" || order.status === "processing").length,
      });
      setLoading(false);
    });
  }, []);

  const stats = [
    { label: "Customers", value: counts.customers, icon: Users, tab: "customers" as const, note: "Existing ToolsBazzar accounts" },
    { label: "Products", value: counts.products, icon: Package, tab: "products" as const, note: `${counts.published} published` },
    { label: "Orders", value: counts.orders, icon: ShoppingCart, tab: "orders" as const, note: "Marketplace orders" },
    { label: "Payment review", value: counts.review, icon: CreditCard, tab: "orders" as const, note: "Awaiting verification" },
    { label: "Ready to deliver", value: counts.delivery, icon: Boxes, tab: "orders" as const, note: "Paid orders" },
  ];

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden border-b border-border pb-7 pt-2">
        <div className="absolute inset-y-0 right-0 hidden w-1/3 border-l border-border/50 bg-gradient-to-br from-gmail-border/10 via-transparent to-accent/5 lg:block" />
        <div className="relative max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 text-xs font-semibold uppercase text-accent"><ChartNoAxesCombined className="h-4 w-4" />Commerce console</div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Super Admin</h1>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">Manage the digital catalog, orders, customers, and storefront from one dedicated workspace.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button type="button" onClick={() => onChangeTab("products")}><Package className="h-4 w-4" />Add a product</Button>
            <Button type="button" variant="outline" onClick={() => onChangeTab("orders")}><ShoppingCart className="h-4 w-4" />Review orders</Button>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3"><div><h2 className="font-display text-lg font-bold">Store activity</h2><p className="mt-1 text-sm text-muted-foreground">Live counts from your marketplace records.</p></div><span className="text-xs text-muted-foreground">Updated just now</span></div>
        {loading ? <div className="flex justify-center py-10"><LoaderCircle className="h-6 w-6 animate-spin text-accent" /></div> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {stats.map((stat) => <Button key={stat.label} type="button" variant="ghost" onClick={() => onChangeTab(stat.tab)} className="group h-auto min-h-32 justify-start rounded-md border border-border bg-card/60 p-4 text-left transition-colors hover:border-accent/40 hover:bg-card">
            <div className="flex w-full items-start justify-between"><span className="flex h-9 w-9 items-center justify-center rounded-sm bg-accent/10 text-accent"><stat.icon className="h-4 w-4" /></span><ArrowUpRight className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-accent" /></div>
            <span className="mt-4 block text-2xl font-bold tabular-nums">{stat.value}</span><span className="mt-0.5 block text-sm font-medium">{stat.label}</span><span className="mt-1 block text-xs text-muted-foreground">{stat.note}</span>
          </Button>)}
        </div>}
      </section>

      {(counts.review > 0 || counts.delivery > 0) && <section className="flex flex-col gap-3 border-y border-border py-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3"><span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-destructive/10 text-destructive"><CircleAlert className="h-4 w-4" /></span><div><h2 className="font-semibold">Attention needed</h2><p className="mt-1 text-sm text-muted-foreground">{counts.review ? `${counts.review} payment${counts.review === 1 ? "" : "s"} awaiting review` : "All manual payments are reviewed"}{counts.delivery ? ` · ${counts.delivery} paid order${counts.delivery === 1 ? "" : "s"} need delivery` : ""}</p></div></div>
        <Button type="button" variant="outline" onClick={() => onChangeTab("orders")}>Open orders<ArrowUpRight className="h-4 w-4" /></Button>
      </section>}

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3"><h2 className="font-display text-lg font-bold">Storefront setup</h2><p className="text-sm text-muted-foreground">Publish your catalog, organize categories, and maintain clear delivery instructions.</p><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => onChangeTab("categories")}>Categories</Button><Button type="button" variant="outline" onClick={() => onChangeTab("promotions")}><Megaphone className="h-4 w-4" />Promotions</Button><Button type="button" variant="outline" onClick={() => onChangeTab("settings")}>Payment instructions</Button></div></div>
        <div className="space-y-3 border-l-0 border-border lg:border-l lg:pl-6"><h2 className="font-display text-lg font-bold">Customer reach</h2><p className="text-sm text-muted-foreground">Published product pages are immediately visible in the marketplace.</p><Button type="button" variant="link" className="px-0 text-accent" onClick={() => window.open("/marketplace", "_self")}>Open customer storefront<ArrowUpRight className="h-4 w-4" /></Button></div>
      </section>
    </div>
  );
};

const SuperAdmin = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [access, setAccess] = useState<"checking" | "allowed" | "denied">("checking");
  const requestedTab = params.get("tab");
  const activeTab = useMemo<TabKey>(() => navigation.some((item) => item.key === requestedTab) ? requestedTab as TabKey : "overview", [requestedTab]);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        if (active) { setAccess("denied"); navigate("/login", { replace: true }); }
        return;
      }
      const { data, error } = await supabase.rpc("is_admin", { _user_id: session.user.id });
      if (!active) return;
      if (error || data !== true) {
        setAccess("denied");
        toast.error("Super Admin access is restricted");
        navigate("/dashboard", { replace: true });
        return;
      }
      setAccess("allowed");
    };
    void verify();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) { setAccess("denied"); navigate("/login", { replace: true }); }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, [navigate]);

  const changeTab = (tab: TabKey) => setParams((current) => { const next = new URLSearchParams(current); if (tab === "overview") next.delete("tab"); else next.set("tab", tab); return next; });

  if (access !== "allowed") return <div className="flex min-h-screen items-center justify-center bg-background"><LoaderCircle className="h-7 w-7 animate-spin text-accent" /></div>;

  const activeLabel = navigation.find((item) => item.key === activeTab)?.label ?? "Overview";
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="min-w-0"><p className="font-display text-sm font-bold sm:text-base">ToolsBazzar <span className="text-accent">/</span> Super Admin</p><p className="hidden text-xs text-muted-foreground sm:block">Marketplace operations</p></div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2"><Button type="button" variant="outline" size="sm" className="px-2 sm:px-3" onClick={() => navigate("/marketplace")}>Storefront</Button><Button type="button" variant="ghost" size="sm" className="px-2 sm:px-3" onClick={() => navigate("/admin")}><span className="sm:hidden">Admin</span><span className="hidden sm:inline">Existing Admin</span></Button></div>
        </div>
      </header>
      <div className="mx-auto flex max-w-[1600px]">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col border-r border-border p-3 md:flex">
          <div className="space-y-1">{navigation.map(({ key, label, icon: Icon }) => <Button key={key} type="button" variant="ghost" onClick={() => changeTab(key)} className={`w-full justify-start gap-3 ${activeTab === key ? "admin-nav-active" : "text-muted-foreground"}`}><Icon className="h-4 w-4" />{label}</Button>)}</div>
          <div className="mt-auto space-y-2 border-t border-border pt-3"><Button type="button" variant="outline" className="w-full justify-start" onClick={() => navigate("/marketplace")}>View customer store</Button><Button type="button" variant="ghost" className="w-full justify-start text-muted-foreground" onClick={() => navigate("/admin")}>Back to Admin Panel</Button></div>
        </aside>
        <main className="min-w-0 flex-1 px-4 pb-16 pt-5 sm:px-6 sm:pt-7 md:pb-10">
          <div className="mb-6 flex items-end justify-between border-b border-border pb-4"><div><p className="text-xs font-semibold uppercase text-accent">ToolsBazzar Store</p><h1 className="mt-1 font-display text-xl font-bold sm:text-2xl">{activeLabel}</h1></div><span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex"><span className="h-2 w-2 rounded-full bg-accent" />Secure administrator session</span></div>
          <nav className="mb-6 grid grid-cols-2 gap-2 border-b border-border pb-4 sm:grid-cols-3 md:hidden" aria-label="Super Admin sections">{navigation.map(({ key, label, icon: Icon }) => <Button key={key} type="button" variant={activeTab === key ? "secondary" : "ghost"} size="sm" aria-current={activeTab === key ? "page" : undefined} onClick={() => changeTab(key)} className="h-auto min-h-11 min-w-0 justify-start whitespace-normal px-2 py-2 text-left"><Icon className="h-4 w-4 shrink-0" /><span className="min-w-0">{label}</span></Button>)}</nav>
          {activeTab === "overview" && <SuperAdminOverview onChangeTab={changeTab} />}
          {activeTab === "products" && <ProductsManagement />}
          {activeTab === "categories" && <CategoriesManagement />}
          {activeTab === "orders" && <OrdersManagement />}
          {activeTab === "paymentSettings" && <PaymentSettingsManagement />}
          {activeTab === "customers" && <CustomersManagement />}
          {activeTab === "promotions" && <StorefrontControls mode="promotions" />}
          {activeTab === "settings" && <StorefrontControls mode="settings" />}
        </main>
      </div>
    </div>
  );
};

export default SuperAdmin;