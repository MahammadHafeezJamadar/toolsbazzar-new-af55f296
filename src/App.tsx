import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import MobileBottomNav from "./components/MobileBottomNav";
import { StoreCartProvider } from "./components/marketplace/StoreCartProvider";

import Index from "./pages/Index";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Admin from "./pages/Admin";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminFinance from "./pages/admin/AdminFinance";
import AdminAnalytics from "./pages/admin/AdminAnalytics";
import AdminGmail from "./pages/admin/AdminGmail";
import ReferAndEarn from "./pages/ReferAndEarn";
import ProfilePage from "./pages/ProfilePage";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";
import Downloads from "./pages/Downloads";
import SuperAdmin from "./pages/SuperAdmin";
import Marketplace from "./pages/Marketplace";
import About from "./pages/About";
import Terms from "./pages/Terms";

const queryClient = new QueryClient();

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} storageKey="toolsbazzar-theme">
    <StoreCartProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/finance" element={<AdminFinance />} />
              <Route path="/admin/analytics" element={<AdminAnalytics />} />
              <Route path="/admin/gmail" element={<AdminGmail />} />
              <Route path="/refer" element={<ReferAndEarn />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/downloads" element={<Downloads />} />
              <Route path="/super-admin/*" element={<SuperAdmin />} />
              <Route path="/marketplace/*" element={<Marketplace />} />
              <Route path="/about" element={<About />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            <MobileBottomNav />
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </StoreCartProvider>
  </ThemeProvider>
);

export default App;
