import { useLocation, useNavigate } from "react-router-dom";
import { Home, ShoppingBag, Headphones, LayoutDashboard, User, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";

const MobileBottomNav = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setLoggedIn(!!session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => setLoggedIn(!!session));
    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const items = [
    { label: "Home", icon: Home, path: "/" },
    { label: "Products", icon: ShoppingBag, path: "/marketplace" },
    { label: "Support", icon: Headphones, path: "/#support" },
    { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
    { label: "Profile", icon: User, path: "/profile" },
  ];

  // Keep the customer navigation on every customer page; admin areas have their own navigation.
  if (location.pathname.startsWith("/admin") || location.pathname.startsWith("/super-admin")) return null;

  const isActive = (path: string) => {
    if (path === "/") return location.pathname === "/" && location.hash !== "#support";
    if (path === "/marketplace") return location.pathname === "/marketplace" || location.pathname.startsWith("/marketplace/");
    if (path === "/#support") return location.pathname === "/" && location.hash === "#support";
    return location.pathname === path;
  };

  return (
    <div
      aria-label="Mobile navigation"
      role="navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-[100] flex items-center justify-around"
      style={{
        backgroundColor: "#0f0f0f",
        borderTop: "1px solid #1e1e1e",
        height: 60,
      }}
    >
      {items.map((item) => {
        const active = isActive(item.path);
        return (
          <button
            type="button"
            key={item.label}
            aria-current={active ? "page" : undefined}
            onClick={() => {
              if (item.path === "/#support" && location.pathname === "/" && location.hash === "#support") {
                document.getElementById("support")?.scrollIntoView({ behavior: "smooth", block: "start" });
              } else navigate(item.path);
            }}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full bg-transparent border-0 cursor-pointer transition-colors"
            style={{ color: active ? "#22d3ee" : "#6b7280" }}
          >
            <item.icon size={22} />
            <span className="text-[10px] font-medium">{item.label}</span>
          </button>
        );
      })}

      {loggedIn ? (
        <button
          type="button"
          aria-label="Log out"
          onClick={handleLogout}
          className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full bg-transparent border-0 cursor-pointer transition-colors"
          style={{ color: "#ef4444" }}
        >
          <LogOut size={22} />
          <span className="text-[10px] font-medium">Logout</span>
        </button>
      ) : (
        <button
          type="button"
          aria-label="Login"
          onClick={() => navigate("/login")}
          className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full bg-transparent border-0 cursor-pointer transition-colors"
          style={{ color: location.pathname === "/login" ? "#22d3ee" : "#6b7280" }}
        >
          <User size={22} />
          <span className="text-[10px] font-medium">Login</span>
        </button>
      )}
    </div>
  );
};

export default MobileBottomNav;
