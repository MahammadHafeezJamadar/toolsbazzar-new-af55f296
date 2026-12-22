import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Route, Routes, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, Check, ChevronLeft, CircleCheck, Clock3, Heart, ImageIcon, LoaderCircle, Minus, PackageCheck, Plus, Search, ShieldCheck, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { formatInr, getMarketplaceImageUrl, isInStock, isPublicMarketplaceProduct, resolveProductDescription, slugify, type MarketplaceCategory, type MarketplaceDelivery, type MarketplaceOrder, type MarketplaceOrderItem, type MarketplaceProduct, type MarketplaceVariant } from "@/lib/marketplace";
import StoreHeader from "@/components/marketplace/StoreHeader";
import StoreFooter from "@/components/marketplace/StoreFooter";
import MarketplacePaymentSubmission from "@/components/marketplace/MarketplacePaymentSubmission";
import { useStoreCart, type StoreCartLine } from "@/components/marketplace/StoreCartProvider";
import { toast } from "sonner";
import { getStorefrontBadges, isValidMarketplaceDeal, type StorefrontProduct } from "@/lib/storefront";
import { getMarketplacePaymentStatusLabel, readMarketplaceSettingText } from "@/lib/marketplace-payment";

type ProductCardData = MarketplaceProduct & { imageSigned: string | null; variants: MarketplaceVariant[]; categoryName: string | null };
type CartDisplayLine = { line: StoreCartLine; product: MarketplaceProduct | null; variant: MarketplaceVariant | null; imageUrl: string | null; categoryName: string | null; hasVariants: boolean };

const isCartLineAvailable = ({ line, product, variant, hasVariants }: CartDisplayLine): boolean => {
  if (!product || (line.variantId && !variant) || (!line.variantId && hasVariants)) return false;
  const stock = variant ? variant.stock_quantity : product.stock_quantity;
  return isInStock(stock) && (stock === null || line.quantity <= stock);
};

const settingText = (value: unknown): string => readMarketplaceSettingText(value);

const readSettings = async (): Promise<Record<string, string>> => {
  const { data } = await supabase.from("marketplace_storefront_settings").select("key,value").eq("is_public", true);
  return Object.fromEntries((data ?? []).map((row) => [row.key, settingText(row.value)]));
};

const useCartDisplay = (items: StoreCartLine[]) => {
  const [lines, setLines] = useState<CartDisplayLine[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!items.length) {
      setLines([]);
      setLoading(false);
      return () => { active = false; };
    }
    const load = async (showLoading: boolean) => {
      if (showLoading) setLoading(true);
      try {
        const productIds = [...new Set(items.map((item) => item.productId))];
        const [productResult, variantResult] = await Promise.all([
          supabase.from("marketplace_products").select("*").in("id", productIds).eq("status", "published"),
          supabase.from("marketplace_product_variants").select("*").in("product_id", productIds).order("sort_order"),
        ]);
        if (!active) return;
        const failed = productResult.error ?? variantResult.error;
        if (failed) throw failed;
        const products = productResult.data ?? [];
        const variants = variantResult.data ?? [];
        const productMap = new Map(products.map((product) => [product.id, product]));
        const variantMap = new Map(variants.map((variant) => [variant.id, variant]));
        const variantsByProduct = new Map<string, MarketplaceVariant[]>();
        for (const variant of variants) variantsByProduct.set(variant.product_id, [...(variantsByProduct.get(variant.product_id) ?? []), variant]);
        const categoryIds = [...new Set(products.flatMap((product) => product.category_id ? [product.category_id] : []))];
        const categoryResult = categoryIds.length
          ? await supabase.from("marketplace_categories").select("id,name").in("id", categoryIds)
          : { data: [], error: null };
        if (categoryResult.error) throw categoryResult.error;
        const categoryMap = new Map((categoryResult.data ?? []).map((category) => [category.id, category.name]));
        const built = await Promise.all(items.map(async (line) => {
          const product = productMap.get(line.productId) ?? null;
          const variant = line.variantId ? variantMap.get(line.variantId) ?? null : null;
          return {
            line,
            product,
            variant,
            imageUrl: product?.image_url ? await getMarketplaceImageUrl(product.image_url) : null,
            categoryName: product?.category_id ? categoryMap.get(product.category_id) ?? null : null,
            hasVariants: !!product && (variantsByProduct.get(product.id)?.length ?? 0) > 0,
          };
        }));
        if (active) { setLines(built); setLoading(false); }
      } catch {
        if (active) { setLines(items.map((line) => ({ line, product: null, variant: null, imageUrl: null, categoryName: null, hasVariants: false }))); setLoading(false); }
      }
    };
    void load(true);
    const refreshOnFocus = () => { if (document.visibilityState === "visible") void load(false); };
    window.addEventListener("focus", refreshOnFocus);
    return () => { active = false; window.removeEventListener("focus", refreshOnFocus); };
  }, [items]);

  return { lines, loading };
};

const StoreLayout = ({ children }: { children: ReactNode }) => (
  <div className="storefront-theme min-h-screen bg-background pb-[calc(6rem_+_env(safe-area-inset-bottom,0px))] text-foreground md:pb-0">
    <StoreHeader />
    <main className="mx-auto min-h-[calc(100vh-9rem)] max-w-7xl px-4 py-6 sm:px-6 sm:py-9">{children}</main>
    <StoreFooter />
  </div>
);

const ProductCard = ({ product, onOpen, onAdd, onBuy }: { product: ProductCardData; onOpen: () => void; onAdd: () => void; onBuy: () => void }) => {
  const startingVariant = product.variants.reduce<MarketplaceVariant | null>((lowest, variant) => !lowest || variant.price < lowest.price ? variant : lowest, null);
  const optionPrice = startingVariant?.price ?? product.price;
  const compareAtPrice = startingVariant?.compare_at_price ?? product.compare_at_price;
  const discounted = isValidMarketplaceDeal(optionPrice, compareAtPrice);
  const stockCount = product.variants.length ? product.variants.some((variant) => variant.stock_quantity === null) ? null : product.variants.reduce((total, variant) => total + (variant.stock_quantity ?? 0), 0) : product.stock_quantity;
  const available = product.variants.length ? product.variants.some((variant) => isInStock(variant.stock_quantity)) : isInStock(product.stock_quantity);
  const badges = getStorefrontBadges(product as StorefrontProduct).slice(0, 3);
  const validity = startingVariant?.validity_days ?? product.validity_days;
  const discount = discounted ? Math.round((1 - optionPrice / (compareAtPrice ?? optionPrice)) * 100) : 0;
  return (
    <article className="store-product-card group overflow-hidden rounded-2xl border border-border bg-card/70 transition-colors hover:border-primary/40">
      <button type="button" className="block w-full text-left" onClick={onOpen} aria-label={`View ${product.name}`}>
        <div className="relative aspect-[1.24] overflow-hidden bg-muted/50">
          {product.imageSigned ? <img src={product.imageSigned} alt={product.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.035]" /> : <div className="flex h-full flex-col items-center justify-center gap-2 text-primary"><ImageIcon className="h-8 w-8" /><span className="text-xs font-semibold uppercase tracking-wide">Digital product</span></div>}
          <div className="absolute inset-x-3 top-3 flex flex-wrap gap-1.5">{badges.map((badge) => <span key={badge} className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md ${badge === "Out of Stock" ? "border-destructive/30 bg-background/85 text-destructive" : "border-border/70 bg-background/85 text-foreground"}`}>{badge}</span>)}</div>
          {product.categoryName && <span className="absolute bottom-3 left-3 rounded-full border border-border/70 bg-background/85 px-2.5 py-1 text-[10px] font-medium backdrop-blur-md">{product.categoryName}</span>}
        </div>
        <div className="space-y-2 p-4">
          <h2 className="line-clamp-1 font-display text-base font-semibold">{product.name}</h2>
          <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">{product.short_description || "See the product page for full details and delivery terms."}</p>
          <div className="flex items-end justify-between gap-2"><div><p className="font-display text-lg font-bold">{product.variants.length ? `From ${formatInr(optionPrice)}` : formatInr(product.price)}</p>{discounted && <p className="text-xs text-muted-foreground"><span className="line-through">{formatInr(compareAtPrice ?? 0)}</span><span className="ml-2 font-semibold text-primary">{discount}% off</span></p>}</div><span className={`text-xs ${available ? "text-muted-foreground" : "text-destructive"}`}>{available ? product.variants.length ? `${product.variants.length} options` : stockCount === null ? "Available" : `${stockCount} left` : "Out of stock"}</span></div>
          {validity !== null && <p className="text-xs text-muted-foreground">{validity} day{validity === 1 ? "" : "s"} validity</p>}
          {product.warranty_details && <p className="line-clamp-1 text-xs text-muted-foreground" title={product.warranty_details}>Warranty: {product.warranty_details}</p>}
        </div>
      </button>
      <div className="grid grid-cols-1 gap-2 border-t border-border p-3 sm:grid-cols-2"><Button type="button" variant="outline" size="sm" className="w-full whitespace-nowrap" disabled={!available} onClick={() => product.variants.length ? onOpen() : onAdd()}>{product.variants.length ? "Choose option" : "Add to cart"}</Button><Button type="button" size="sm" className="w-full whitespace-nowrap" disabled={!available} onClick={() => product.variants.length ? onOpen() : onBuy()}>Buy now<ArrowRight className="h-3.5 w-3.5" /></Button></div>
    </article>
  );
};

const StoreHome = () => {
  const navigate = useNavigate();
  const { addItem } = useStoreCart();
  const [products, setProducts] = useState<ProductCardData[]>([]);
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [banners, setBanners] = useState<Array<{ id: string; title: string; subtitle: string; image: string | null; buttonText: string; buttonUrl: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("search") ?? "";
  const categoryFilter = searchParams.get("category") ?? "all";
  const dealsOnly = searchParams.get("deals") === "true";
  const featuredOnly = searchParams.get("featured") === "true";
  const selectedTag = searchParams.get("tag")?.trim().toLowerCase().replace(/_/g, "-").replace(/ /g, "-") ?? "";
  const setSearch = (value: string) => setSearchParams((current) => { const next = new URLSearchParams(current); if (value) next.set("search", value); else next.delete("search"); return next; });
  const setCategoryFilter = (value: string) => setSearchParams((current) => { const next = new URLSearchParams(current); if (value === "all") next.delete("category"); else next.set("category", value); return next; });

  useEffect(() => {
    let active = true;
    const load = async (showLoading: boolean) => {
      if (showLoading) setLoading(true);
      setLoadError(null);
      try {
        const [productResult, categoryResult, storeSettings, bannerResult] = await Promise.all([
          supabase.from("marketplace_products").select("*").eq("status", "published").order("featured", { ascending: false }).order("created_at", { ascending: false }).limit(100),
          supabase.from("marketplace_categories").select("*").eq("is_active", true).order("sort_order").order("name"),
          readSettings(),
          supabase.from("marketplace_banners").select("*").eq("is_active", true).order("sort_order").order("created_at", { ascending: false }),
        ]);
        if (!active) return;
        const failed = productResult.error ?? categoryResult.error ?? bannerResult.error;
        if (failed) throw failed;
        const loadedProducts = (productResult.data ?? []).filter(isPublicMarketplaceProduct);
        const productIds = loadedProducts.map((product) => product.id);
        const [variantResult, bannerImages] = await Promise.all([
          productIds.length ? supabase.from("marketplace_product_variants").select("*").in("product_id", productIds).order("sort_order") : Promise.resolve({ data: [], error: null }),
          Promise.all((bannerResult.data ?? []).map(async (banner) => ({ id: banner.id, title: banner.title, subtitle: banner.subtitle, image: banner.image_url ? await getMarketplaceImageUrl(banner.image_url) : null, buttonText: banner.button_text, buttonUrl: banner.button_url }))),
        ]);
        if (!active) return;
        if (variantResult.error) throw variantResult.error;
        const categoryMap = new Map((categoryResult.data ?? []).map((category) => [category.id, category.name]));
        const variantsByProduct = new Map<string, MarketplaceVariant[]>();
        for (const variant of variantResult.data ?? []) variantsByProduct.set(variant.product_id, [...(variantsByProduct.get(variant.product_id) ?? []), variant]);
        const hydrated = await Promise.all(loadedProducts.map(async (product) => ({
          ...product,
          imageSigned: product.image_url ? await getMarketplaceImageUrl(product.image_url) : null,
          variants: variantsByProduct.get(product.id) ?? [],
          categoryName: product.category_id ? categoryMap.get(product.category_id) ?? null : null,
        })));
        if (active) { setProducts(hydrated); setCategories(categoryResult.data ?? []); setSettings(storeSettings); setBanners(bannerImages); setLoading(false); }
      } catch (error) {
        if (!active) return;
        const message = error && typeof error === "object" && "message" in error && typeof error.message === "string" ? error.message : "The marketplace could not be loaded";
        setLoadError(message);
        setLoading(false);
        toast.error(message);
      }
    };
    void load(true);
    const refreshOnFocus = () => { if (document.visibilityState === "visible") void load(false); };
    window.addEventListener("focus", refreshOnFocus);
    return () => { active = false; window.removeEventListener("focus", refreshOnFocus); };
  }, []);

  const visibleProducts = useMemo(() => products.filter((product) => {
    const text = `${product.name} ${product.short_description} ${product.tags.join(" ")} ${product.categoryName ?? ""}`.toLowerCase();
    const categoryMatches = categoryFilter === "all" || product.category_id === categoryFilter || slugify(product.categoryName ?? "") === categoryFilter;
    const variant = product.variants.reduce<MarketplaceVariant | null>((lowest, current) => !lowest || current.price < lowest.price ? current : lowest, null);
    const dealMatches = !dealsOnly || isValidMarketplaceDeal(variant?.price ?? product.price, variant?.compare_at_price ?? product.compare_at_price);
    const featuredMatches = !featuredOnly || product.featured || product.tags.some((tag) => tag.trim().toLowerCase() === "featured");
    const tagMatches = !selectedTag || product.tags.some((tag) => tag.trim().toLowerCase().replace(/_/g, "-").replace(/ /g, "-") === selectedTag);
    return text.includes(search.toLowerCase()) && categoryMatches && dealMatches && featuredMatches && tagMatches;
  }), [products, search, categoryFilter, dealsOnly, featuredOnly, selectedTag]);

  const orderedProducts = searchParams.get("sort") === "latest" ? [...visibleProducts].sort((a, b) => b.created_at.localeCompare(a.created_at)) : visibleProducts;

  return (
    <StoreLayout>
      <section className="relative overflow-hidden border-b border-border pb-7 pt-3 sm:pb-10 sm:pt-5">
        <div className="absolute right-0 top-1/4 hidden h-40 w-40 border border-accent/15 lg:block" />
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(15rem,0.7fr)] lg:items-end">
          <div className="max-w-3xl">
            <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase text-accent"><span className="h-1.5 w-1.5 rounded-full bg-accent" />ToolsBazzar digital store</p>
            <h1 className="font-display text-3xl font-bold leading-tight sm:text-5xl">{settings.home_title || "ToolsBazzar Products"}</h1>
            <p className="mt-4 max-w-2xl text-sm text-muted-foreground sm:text-base">{settings.home_subtitle || settings.store_description || "Discover and shop all published digital products."}</p>
            <div className="mt-5 flex flex-wrap gap-3 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-accent" />Manual order review</span><span className="inline-flex items-center gap-1.5"><PackageCheck className="h-4 w-4 text-accent" />Digital delivery</span><span className="inline-flex items-center gap-1.5"><Heart className="h-4 w-4 text-accent" />Customer support</span></div>
          </div>
          <div className="flex gap-2 lg:justify-end"><div className="min-w-0 flex-1 border-l-2 border-accent pl-3 lg:max-w-56"><p className="text-xs uppercase text-muted-foreground">Curated digital</p><p className="mt-1 font-display text-lg font-semibold">Access that keeps up.</p></div><div className="min-w-0 flex-1 border-l-2 border-gmail-border pl-3 lg:max-w-56"><p className="text-xs uppercase text-muted-foreground">Support-led</p><p className="mt-1 font-display text-lg font-semibold">Help when you need it.</p></div></div>
        </div>
      </section>

      {banners.length > 0 && <section className="mt-6 grid gap-3 md:grid-cols-2">{banners.map((banner) => <article key={banner.id} className="relative flex min-h-36 items-end overflow-hidden rounded-md border border-border bg-card p-5">{banner.image && <img src={banner.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}<div className="absolute inset-0 bg-background/40" /><div className="relative z-10"><p className="font-display text-xl font-bold">{banner.title}</p><p className="mt-1 max-w-xl text-sm text-muted-foreground">{banner.subtitle}</p>{banner.buttonText && <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => banner.buttonUrl.startsWith("/") ? navigate(banner.buttonUrl) : window.open(banner.buttonUrl, "_blank", "noopener,noreferrer")}>{banner.buttonText}<ArrowRight className="h-4 w-4" /></Button>}</div></article>)}</section>}

      <section className="space-y-5 pt-7 sm:pt-9">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold uppercase text-accent">The collection</p><h2 className="mt-1 font-display text-2xl font-bold">Explore digital essentials</h2></div><div className="relative w-full sm:max-w-xs"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products" className="pl-9" /></div></div>
        {categories.length > 0 && <div className="flex gap-2 overflow-x-auto pb-2" aria-label="Product category filters">
          <Button type="button" variant={categoryFilter === "all" ? "secondary" : "outline"} size="sm" className="shrink-0" onClick={() => setCategoryFilter("all")}>All products</Button>
          {categories.map((category) => <Button key={category.id} type="button" variant={categoryFilter === category.slug || categoryFilter === category.id ? "secondary" : "outline"} size="sm" className="shrink-0" onClick={() => setCategoryFilter(category.slug || slugify(category.name))}>{category.name}</Button>)}
        </div>}
        {loading ? <div className="flex justify-center py-16"><LoaderCircle className="h-7 w-7 animate-spin text-accent" /></div> : loadError ? <div className="border-y border-border py-16 text-center"><p className="font-display text-lg font-semibold">The marketplace could not be loaded</p><p className="mt-2 text-sm text-muted-foreground">{loadError}</p><Button type="button" className="mt-4" onClick={() => window.location.reload()}>Reload marketplace</Button></div> : orderedProducts.length ? <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3 min-[1440px]:grid-cols-4">{orderedProducts.map((product) => <ProductCard key={product.id} product={product} onOpen={() => navigate(`/marketplace/product/${product.slug}`)} onAdd={() => { addItem(product.id); toast.success("Added to your cart"); }} onBuy={() => { addItem(product.id); navigate("/marketplace/cart"); }} />)}</div> : <div className="border-y border-border py-16 text-center"><p className="font-display text-lg font-semibold">No products to show yet</p><p className="mt-2 text-sm text-muted-foreground">Try another search or check back when new products are published.</p></div>}
      </section>

      <section className="mt-10 grid gap-4 border-t border-border pt-6 sm:grid-cols-3">{[{ title: "Secure checkout", text: "Prices and stock are confirmed when your order is placed." }, { title: "Payment review", text: "Manual payments are checked before digital items are released." }, { title: "Order history", text: "Track your purchases and view delivered items in your account." }].map((item) => <div key={item.title} className="border-l border-accent/40 pl-3"><h3 className="text-sm font-semibold">{item.title}</h3><p className="mt-1 text-xs text-muted-foreground">{item.text}</p></div>)}</section>
    </StoreLayout>
  );
};

const ProductDetail = () => {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const { addItem } = useStoreCart();
  const [product, setProduct] = useState<MarketplaceProduct | null>(null);
  const [variants, setVariants] = useState<MarketplaceVariant[]>([]);
  const [category, setCategory] = useState("");
  const [mainImage, setMainImage] = useState<string | null>(null);
  const [gallery, setGallery] = useState<Array<{ path: string; url: string }>>([]);
  const [description, setDescription] = useState("");
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data: productData, error } = await supabase.from("marketplace_products").select("*").eq("slug", slug).eq("status", "published").maybeSingle();
      if (!active) return;
      if (error) { setLoadError(error.message); setProduct(null); setLoading(false); return; }
      if (!productData) { setProduct(null); setVariants([]); setLoadError(null); setLoading(false); return; }
      const [variantResult, categoryResult, heroImage, galleryImages, safeDescription] = await Promise.all([
        supabase.from("marketplace_product_variants").select("*").eq("product_id", productData.id).order("sort_order"),
        productData.category_id ? supabase.from("marketplace_categories").select("name").eq("id", productData.category_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
        productData.image_url ? getMarketplaceImageUrl(productData.image_url) : Promise.resolve(null),
        Promise.all((productData.gallery_urls ?? []).map(async (path) => ({ path, url: await getMarketplaceImageUrl(path) }))),
        resolveProductDescription(productData.description_html),
      ]);
      if (!active) return;
      const relatedDataError = variantResult.error ?? categoryResult.error;
      if (relatedDataError) { setLoadError(relatedDataError.message); setLoading(false); return; }
      const goodGallery = galleryImages.filter((image): image is { path: string; url: string } => !!image.url);
      setProduct(productData);
      setVariants(variantResult.data ?? []);
      setCategory(categoryResult.data?.name ?? "Digital product");
      setMainImage(heroImage ?? goodGallery[0]?.url ?? null);
      setGallery(goodGallery);
      setDescription(safeDescription);
      setSelectedVariantId(variantResult.data?.find((variant) => isInStock(variant.stock_quantity))?.id ?? variantResult.data?.[0]?.id ?? "");
      setLoadError(null);
      setLoading(false);
    };
    void load();
    const refreshOnFocus = () => { if (document.visibilityState === "visible") void load(); };
    window.addEventListener("focus", refreshOnFocus);
    return () => { active = false; window.removeEventListener("focus", refreshOnFocus); };
  }, [slug]);

  if (loading) return <StoreLayout><div className="flex justify-center py-20"><LoaderCircle className="h-7 w-7 animate-spin text-accent" /></div></StoreLayout>;
  if (loadError) return <StoreLayout><div className="py-16 text-center"><h1 className="font-display text-2xl font-bold">Product details could not be loaded</h1><p className="mt-2 text-sm text-muted-foreground">{loadError}</p><Button type="button" className="mt-5" onClick={() => window.location.reload()}>Reload product</Button></div></StoreLayout>;
  if (!product) return <StoreLayout><div className="py-16 text-center"><h1 className="font-display text-2xl font-bold">Product not found</h1><p className="mt-2 text-sm text-muted-foreground">This product may no longer be available.</p><Button type="button" className="mt-5" onClick={() => navigate("/marketplace")}>Back to marketplace</Button></div></StoreLayout>;

  const selectedVariant = variants.find((variant) => variant.id === selectedVariantId) ?? null;
  const price = selectedVariant?.price ?? product.price;
  const stock = selectedVariant ? selectedVariant.stock_quantity : product.stock_quantity;
  const available = isInStock(stock);
  const add = () => {
    if (variants.length && !selectedVariant) { toast.error("Choose a product option"); return; }
    addItem(product.id, selectedVariant?.id ?? null);
    toast.success("Added to your cart");
  };

  return <StoreLayout>
    <div className="mb-5"><Button type="button" variant="ghost" onClick={() => navigate("/marketplace")} className="-ml-3 text-muted-foreground"><ChevronLeft className="h-4 w-4" />Products</Button></div>
    <div className="grid gap-5 lg:grid-cols-2 lg:gap-8">
      <section className="store-product-gallery space-y-3 rounded-2xl border border-border/80 bg-card/60 p-3 sm:p-4">
        <div className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">{mainImage ? <img src={mainImage} alt={product.name} className="h-full w-full object-contain" /> : <div className="flex h-full items-center justify-center"><ImageIcon className="h-10 w-10 text-muted-foreground" /></div>}</div>
        {gallery.length > 1 && <div className="flex gap-2 overflow-x-auto">{gallery.map((image) => <Button key={image.path} type="button" variant="ghost" onClick={() => setMainImage(image.url)} className={`h-16 w-16 shrink-0 overflow-hidden border p-0 ${mainImage === image.url ? "border-accent" : "border-border"}`}><img src={image.url} alt="" className="h-full w-full object-cover" /></Button>)}</div>}
      </section>
      <section className="space-y-5 rounded-2xl border border-border/80 bg-card/60 p-5 sm:p-7">
        <div><p className="text-xs font-semibold uppercase text-accent">{category}</p><h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">{product.name}</h1><p className="mt-3 text-sm text-muted-foreground">{product.short_description}</p></div>
        <div className="flex flex-wrap items-baseline gap-3 border-y border-border py-4"><span className="font-display text-3xl font-bold">{formatInr(price)}</span>{(selectedVariant?.compare_at_price ?? product.compare_at_price) !== null && <span className="text-sm text-muted-foreground line-through">{formatInr((selectedVariant?.compare_at_price ?? product.compare_at_price) ?? 0)}</span>}<span className={`text-xs ${available ? "text-accent" : "text-destructive"}`}>{available ? stock === null ? "Available" : `${stock} in stock` : "Out of stock"}</span></div>
        {variants.length > 0 && <div><Label>Choose an option</Label><div className="mt-2 grid gap-2 sm:grid-cols-2">{variants.map((variant) => <Button key={variant.id} type="button" variant={selectedVariantId === variant.id ? "secondary" : "outline"} className="h-auto justify-between py-3 text-left" disabled={!isInStock(variant.stock_quantity)} onClick={() => setSelectedVariantId(variant.id)}><span><span className="block font-medium">{variant.name}</span><span className="mt-1 block text-xs text-muted-foreground">{variant.validity_days !== null ? `${variant.validity_days} days` : "No fixed expiry"}</span></span><span>{formatInr(variant.price)}</span></Button>)}</div></div>}
        {(selectedVariant?.validity_days ?? product.validity_days) !== null && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Clock3 className="h-4 w-4 text-accent" />Validity: {(selectedVariant?.validity_days ?? product.validity_days) ?? 0} days</div>}
        {product.warranty_details && <div className="flex items-start gap-2 text-sm text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" /><span>Warranty: {product.warranty_details}</span></div>}
        <div className="flex flex-col gap-2 min-[360px]:flex-row"><Button type="button" size="lg" disabled={!available} onClick={add} className="w-full min-w-0 whitespace-nowrap min-[360px]:flex-1 min-[360px]:px-3"><ShoppingBag className="h-4 w-4" />Add to cart</Button><Button type="button" size="lg" variant="outline" onClick={() => { add(); navigate("/marketplace/cart"); }} disabled={!available} className="w-full min-w-0 whitespace-nowrap min-[360px]:flex-1 min-[360px]:px-3">Buy now<ArrowRight className="h-4 w-4" /></Button></div>
        <div className="flex flex-wrap gap-4 border-y border-border py-3 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-accent" />Payment reviewed</span><span className="inline-flex items-center gap-1.5"><PackageCheck className="h-4 w-4 text-accent" />Digital delivery</span></div>
        <section><h2 className="font-display text-lg font-bold">Product details</h2><div className="mt-3 space-y-3 text-sm [&_a]:text-accent [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-3 [&_h2]:font-display [&_h2]:text-lg [&_h3]:font-display [&_h3]:text-base [&_img]:my-3 [&_img]:max-h-96 [&_img]:rounded-sm [&_img]:object-contain [&_li]:ml-5 [&_ol]:list-decimal [&_p]:text-muted-foreground [&_ul]:list-disc" dangerouslySetInnerHTML={{ __html: description }} /></section>
      </section>
    </div>
  </StoreLayout>;
};

const CartPage = () => {
  const navigate = useNavigate();
  const { items, setQuantity, removeItem } = useStoreCart();
  const { lines, loading } = useCartDisplay(items);
  const subtotal = lines.reduce((sum, item) => item.product ? sum + (item.variant?.price ?? item.product.price) * item.line.quantity : sum, 0);
  const unavailable = lines.some((line) => !isCartLineAvailable(line));

  return <StoreLayout>
    <div className="mb-5"><Button type="button" variant="ghost" onClick={() => navigate("/marketplace")} className="-ml-3 text-muted-foreground"><ChevronLeft className="h-4 w-4" />Continue shopping</Button></div>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
      <section className="space-y-4"><div><p className="text-xs font-semibold uppercase text-accent">Your selection</p><h1 className="mt-1 font-display text-2xl font-bold">Shopping cart</h1></div>
        {loading ? <div className="flex justify-center py-16"><LoaderCircle className="h-6 w-6 animate-spin text-accent" /></div> : lines.length ? lines.map(({ line, product, variant, imageUrl, hasVariants }) => {
          const currentStock = variant ? variant.stock_quantity : product?.stock_quantity;
          const price = variant?.price ?? product?.price ?? 0;
          const itemAvailable = isCartLineAvailable({ line, product, variant, imageUrl, categoryName: null, hasVariants });
          return <article key={`${line.productId}:${line.variantId ?? "base"}`} className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card/70 p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="flex min-w-0 flex-1 items-center gap-3">{imageUrl ? <img src={imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-sm object-cover" /> : <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-sm bg-muted"><ImageIcon className="h-5 w-5 text-muted-foreground" /></div>}<div className="min-w-0"><p className="truncate font-semibold">{product?.name ?? "Product unavailable"}</p><p className="mt-1 text-xs text-muted-foreground">{variant?.name ?? product?.sku ?? ""}</p>{!itemAvailable && <p className="mt-1 text-xs text-destructive">This option is no longer available or has insufficient stock.</p>}</div></div>
            <div className="flex items-center justify-between gap-3 sm:justify-end"><div className="flex items-center gap-1"><Button type="button" variant="outline" size="icon" aria-label="Decrease quantity" onClick={() => setQuantity(line.productId, line.variantId, line.quantity - 1)}><Minus className="h-3 w-3" /></Button><span className="w-8 text-center text-sm tabular-nums">{line.quantity}</span><Button type="button" variant="outline" size="icon" aria-label="Increase quantity" disabled={currentStock !== null && currentStock !== undefined && line.quantity >= currentStock} onClick={() => setQuantity(line.productId, line.variantId, line.quantity + 1)}><Plus className="h-3 w-3" /></Button></div><span className="min-w-24 text-right font-semibold">{formatInr(price * line.quantity)}</span><Button type="button" variant="ghost" size="icon" aria-label="Remove from cart" onClick={() => removeItem(line.productId, line.variantId)}><Trash2 className="h-4 w-4" /></Button></div>
          </article>;
        }) : <div className="border-y border-border py-16 text-center"><ShoppingBag className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-3 font-semibold">Your cart is empty</p><p className="mt-1 text-sm text-muted-foreground">Add a product to get started.</p><Button type="button" className="mt-5" onClick={() => navigate("/marketplace")}>Browse products</Button></div>}
      </section>
      {lines.length > 0 && <aside className="h-fit space-y-4 rounded-2xl border border-primary/15 bg-card/70 p-5 lg:sticky lg:top-24"><h2 className="font-display text-lg font-bold">Order summary</h2><div className="flex justify-between text-sm"><span className="text-muted-foreground">Subtotal</span><span>{formatInr(subtotal)}</span></div><div className="flex justify-between border-t border-border pt-3 font-semibold"><span>Total</span><span>{formatInr(subtotal)}</span></div><p className="text-xs text-muted-foreground">Any applied coupon and current stock are checked again when the order is placed.</p><Button type="button" className="w-full" onClick={() => navigate("/marketplace/checkout")} disabled={unavailable || loading}>Continue to checkout<ArrowRight className="h-4 w-4" /></Button></aside>}
    </div>
  </StoreLayout>;
};

const CheckoutPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { items, clearCart } = useStoreCart();
  const { lines, loading } = useCartDisplay(items);
  const orderId = searchParams.get("order");
  const [sessionEmail, setSessionEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [confirmedOrder, setConfirmedOrder] = useState<MarketplaceOrder | null>(null);
  const [confirmedItems, setConfirmedItems] = useState<MarketplaceOrderItem[]>([]);
  const [orderLoading, setOrderLoading] = useState(false);
  const [orderLoadError, setOrderLoadError] = useState<string | null>(null);
  const [serverCalculatedTotal, setServerCalculatedTotal] = useState<number | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponApplied, setCouponApplied] = useState(false);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const [{ data: { session } }, settingsData] = await Promise.all([supabase.auth.getSession(), readSettings()]);
      if (!active) return;
      setSettings(settingsData);
      setSettingsLoading(false);
      if (!session) return;
      setSessionEmail(session.user.email ?? "");
      const { data: profile } = await supabase.from("profiles").select("name,mobile_number").eq("id", session.user.id).maybeSingle();
      if (active) { setName(profile?.name ?? ""); setPhone(profile?.mobile_number ?? ""); }
    };
    void load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!orderId) {
      setConfirmedOrder(null);
      setConfirmedItems([]);
      setOrderLoadError(null);
      setOrderLoading(false);
      return () => { active = false; };
    }
    const loadOrder = async () => {
      setOrderLoading(true);
      setOrderLoadError(null);
      const { data: order, error: orderError } = await supabase.from("marketplace_orders").select("*").eq("id", orderId).maybeSingle();
      if (!active) return;
      if (orderError || !order) {
        setOrderLoadError(orderError?.message ?? "This order could not be found in your account");
        setOrderLoading(false);
        return;
      }
      const { data: orderItems, error: itemsError } = await supabase.from("marketplace_order_items").select("*").eq("order_id", orderId).order("created_at");
      if (!active) return;
      if (itemsError) {
        setOrderLoadError(itemsError.message);
        setOrderLoading(false);
        return;
      }
      setConfirmedOrder(order);
      setConfirmedItems(orderItems ?? []);
      setOrderLoading(false);
    };
    void loadOrder();
    return () => { active = false; };
  }, [orderId]);

  const subtotal = lines.reduce((sum, line) => line.product ? sum + (line.variant?.price ?? line.product.price) * line.line.quantity : sum, 0);
  const total = Math.max(0, subtotal - couponDiscount);
  const invalidLines = lines.some((line) => !isCartLineAvailable(line));

  const applyCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) { toast.error("Enter a coupon code"); return; }
    const { data, error } = await supabase.from("marketplace_coupons").select("discount_type,discount_value,max_discount").eq("code", code).eq("is_active", true).maybeSingle();
    if (error || !data) { toast.error("That coupon is not available"); setCouponApplied(false); setCouponDiscount(0); return; }
    let discount = data.discount_type === "percent" ? Math.round(subtotal * data.discount_value) / 100 : Math.min(subtotal, data.discount_value);
    if (data.max_discount !== null) discount = Math.min(discount, data.max_discount);
    setCouponCode(code);
    setCouponDiscount(Math.round(discount * 100) / 100);
    setCouponApplied(true);
    toast.success("Coupon applied; final eligibility is checked when placing the order");
  };

  const placeOrder = async (event: FormEvent) => {
    event.preventDefault();
    if (!sessionEmail) { navigate("/login"); return; }
    if (!items.length || invalidLines) { toast.error("Remove unavailable items before checkout"); return; }
    if (!name.trim() || name.trim().length > 120 || phone.trim().length > 40) { toast.error("Check your contact details"); return; }
    setPlacing(true);
    const { data, error } = await supabase.rpc("create_marketplace_order", {
      p_items: items.map((item) => ({ product_id: item.productId, variant_id: item.variantId, quantity: item.quantity })),
      p_customer_name: name.trim(),
      p_customer_email: sessionEmail,
      p_customer_phone: phone.trim() || null,
      p_coupon_code: couponApplied ? couponCode : null,
    });
    setPlacing(false);
    if (error) { toast.error(error.message); return; }
    const result = data as { id?: string; order_number?: string; total?: number } | null;
    if (!result?.id || !result.order_number || !Number.isFinite(Number(result.total))) { toast.error("The order could not be confirmed with its server-calculated amount"); return; }
    setServerCalculatedTotal(Number(result.total));
    clearCart();
    setSearchParams({ order: result.id });
  };

  if (orderId) {
    if (orderLoadError) return <StoreLayout><div role="alert" className="mx-auto max-w-2xl rounded-2xl border border-destructive/30 bg-card p-6 text-center"><h1 className="font-display text-xl font-bold">Order payment details could not be loaded</h1><p className="mt-2 text-sm text-muted-foreground">{orderLoadError}</p><Button type="button" className="mt-4" onClick={() => navigate("/marketplace/account")}>Open my orders</Button></div></StoreLayout>;
    if (orderLoading || settingsLoading || !confirmedOrder) return <StoreLayout><div className="flex min-h-56 items-center justify-center"><LoaderCircle className="h-7 w-7 animate-spin text-accent" /></div></StoreLayout>;
    const handlePaymentSubmitted = () => setConfirmedOrder((current) => current ? { ...current, status: "payment_review", payment_status: "pending_review" } : current);
    return <StoreLayout><div className="mx-auto max-w-4xl space-y-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-accent">Order {confirmedOrder.order_number}</p><h1 className="mt-1 font-display text-2xl font-bold">Payment details</h1></div><Button type="button" variant="outline" onClick={() => navigate("/marketplace/account")}>My orders</Button></div><p className="text-sm text-muted-foreground">Server-confirmed payable amount: <span className="font-semibold text-foreground">{formatInr(serverCalculatedTotal ?? confirmedOrder.total)}</span></p><MarketplacePaymentSubmission order={confirmedOrder} items={confirmedItems} settings={settings} onSubmitted={handlePaymentSubmitted} /></div></StoreLayout>;
  }

  if (!items.length && !loading) return <StoreLayout><div className="py-16 text-center"><p className="font-display text-xl font-bold">Your cart is empty</p><Button type="button" className="mt-4" onClick={() => navigate("/marketplace")}>Browse products</Button></div></StoreLayout>;

  return <StoreLayout>
    <div className="mb-5"><Button type="button" variant="ghost" onClick={() => navigate("/marketplace/cart")} className="-ml-3 text-muted-foreground"><ChevronLeft className="h-4 w-4" />Cart</Button></div>
    <form onSubmit={(event) => void placeOrder(event)} className="grid w-full min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
      <section className="min-w-0 space-y-5 rounded-2xl border border-border/80 bg-card/60 p-5 sm:p-7"><div><p className="text-xs font-semibold uppercase text-accent">Checkout</p><h1 className="mt-1 font-display text-2xl font-bold">Confirm your order</h1></div>
        {!sessionEmail ? <div className="rounded-md border border-border p-5"><p className="font-semibold">Sign in to complete your order</p><p className="mt-1 text-sm text-muted-foreground">Your purchase history and delivery details are saved to your account.</p><Button type="button" className="mt-4" onClick={() => navigate("/login")}>Sign in</Button></div> : <div className="grid gap-4 sm:grid-cols-2"><div><Label htmlFor="checkout-name">Name</Label><Input id="checkout-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required className="mt-1" /></div><div><Label htmlFor="checkout-email">Account email</Label><Input id="checkout-email" value={sessionEmail} readOnly className="mt-1" /></div><div className="sm:col-span-2"><Label htmlFor="checkout-phone">Phone (optional)</Label><Input id="checkout-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={40} className="mt-1" /></div></div>}
        <div className="rounded-xl border border-border bg-card/60 p-4"><h2 className="font-semibold">Manual UPI payment</h2><p className="mt-1 text-sm text-muted-foreground">Your order ID, confirmed INR amount, UPI payment details, transaction reference form and optional private screenshot upload appear after the order is placed.</p><p className="mt-2 text-xs text-muted-foreground">Payment stays pending verification until an administrator checks it independently.</p></div>
      </section>
      <aside className="h-fit w-full min-w-0 space-y-4 rounded-2xl border border-primary/15 bg-card/70 p-5 lg:sticky lg:top-24"><h2 className="font-display text-lg font-bold">Summary</h2>{loading ? <LoaderCircle className="h-5 w-5 animate-spin text-accent" /> : lines.map(({ line, product, variant }) => <div key={`${line.productId}-${line.variantId ?? "base"}`} className="flex justify-between gap-3 text-sm"><span className="min-w-0 truncate text-muted-foreground">{product?.name ?? "Unavailable product"}{variant?.name ? ` · ${variant.name}` : ""} × {line.quantity}</span><span className="shrink-0">{formatInr((variant?.price ?? product?.price ?? 0) * line.quantity)}</span></div>)}
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2 border-y border-border py-3"><Input className="min-w-0" value={couponCode} onChange={(event) => { setCouponCode(event.target.value); setCouponApplied(false); setCouponDiscount(0); }} placeholder="Coupon code" maxLength={32} /><Button type="button" variant="outline" className="shrink-0" onClick={() => void applyCoupon()}>Apply</Button></div>
        <div className="flex justify-between text-sm"><span className="text-muted-foreground">Subtotal</span><span>{formatInr(subtotal)}</span></div>{couponDiscount > 0 && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Discount</span><span className="text-accent">−{formatInr(couponDiscount)}</span></div>}<div className="flex justify-between border-t border-border pt-3 font-semibold"><span>Estimated total</span><span>{formatInr(total)}</span></div><p className="text-xs text-muted-foreground">The final amount is calculated by the server when your order is created.</p>
        <Button type="submit" className="w-full" disabled={placing || loading || invalidLines || !sessionEmail}>{placing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Create order &amp; show payment details</Button>
      </aside>
    </form>
  </StoreLayout>;
};

const CustomerAccount = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [items, setItems] = useState<MarketplaceOrderItem[]>([]);
  const [deliveries, setDeliveries] = useState<MarketplaceDelivery[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { navigate("/login"); return; }
    const [orderResult, settingsData] = await Promise.all([
      supabase.from("marketplace_orders").select("*").order("created_at", { ascending: false }),
      readSettings(),
    ]);
    if (orderResult.error) {
      setLoadError(orderResult.error.message);
      setLoading(false);
      toast.error("Could not load your purchase history");
      return;
    }
    const loadedOrders = orderResult.data ?? [];
    const orderIds = loadedOrders.map((order) => order.id);
    const [itemResult, deliveryResult] = orderIds.length ? await Promise.all([
      supabase.from("marketplace_order_items").select("*").in("order_id", orderIds).order("created_at", { ascending: false }),
      supabase.from("marketplace_deliveries").select("*").in("order_id", orderIds),
    ]) : [{ data: [], error: null }, { data: [], error: null }];
    const relatedDataError = itemResult.error ?? deliveryResult.error;
    if (relatedDataError) {
      setLoadError(relatedDataError.message);
      setLoading(false);
      toast.error("Could not load complete purchase details");
      return;
    }
    setOrders(loadedOrders);
    setItems(itemResult.data ?? []);
    setDeliveries(deliveryResult.data ?? []);
    setSettings(settingsData);
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  if (loading) return <StoreLayout><div className="flex justify-center py-20"><LoaderCircle className="h-7 w-7 animate-spin text-accent" /></div></StoreLayout>;
  return <StoreLayout>
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase text-accent">Your account</p><h1 className="mt-1 font-display text-2xl font-bold">Orders and deliveries</h1></div><Button type="button" variant="outline" onClick={() => navigate("/marketplace")}>Continue shopping</Button></div>
    {loadError ? <div role="alert" className="border-y border-destructive/40 py-10 text-center"><p className="text-sm text-destructive">Your purchase history could not be loaded: {loadError}</p><Button type="button" className="mt-4" onClick={() => void load()}>Try again</Button></div> : orders.length ? <div className="space-y-4">{orders.map((order) => {
      const orderItems = items.filter((item) => item.order_id === order.id);
      const orderDeliveries = deliveries.filter((delivery) => delivery.order_id === order.id);
      const needsPaymentDetails = order.status === "awaiting_payment" || order.status === "payment_review";
      return <article key={order.id} className="rounded-md border border-border bg-card/50">
        <header className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-display font-semibold">{order.order_number}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(order.created_at).toLocaleString("en-IN")}</p></div><div className="flex flex-wrap items-center gap-2"><span className="rounded-sm border border-border px-2 py-1 text-xs capitalize">{order.status.split("_").join(" ")}</span><span className="rounded-sm border border-primary/25 bg-primary/10 px-2 py-1 text-xs">Payment: {getMarketplacePaymentStatusLabel(order.payment_status)}</span><span className="font-semibold">{formatInr(order.total)}</span></div></header>
        <div className="space-y-3 p-4">{orderItems.map((item) => {
          const delivery = orderDeliveries.find((row) => row.order_item_id === item.id);
          return <div key={item.id} className="flex flex-col gap-3 border-b border-border pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"><div><p className="font-medium">{item.product_name}{item.variant_name ? ` · ${item.variant_name}` : ""}</p><p className="mt-1 text-xs text-muted-foreground">Qty {item.quantity} · {formatInr(item.unit_price)}{item.validity_days !== null ? ` · ${item.validity_days} days` : ""}</p></div>{delivery && order.status === "delivered" && <div className="w-full rounded-sm border border-accent/30 bg-accent/5 p-3 sm:max-w-lg"><p className="mb-2 flex items-center gap-2 text-xs font-semibold text-accent"><CircleCheck className="h-4 w-4" />Digital delivery</p><p className="whitespace-pre-wrap break-words text-sm">{delivery.delivery_content}</p></div>}</div>;
        })}
          {needsPaymentDetails && <MarketplacePaymentSubmission order={order} items={orderItems} settings={settings} onSubmitted={() => { void load(); }} />}
        </div>
      </article>;
    })}</div> : <div className="border-y border-border py-16 text-center"><ShoppingBag className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-3 font-semibold">No purchases yet</p><p className="mt-1 text-sm text-muted-foreground">Your marketplace orders will appear here.</p><Button type="button" className="mt-5" onClick={() => navigate("/marketplace")}>Browse products</Button></div>}
  </StoreLayout>;
};

const Marketplace = () => (
  <Routes>
    <Route index element={<StoreHome />} />
    <Route path="product/:slug" element={<ProductDetail />} />
    <Route path="cart" element={<CartPage />} />
    <Route path="checkout" element={<CheckoutPage />} />
    <Route path="account" element={<CustomerAccount />} />
    <Route path="*" element={<StoreHome />} />
  </Routes>
);

export default Marketplace;