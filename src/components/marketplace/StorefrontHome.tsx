import { useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, ArrowUpRight, BadgeCheck, Box, BriefcaseBusiness, ChevronRight,
  CircleDollarSign, Code2, Headphones, HeartHandshake, Layers3, LoaderCircle,
  Monitor, PackageCheck, PlayCircle, Search, ShieldCheck, ShoppingBag, Sparkles,
  Tv, Wrench, Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import StoreHeader from "@/components/marketplace/StoreHeader";
import StoreFooter from "@/components/marketplace/StoreFooter";
import { useStoreCart } from "@/components/marketplace/StoreCartProvider";
import { formatInr, getMarketplaceImageUrl, isInStock, slugify, type MarketplaceCategory, type MarketplaceProduct, type MarketplaceVariant } from "@/lib/marketplace";
import { getStorefrontBadges, getStorefrontProductSections, isValidMarketplaceDeal, type StorefrontProduct } from "@/lib/storefront";
import { readMarketplaceSettingText } from "@/lib/marketplace-payment";
import { toast } from "sonner";

type StorefrontData = { products: StorefrontProduct[]; categories: MarketplaceCategory[]; settings: Record<string, string> };

const readSettings = async () => {
  const { data, error } = await supabase.from("marketplace_storefront_settings").select("key,value").eq("is_public", true);
  if (error) throw error;
  return Object.fromEntries((data ?? []).map(({ key, value }) => [key, readMarketplaceSettingText(value)]));
};

const loadStorefrontData = async (): Promise<StorefrontData> => {
  const [productResult, categoryResult, settings] = await Promise.all([
    supabase.from("marketplace_products").select("*").eq("status", "published").order("featured", { ascending: false }).order("created_at", { ascending: false }).limit(100),
    supabase.from("marketplace_categories").select("*").eq("is_active", true).order("sort_order").order("name"),
    readSettings(),
  ]);
  const error = productResult.error ?? categoryResult.error;
  if (error) throw error;
  const products = productResult.data ?? [];
  const productIds = products.map((product) => product.id);
  const variantResult = productIds.length
    ? await supabase.from("marketplace_product_variants").select("*").in("product_id", productIds).order("sort_order")
    : { data: [], error: null };
  if (variantResult.error) throw variantResult.error;

  const categories = categoryResult.data ?? [];
  const categoryMap = new Map(categories.map((category) => [category.id, category.name]));
  const variantsByProduct = new Map<string, MarketplaceVariant[]>();
  for (const variant of variantResult.data ?? []) variantsByProduct.set(variant.product_id, [...(variantsByProduct.get(variant.product_id) ?? []), variant]);
  const hydratedProducts = await Promise.all(products.map(async (product) => ({
    ...product,
    imageSigned: product.image_url ? await getMarketplaceImageUrl(product.image_url) : null,
    variants: variantsByProduct.get(product.id) ?? [],
    categoryName: product.category_id ? categoryMap.get(product.category_id) ?? null : null,
  })));
  return { products: hydratedProducts, categories, settings };
};

const categoryIcon = (name: string) => {
  const value = name.toLowerCase();
  if (value.includes("ai")) return Sparkles;
  if (value.includes("ott") || value.includes("stream")) return Tv;
  if (value.includes("design")) return Layers3;
  if (value.includes("develop") || value.includes("code")) return Code2;
  if (value.includes("productivity")) return Zap;
  if (value.includes("software")) return Monitor;
  if (value.includes("tool")) return Wrench;
  return Box;
};

const StoreProductCard = ({ product }: { product: StorefrontProduct }) => {
  const navigate = useNavigate();
  const { addItem } = useStoreCart();
  const lowestVariant = product.variants.reduce<(typeof product.variants)[number] | null>((lowest, variant) => !lowest || variant.price < lowest.price ? variant : lowest, null);
  const price = lowestVariant?.price ?? product.price;
  const compareAt = lowestVariant?.compare_at_price ?? product.compare_at_price;
  const validity = lowestVariant?.validity_days ?? product.validity_days;
  const inStock = product.variants.length ? product.variants.some((variant) => isInStock(variant.stock_quantity)) : isInStock(product.stock_quantity);
  const badges = getStorefrontBadges(product).slice(0, 3);
  const discount = isValidMarketplaceDeal(price, compareAt) ? Math.round((1 - price / (compareAt ?? price)) * 100) : 0;
  const openDetails = () => navigate(`/marketplace/product/${product.slug}`);

  return (
    <article className="store-product-card group overflow-hidden rounded-2xl border border-border/80 bg-card/80">
      <button type="button" className="block w-full text-left" onClick={openDetails} aria-label={`View ${product.name}`}>
        <div className="relative aspect-[1.24] overflow-hidden bg-muted/50">
          {product.imageSigned ? <img src={product.imageSigned} alt={product.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.035]" /> : <div className="flex h-full flex-col items-center justify-center gap-2 text-primary"><Sparkles className="h-9 w-9" /><span className="text-xs font-semibold uppercase tracking-wide">Digital product</span></div>}
          <div className="absolute inset-x-3 top-3 flex flex-wrap gap-1.5">{badges.map((badge) => <span key={badge} className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md ${badge === "Out of Stock" ? "border-destructive/30 bg-background/85 text-destructive" : "border-border/70 bg-background/85 text-foreground"}`}>{badge}</span>)}</div>
          {product.categoryName && <span className="absolute bottom-3 left-3 rounded-full border border-border/70 bg-background/85 px-2.5 py-1 text-[10px] font-medium text-foreground backdrop-blur-md">{product.categoryName}</span>}
        </div>
        <div className="space-y-2.5 p-4">
          <h3 className="line-clamp-1 font-display text-base font-bold">{product.name}</h3>
          <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">{product.short_description || "See the product page for full details and delivery terms."}</p>
          <div className="flex flex-wrap items-end justify-between gap-2 border-t border-border/70 pt-3">
            <div><p className="font-display text-lg font-bold">{product.variants.length ? `From ${formatInr(price)}` : formatInr(price)}</p>{discount > 0 && <p className="text-xs text-muted-foreground"><span className="line-through">{formatInr(compareAt ?? 0)}</span><span className="ml-2 font-semibold text-primary">{discount}% off</span></p>}</div>
            <span className={`text-xs ${inStock ? "text-muted-foreground" : "text-destructive"}`}>{inStock ? (product.stock_quantity === null && !product.variants.length ? "Available" : "In stock") : "Out of stock"}</span>
          </div>
          <div className="flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            {validity !== null && <span>{validity} day{validity === 1 ? "" : "s"} validity</span>}
            {product.warranty_details && <span className="line-clamp-1">Warranty available</span>}
          </div>
          {product.warranty_details && <p className="line-clamp-1 text-xs text-muted-foreground" title={product.warranty_details}>Warranty: {product.warranty_details}</p>}
        </div>
      </button>
      <div className="grid grid-cols-2 gap-2 border-t border-border/70 p-3">
        <Button type="button" variant="outline" size="sm" className="w-full whitespace-nowrap" disabled={!inStock} onClick={() => {
          if (product.variants.length) { openDetails(); return; }
          addItem(product.id);
          toast.success("Added to your cart");
        }}>{product.variants.length ? "Choose option" : "Add to cart"}</Button>
        <Button type="button" size="sm" className="w-full whitespace-nowrap" disabled={!inStock} onClick={() => {
          if (product.variants.length) { openDetails(); return; }
          addItem(product.id);
          navigate("/marketplace/cart");
        }}>Buy now<ArrowRight className="h-3.5 w-3.5" /></Button>
      </div>
    </article>
  );
};

const productSections = [
  { key: "featured", title: "Featured products", description: "Handpicked listings from the live catalog.", path: "/marketplace?featured=true" },
  { key: "trending", title: "Trending now", description: "Products tagged as trending by the store team.", path: "/marketplace?tag=trending" },
  { key: "bestSellers", title: "Best sellers", description: "Listings marked as best sellers in the catalog.", path: "/marketplace?tag=best-seller" },
  { key: "latest", title: "Latest arrivals", description: "Recently published digital products.", path: "/marketplace?sort=latest" },
  { key: "aiTools", title: "AI tools", description: "Explore published AI products.", path: "/marketplace?category=ai-tools" },
  { key: "ott", title: "OTT subscriptions", description: "Published streaming and subscription listings.", path: "/marketplace?category=ott-subscriptions" },
  { key: "deals", title: "Special deals", description: "Only offers with a real original price are shown.", path: "/marketplace?deals=true", id: "special-deals" },
] as const;

const StorefrontHome = () => {
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    if (location.pathname !== "/" || location.hash !== "#support") return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("support")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.hash, location.pathname]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["storefront-home-data"],
    queryFn: loadStorefrontData,
    staleTime: 60_000,
  });
  const products = data?.products ?? [];
  const categories = data?.categories ?? [];
  const settings = data?.settings ?? {};
  const sections = useMemo(() => getStorefrontProductSections(products), [products]);
  const sectionProducts = {
    ...sections,
    ott: sections.ott.filter((product) => sections.deals.some((deal) => deal.id === product.id)),
  };
  const heroProducts = products.filter((product) => !!product.imageSigned).slice(0, 3);
  const achievements = [
    { value: settings.achievement_customers || "300+", label: "Trusted customers", icon: HeartHandshake },
    { value: settings.achievement_products_sold || "1,500+", label: "Digital products sold", icon: PackageCheck },
    { value: settings.achievement_established || "March 23, 2026", label: "Established", icon: BadgeCheck },
    { value: settings.achievement_support || "Dedicated Customer Support", label: "Here when you need us", icon: Headphones },
  ];
  const openLatestDeals = () => {
    if (sections.deals.length) document.getElementById("special-deals")?.scrollIntoView({ behavior: "smooth" });
    else navigate("/marketplace?deals=true");
  };
  const openWhatsApp = (message: string) => window.open(`https://wa.me/919448646624?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");

  return (
    <div className="storefront-theme min-h-screen bg-background pb-[calc(6rem_+_env(safe-area-inset-bottom,0px))] text-foreground md:pb-0">
      <StoreHeader />
      <main>
        <section className="store-hero relative overflow-hidden border-b border-border/60">
          <div className="store-hero-glow store-hero-glow-left" aria-hidden="true" />
          <div className="store-hero-glow store-hero-glow-right" aria-hidden="true" />
          <div className="store-hero-grid mx-auto grid max-w-[1440px] gap-8 px-4 py-14 sm:px-6 sm:py-20 lg:min-h-[690px] lg:grid-cols-[minmax(0,1.05fr)_minmax(23rem,0.95fr)] lg:items-center lg:gap-6 lg:py-16">
            <div className="relative z-10 max-w-2xl">
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-primary"><span className="h-1.5 w-1.5 rounded-full bg-primary" />Your trusted digital marketplace</p>
              <h1 className="max-w-[13ch] font-display text-4xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-[4.35rem]">Premium Digital Tools.<span className="store-gradient-text block">Smarter Prices.</span></h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">Discover premium AI tools, OTT subscriptions, software and digital products at affordable prices — all in one trusted marketplace.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button type="button" size="lg" className="h-12 px-6" onClick={() => navigate("/marketplace")}>Explore Marketplace<ArrowRight className="h-4 w-4" /></Button>
                <Button type="button" size="lg" variant="outline" className="h-12 px-6" onClick={openLatestDeals}><Sparkles className="h-4 w-4" />View Latest Deals</Button>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-primary" />Human-verified payments</span>
                <span className="inline-flex items-center gap-1.5"><PackageCheck className="h-4 w-4 text-primary" />Digital product delivery</span>
              </div>
            </div>

            <div className="store-hero-art relative mx-auto h-[330px] w-full max-w-[560px] sm:h-[440px] lg:h-[520px]" aria-label="Abstract illustration of digital tools and subscriptions">
              <div className="store-orbit store-orbit-one" aria-hidden="true" />
              <div className="store-orbit store-orbit-two" aria-hidden="true" />
              <div className="store-art-core"><div className="store-core-mark"><Sparkles className="h-10 w-10" /></div><span>Digital, simplified</span></div>
              <div className="store-art-pill store-art-pill-top"><Zap className="h-4 w-4" />AI tools</div>
              <div className="store-art-pill store-art-pill-bottom"><Tv className="h-4 w-4" />Subscriptions</div>
              {heroProducts.length ? heroProducts.map((product, index) => <button key={product.id} type="button" onClick={() => navigate(`/marketplace/product/${product.slug}`)} className={`store-art-product store-art-product-${index + 1}`} aria-label={`View ${product.name}`}>
                <img src={product.imageSigned ?? undefined} alt="" />
                <span className="store-art-product-name">{product.name}</span>
                <span className="store-art-product-price">{formatInr(product.price)}</span>
              </button>) : <>
                <div className="store-art-product store-art-product-1"><span className="store-art-icon"><Sparkles className="h-6 w-6" /></span><span className="store-art-product-name">AI tools</span></div>
                <div className="store-art-product store-art-product-2"><span className="store-art-icon"><Monitor className="h-6 w-6" /></span><span className="store-art-product-name">Software</span></div>
                <div className="store-art-product store-art-product-3"><span className="store-art-icon"><PlayCircle className="h-6 w-6" /></span><span className="store-art-product-name">Digital access</span></div>
              </>}
              <div className="store-art-dot store-art-dot-one" aria-hidden="true" />
              <div className="store-art-dot store-art-dot-two" aria-hidden="true" />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10" aria-label="ToolsBazzar achievements">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {achievements.map(({ value, label, icon: Icon }) => <article key={label} className="store-stat-card flex min-h-24 items-center gap-3 rounded-2xl border border-border/80 bg-card/70 p-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span><div className="min-w-0"><p className="font-display text-lg font-bold leading-tight">{value}</p><p className="mt-1 text-xs text-muted-foreground">{label}</p></div></article>)}
          </div>
        </section>

        {categories.length > 0 && <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-12">
          <div className="mb-6 flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Browse the collection</p><h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">Shop by category</h2></div><Button type="button" variant="ghost" onClick={() => navigate("/marketplace")} className="hidden sm:inline-flex">All products<ArrowUpRight className="h-4 w-4" /></Button></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((category) => {
              const Icon = categoryIcon(category.name);
              const count = products.filter((product) => product.category_id === category.id).length;
              return <button key={category.id} type="button" onClick={() => navigate(`/marketplace?category=${encodeURIComponent(category.slug || slugify(category.name))}`)} className="store-category-card group flex min-h-36 flex-col justify-between rounded-2xl border border-border/80 bg-card/70 p-5 text-left">
                <div className="flex items-start justify-between"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span><ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" /></div>
                <div><p className="font-display text-base font-bold">{category.name}</p><p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{category.description || `${count} published product${count === 1 ? "" : "s"}`}</p></div>
              </button>;
            })}
          </div>
        </section>}

        <div className="mx-auto max-w-[1440px] space-y-14 px-4 py-10 sm:px-6 sm:py-14 lg:space-y-20">
          {isLoading ? <section className="flex min-h-40 items-center justify-center"><LoaderCircle className="h-7 w-7 animate-spin text-primary" /></section> : error ? <section role="alert" className="rounded-2xl border border-destructive/30 bg-card/60 p-8 text-center"><h2 className="font-display text-xl font-bold">The product collection could not be loaded</h2><p className="mt-2 text-sm text-muted-foreground">Please try again in a moment.</p><Button type="button" variant="outline" className="mt-4" onClick={() => void refetch()}>Reload products</Button></section> : productSections.map((section) => {
            const productsInSection = sectionProducts[section.key];
            if (!productsInSection.length) return null;
            const displayProducts = productsInSection.slice(0, 4);
            return <section key={section.key} id={"id" in section ? section.id : undefined}>
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">ToolsBazzar collection</p><h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">{section.title}</h2><p className="mt-2 text-sm text-muted-foreground">{section.description}</p></div><Button type="button" variant="ghost" onClick={() => navigate(section.path)} className="shrink-0">View all<ArrowUpRight className="h-4 w-4" /></Button></div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{displayProducts.map((product) => <StoreProductCard key={product.id} product={product} />)}</div>
            </section>;
          })}
        </div>

        <section className="border-y border-border/60 bg-card/30">
          <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16">
            <div className="mx-auto mb-8 max-w-2xl text-center"><p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">A clear path from browse to delivery</p><h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">How ToolsBazzar works</h2></div>
            <div className="grid gap-3 md:grid-cols-4">
              {[
                { title: "Choose your product", text: "Browse premium AI tools, software and digital subscriptions.", icon: Search },
                { title: "Place your order", text: "Select your preferred plan and proceed to checkout.", icon: ShoppingBag },
                { title: "Complete payment", text: "Pay using the provided UPI details and submit your transaction reference.", icon: CircleDollarSign },
                { title: "Receive your product", text: "Access your digital product after payment verification and delivery.", icon: PackageCheck },
              ].map(({ title, text, icon: Icon }, index) => <article key={title} className="store-step-card relative rounded-2xl border border-border/80 bg-card/80 p-5"><div className="flex items-center justify-between"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span><span className="font-display text-3xl font-bold text-primary/35">0{index + 1}</span></div><h3 className="mt-5 font-display text-base font-bold">{title}</h3><p className="mt-2 text-sm text-muted-foreground">{text}</p></article>)}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16">
          <div className="mb-7 max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">The ToolsBazzar difference</p><h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">Everything digital, with clarity at every step.</h2></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { title: "Affordable pricing", text: "See clear prices and any valid original price before you order.", icon: CircleDollarSign },
              { title: "A wide digital selection", text: "Browse AI tools, subscriptions, software and more as the catalog grows.", icon: Layers3 },
              { title: "Customer support", text: "Reach the ToolsBazzar team through the configured support channel.", icon: Headphones },
              { title: "Transparent product information", text: "Review product details, validity and warranty information where provided.", icon: BadgeCheck },
              { title: "Convenient digital delivery", text: "Your order and delivery details stay available in your account.", icon: PackageCheck },
              { title: "Manual payment review", text: "UPI references are checked by an administrator before delivery.", icon: ShieldCheck },
            ].map(({ title, text, icon: Icon }) => <article key={title} className="store-benefit-card flex gap-4 rounded-2xl border border-border/80 bg-card/70 p-5"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span><div><h3 className="font-display text-base font-bold">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{text}</p></div></article>)}
          </div>
        </section>

        <section className="store-about-band border-y border-border/60 bg-card/30">
          <div className="mx-auto grid max-w-[1440px] gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-center">
            <div><p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-primary"><BriefcaseBusiness className="h-4 w-4" />About ToolsBazzar</p><h2 className="mt-3 font-display text-2xl font-bold sm:text-3xl">More Than a Marketplace.<br className="hidden sm:block" /> Your Digital Growth Partner.</h2><p className="mt-4 max-w-3xl text-sm leading-7 text-muted-foreground">Founded on {settings.achievement_established || "March 23, 2026"}, ToolsBazzar is a digital products company dedicated to making premium AI tools, OTT subscriptions, software and digital solutions accessible and affordable. With the trust of {settings.achievement_customers || "300+"} customers and {settings.achievement_products_sold || "1,500+"} digital products sold, we continue to focus on customer satisfaction, transparency and dependable service.</p><Button type="button" variant="outline" className="mt-5" onClick={() => navigate("/about")}>Learn more<ArrowRight className="h-4 w-4" /></Button></div>
            <div className="rounded-2xl border border-primary/20 bg-background/70 p-5"><p className="text-xs font-semibold uppercase tracking-wide text-primary">Our promise</p><p className="mt-3 font-display text-xl font-bold">Clear choices. Human review. Support when you need it.</p><p className="mt-2 text-sm text-muted-foreground">Product information and availability are shown from the current catalog. Payment is not approved by an uploaded screenshot alone.</p></div>
          </div>
        </section>

        <section id="support" className="mx-auto max-w-[1440px] scroll-mt-24 px-4 py-12 sm:px-6 sm:py-16">
          <div className="store-support-banner rounded-3xl border border-primary/20 p-5 sm:p-8 lg:p-10">
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)] lg:items-center">
              <div><p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Customer Care</p><h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">Need Help? We’re Here for You.</h2><p className="mt-3 max-w-xl text-sm text-muted-foreground">Questions about an order, payment review or digital delivery? Get in touch through ToolsBazzar’s support channel.</p><Button type="button" className="mt-5" onClick={() => openWhatsApp("Hi ToolsBazzar Support, I need help with my order.")}><Headphones className="h-4 w-4" />WhatsApp Support</Button></div>
              <div className="grid gap-2 sm:grid-cols-2">
                <button type="button" onClick={() => navigate("/about")} className="store-support-link"><HeartHandshake className="h-5 w-5 text-primary" /><span><b>Contact us</b><small>Speak with our team</small></span><ChevronRight className="ml-auto h-4 w-4" /></button>
                <button type="button" onClick={() => document.getElementById("support-faq")?.scrollIntoView({ behavior: "smooth" })} className="store-support-link"><PlayCircle className="h-5 w-5 text-primary" /><span><b>Frequently asked</b><small>Payment and delivery help</small></span><ChevronRight className="ml-auto h-4 w-4" /></button>
                <button type="button" onClick={() => navigate("/marketplace/account")} className="store-support-link sm:col-span-2"><PackageCheck className="h-5 w-5 text-primary" /><span><b>Order support</b><small>View your orders and delivery status</small></span><ChevronRight className="ml-auto h-4 w-4" /></button>
              </div>
            </div>
            <div id="support-faq" className="mt-8 grid gap-3 border-t border-border/70 pt-6 sm:grid-cols-3">
              <div><p className="text-sm font-semibold">When is a payment approved?</p><p className="mt-1 text-xs leading-5 text-muted-foreground">An administrator checks the payment independently. A screenshot or reference alone does not approve it.</p></div>
              <div><p className="text-sm font-semibold">Where can I see my order?</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Sign in and open My Orders to check its current payment and delivery status.</p></div>
              <div><p className="text-sm font-semibold">When is digital delivery available?</p><p className="mt-1 text-xs leading-5 text-muted-foreground">After payment is verified and the product’s delivery details have been saved.</p></div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1440px] px-4 pb-14 sm:px-6 sm:pb-20">
          <div className="store-final-cta flex flex-col gap-5 rounded-3xl border border-border bg-card/75 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-9"><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Explore with confidence</p><h2 className="mt-2 font-display text-2xl font-bold">Your next digital essential is waiting.</h2><p className="mt-2 text-sm text-muted-foreground">Browse real, published listings from the ToolsBazzar catalog.</p></div><Button type="button" size="lg" onClick={() => navigate("/marketplace")}>Explore Marketplace<ArrowRight className="h-4 w-4" /></Button></div>
        </section>
      </main>
      <StoreFooter />
    </div>
  );
};

export default StorefrontHome;