import { useNavigate } from "react-router-dom";
import { ArrowRight, CalendarDays, HeartHandshake, PackageCheck, Sparkles, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import StoreHeader from "@/components/marketplace/StoreHeader";
import StoreFooter from "@/components/marketplace/StoreFooter";

const AboutContent = () => {
  const navigate = useNavigate();
  return (
    <div className="storefront-theme min-h-screen bg-background pb-[calc(6rem_+_env(safe-area-inset-bottom,0px))] text-foreground md:pb-0">
      <StoreHeader />
      <main>
        <section className="store-hero relative overflow-hidden border-b border-border/60">
          <div className="store-hero-glow store-hero-glow-left" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-[1440px] gap-8 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)] lg:items-center">
            <div className="max-w-3xl">
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-primary"><Sparkles className="h-4 w-4" />Our story</p>
              <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">More Than a Marketplace.<span className="store-gradient-text block">Your Digital Growth Partner.</span></h1>
              <p className="mt-5 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">ToolsBazzar brings together AI tools, OTT subscriptions, premium software, and other digital products—backed by a focus on affordability and reliable customer service.</p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Button type="button" size="lg" onClick={() => navigate("/marketplace")}>Explore the marketplace<ArrowRight className="h-4 w-4" /></Button>
                <Button type="button" size="lg" variant="outline" onClick={() => navigate("/#support")}>Contact customer support</Button>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <article className="store-stat-card flex min-h-28 items-center gap-4 rounded-2xl border border-border/80 bg-card/75 p-5"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><CalendarDays className="h-5 w-5" /></span><div><p className="font-display text-xl font-bold">March 23, 2026</p><p className="mt-1 text-xs text-muted-foreground">Founded</p></div></article>
              <article className="store-stat-card flex min-h-28 items-center gap-4 rounded-2xl border border-border/80 bg-card/75 p-5"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><UsersRound className="h-5 w-5" /></span><div><p className="font-display text-xl font-bold">300+</p><p className="mt-1 text-xs text-muted-foreground">Trusted customers</p></div></article>
              <article className="store-stat-card flex min-h-28 items-center gap-4 rounded-2xl border border-border/80 bg-card/75 p-5 sm:col-span-2 lg:col-span-1"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><PackageCheck className="h-5 w-5" /></span><div><p className="font-display text-xl font-bold">1,500+</p><p className="mt-1 text-xs text-muted-foreground">Digital products sold</p></div></article>
            </div>
          </div>
        </section>
        <section className="mx-auto grid max-w-[1440px] gap-4 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-2">
          <article className="store-benefit-card rounded-2xl border border-border/80 bg-card/70 p-6 sm:p-8"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><HeartHandshake className="h-5 w-5" /></span><p className="mt-5 text-xs font-bold uppercase tracking-[0.15em] text-primary">What we do</p><h2 className="mt-2 font-display text-2xl font-bold">Digital essentials, with people behind them.</h2><p className="mt-3 text-sm leading-7 text-muted-foreground">Our collection spans AI tools, OTT subscriptions, premium software, and other digital products. We focus on clear product information, transparent payment review, and customer support.</p></article>
          <article className="store-benefit-card rounded-2xl border border-primary/20 bg-primary/[0.04] p-6 sm:p-8"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Sparkles className="h-5 w-5" /></span><p className="mt-5 text-xs font-bold uppercase tracking-[0.15em] text-primary">Our mission</p><h2 className="mt-2 font-display text-2xl font-bold">Affordable digital products. Reliable customer service.</h2><p className="mt-3 text-sm leading-7 text-muted-foreground">A marketplace should make it easier to choose, purchase, and get help—not harder. That customer-focused approach guides the way we present products and support orders.</p></article>
        </section>
      </main>
      <StoreFooter />
    </div>
  );
};

const About = () => <AboutContent />;

export default About;