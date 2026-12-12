import { useNavigate } from "react-router-dom";
import { ArrowRight, CalendarDays, HeartHandshake, PackageCheck, Sparkles, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import StoreHeader from "@/components/marketplace/StoreHeader";
import { StoreCartProvider } from "@/components/marketplace/StoreCartProvider";

const AboutContent = () => {
  const navigate = useNavigate();
  const facts = [
    { label: "Founded", value: "March 23, 2026", icon: CalendarDays },
    { label: "Trusted customers", value: "300+", icon: UsersRound },
    { label: "Digital products sold", value: "1,500+", icon: PackageCheck },
  ];
  return (
    <div className="min-h-screen bg-background pb-16 text-foreground md:pb-0">
      <StoreHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
        <section className="border-b border-border pb-9 sm:pb-12">
          <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase text-accent"><Sparkles className="h-4 w-4" />Our story</p>
          <h1 className="font-display text-4xl font-bold sm:text-6xl">ToolsBazzar</h1>
          <p className="mt-4 max-w-3xl font-display text-xl font-semibold text-muted-foreground sm:text-2xl">More Than a Marketplace. Your Digital Growth Partner.</p>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">ToolsBazzar brings together affordable digital products and reliable customer service, helping people find the tools and subscriptions that fit their needs.</p>
        </section>
        <section className="grid gap-0 border-b border-border py-5 sm:grid-cols-3">{facts.map(({ label, value, icon: Icon }) => <div key={label} className="flex items-center gap-3 border-b border-border py-4 last:border-0 sm:border-b-0 sm:border-r sm:px-5 sm:first:pl-0 sm:last:border-0"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-accent/10 text-accent"><Icon className="h-5 w-5" /></span><div><p className="font-display text-xl font-bold">{value}</p><p className="mt-0.5 text-xs text-muted-foreground">{label}</p></div></div>)}</section>
        <section className="grid gap-8 py-9 md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.65fr)] md:py-12">
          <div><p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase text-accent"><HeartHandshake className="h-4 w-4" />What we do</p><h2 className="font-display text-2xl font-bold">Digital essentials, with people behind them.</h2><p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">Our collection spans AI tools, OTT subscriptions, premium software, and other digital products. We focus on fair access, clear information, and customer support that stays available when questions come up.</p><Button type="button" className="mt-5" onClick={() => navigate("/marketplace")}>Explore the marketplace<ArrowRight className="h-4 w-4" /></Button></div>
          <div className="border-l-2 border-accent py-2 pl-4"><p className="text-xs font-semibold uppercase text-accent">Our mission</p><p className="mt-3 font-display text-lg font-semibold">Provide affordable digital products and reliable customer service.</p><p className="mt-3 text-sm text-muted-foreground">A marketplace should make it easier to choose, purchase, and get help—not harder.</p></div>
        </section>
      </main>
    </div>
  );
};

const About = () => <StoreCartProvider><AboutContent /></StoreCartProvider>;

export default About;