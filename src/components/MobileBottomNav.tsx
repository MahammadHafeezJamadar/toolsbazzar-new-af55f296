import { useLocation, useNavigate } from "react-router-dom";
import { House, LayoutDashboard, ShoppingBag, ShoppingCart, UserRound } from "lucide-react";
import { useStoreCart } from "@/components/marketplace/StoreCartProvider";

const MobileBottomNav = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { itemCount } = useStoreCart();

  if (location.pathname.startsWith("/admin") || location.pathname.startsWith("/super-admin")) return null;

  const items = [
    { label: "Home", icon: House, path: "/" },
    { label: "Products", icon: ShoppingBag, path: "/marketplace" },
    { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
    { label: "Cart", icon: ShoppingCart, path: "/marketplace/cart" },
    { label: "Profile", icon: UserRound, path: "/profile" },
  ];

  const isActive = (path: string) => {
    if (path === "/") return location.pathname === "/" && location.hash !== "#support";
    if (path === "/marketplace") {
      return location.pathname.startsWith("/marketplace") &&
        !["/marketplace/cart", "/marketplace/checkout", "/marketplace/account"].includes(location.pathname);
    }
    if (path === "/marketplace/cart") {
      return location.pathname === "/marketplace/cart" || location.pathname === "/marketplace/checkout";
    }
    return location.pathname === path;
  };

  return (
    <nav
      aria-label="Customer bottom navigation"
      className="storefront-theme fixed inset-x-0 z-[100] px-3 md:hidden"
      style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 10px)" }}
    >
      <div className="mx-auto grid h-[68px] w-full max-w-[500px] grid-cols-5 items-stretch rounded-[22px] border border-border/80 bg-background/90 p-1 shadow-[0_12px_36px_-14px_rgba(0,0,0,0.8)] backdrop-blur-xl">
        {items.map((item) => {
          const active = isActive(item.path);
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              aria-label={item.label === "Cart" ? `Cart, ${itemCount} ${itemCount === 1 ? "item" : "items"}` : item.label}
              aria-current={active ? "page" : undefined}
              onClick={() => navigate(item.path)}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-[17px] bg-transparent px-0 py-2 text-[10px] font-medium leading-none transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background ${active ? "bg-primary/10 text-primary" : "text-muted-foreground"}`}
            >
              <span className={`absolute left-1/2 top-1 h-1 w-5 -translate-x-1/2 rounded-full bg-primary transition-opacity duration-200 ${active ? "opacity-100" : "opacity-0"}`} aria-hidden="true" />
              <span className="relative flex h-6 w-7 items-center justify-center">
                <Icon className="h-[19px] w-[19px] shrink-0" strokeWidth={1.9} aria-hidden="true" />
                {item.label === "Cart" && (
                  <span aria-hidden="true" className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border border-background bg-primary px-1 text-[9px] font-bold leading-none text-primary-foreground shadow-sm">
                    {itemCount > 99 ? "99+" : itemCount}
                  </span>
                )}
              </span>
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
