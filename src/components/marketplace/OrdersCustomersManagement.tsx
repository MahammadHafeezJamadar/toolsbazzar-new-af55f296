import { useEffect, useMemo, useState } from "react";
import { ClipboardCheck, FileImage, LoaderCircle, Search, Send, ShoppingBag, UserRound, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { formatInr, type MarketplaceDelivery, type MarketplaceOrder, type MarketplaceOrderItem } from "@/lib/marketplace";
import { canApproveMarketplacePayment, canCompleteMarketplaceDelivery, getMarketplacePaymentStatusLabel } from "@/lib/marketplace-payment";
import { getMarketplacePaymentProofUrl } from "@/lib/marketplace-media";
import { toast } from "sonner";

const ORDER_STATES = ["awaiting_payment", "payment_review", "paid", "processing", "delivered", "cancelled", "refunded"];

const readableState = (value: string) => value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

const OrderEditor = ({ order, onClose, onUpdated }: { order: MarketplaceOrder; onClose: () => void; onUpdated: () => void }) => {
  const [items, setItems] = useState<MarketplaceOrderItem[]>([]);
  const [deliveries, setDeliveries] = useState<MarketplaceDelivery[]>([]);
  const [deliveryText, setDeliveryText] = useState<Record<string, string>>({});
  const [status, setStatus] = useState(order.status);
  const [internalNotes, setInternalNotes] = useState("");
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [proofUnavailable, setProofUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase.from("marketplace_order_items").select("*").eq("order_id", order.id).order("created_at"),
      supabase.from("marketplace_deliveries").select("*").eq("order_id", order.id),
      supabase.from("marketplace_payment_review_notes").select("notes").eq("order_id", order.id).maybeSingle(),
      order.payment_screenshot_path ? getMarketplacePaymentProofUrl(order.payment_screenshot_path) : Promise.resolve(null),
    ]).then(([itemResult, deliveryResult, notesResult, signedProofUrl]) => {
      if (!active) return;
      const failed = itemResult.error ?? deliveryResult.error ?? notesResult.error;
      if (failed) {
        setLoadError(failed.message);
        setLoading(false);
        toast.error("Could not load the complete order");
        return;
      }
      const loadedItems = itemResult.data ?? [];
      const loadedDeliveries = deliveryResult.data ?? [];
      setItems(loadedItems);
      setDeliveries(loadedDeliveries);
      setDeliveryText(Object.fromEntries(loadedDeliveries.map((delivery) => [delivery.order_item_id, delivery.delivery_content])));
      setInternalNotes(notesResult.data?.notes ?? "");
      setProofUrl(signedProofUrl);
      setProofUnavailable(!!order.payment_screenshot_path && !signedProofUrl);
      setLoading(false);
    });
    return () => { active = false; };
  }, [order.id]);

  const saveDelivery = async (item: MarketplaceOrderItem) => {
    if (order.payment_status !== "paid") { toast.error("Approve the payment before saving digital delivery details"); return; }
    const content = deliveryText[item.id]?.trim() ?? "";
    if (!content || content.length > 20000) { toast.error("Enter delivery details up to 20,000 characters"); return; }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { toast.error("Your session has expired"); return; }
    const { data: savedDelivery, error } = await supabase.from("marketplace_deliveries").upsert({
      order_id: order.id,
      order_item_id: item.id,
      user_id: order.user_id,
      delivery_content: content,
      delivered_by: session.user.id,
      delivered_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "order_item_id" }).select("*").single();
    if (error) toast.error(error.message);
    else if (!savedDelivery?.id) toast.error("The database did not confirm saving this delivery");
    else {
      toast.success("Delivery saved for this order item");
      setDeliveries((current) => [...current.filter((delivery) => delivery.order_item_id !== item.id), savedDelivery]);
    }
  };

  const saveNotes = async () => {
    if (internalNotes.length > 5000) { toast.error("Internal notes must be 5,000 characters or fewer"); return; }
    setSaving(true);
    const { data, error } = await supabase.rpc("review_marketplace_payment", { p_order_id: order.id, p_decision: "notes", p_internal_notes: internalNotes });
    setSaving(false);
    if (error) toast.error(error.message);
    else if (data !== true) toast.error("The database did not confirm saving the internal note");
    else toast.success("Internal note saved");
  };

  const reviewPayment = async (decision: "approve" | "reject") => {
    if (!canApproveMarketplacePayment(order.payment_status, order.payment_reference)) {
      toast.error("Only a submitted payment awaiting verification can be reviewed");
      return;
    }
    setSaving(true);
    const { data, error } = await supabase.rpc("review_marketplace_payment", {
      p_order_id: order.id,
      p_decision: decision,
      p_internal_notes: internalNotes,
    });
    setSaving(false);
    if (error) toast.error(error.message);
    else if (data !== true) toast.error("The database did not confirm the payment review");
    else { toast.success(decision === "approve" ? "Payment approved after verification" : "Payment rejected"); onUpdated(); onClose(); }
  };

  const saveOrder = async (nextStatus = status) => {
    const savedDeliveryContent = Object.fromEntries(deliveries.map((delivery) => [delivery.order_item_id, delivery.delivery_content]));
    if (nextStatus === "delivered" && !canCompleteMarketplaceDelivery(order.payment_status, items, savedDeliveryContent)) {
      toast.error(order.payment_status !== "paid" ? "Approve the payment before completing digital delivery" : "Save delivery details for every item before completing delivery");
      return;
    }
    setSaving(true);
    const { data, error } = await supabase.rpc("update_marketplace_order", {
      p_order_id: order.id,
      p_status: nextStatus,
      p_payment_status: order.payment_status,
      p_payment_reference: order.payment_reference,
    });
    setSaving(false);
    if (error) toast.error(error.message);
    else if (data !== true) toast.error("The database did not confirm this order update");
    else { toast.success("Order updated"); onUpdated(); onClose(); }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Order {order.order_number}</DialogTitle>
          <DialogDescription>{order.customer_name} · {order.customer_email} · {new Date(order.created_at).toLocaleString("en-IN")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-sm border border-border p-3"><p className="text-xs text-muted-foreground">Order total</p><p className="mt-1 font-semibold">{formatInr(order.total)}</p></div>
          <div className="rounded-sm border border-border p-3"><p className="text-xs text-muted-foreground">Coupon</p><p className="mt-1 font-semibold">{order.coupon_code || "—"}</p></div>
          <div className="rounded-sm border border-border p-3"><p className="text-xs text-muted-foreground">Customer phone</p><p className="mt-1 font-semibold">{order.customer_phone || "—"}</p></div>
        </div>
        <section className="space-y-3 rounded-xl border border-border bg-card/60 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-display font-bold">Payment details</h3><p className="mt-1 text-xs text-muted-foreground">Submitted {order.payment_submitted_at ? new Date(order.payment_submitted_at).toLocaleString("en-IN") : "—"}</p></div><span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold">{getMarketplacePaymentStatusLabel(order.payment_status)}</span></div>
          <div className="grid gap-3 sm:grid-cols-2"><div><p className="text-xs text-muted-foreground">Order ID</p><p className="mt-1 font-mono text-sm">{order.order_number}</p></div><div><p className="text-xs text-muted-foreground">Customer</p><p className="mt-1 text-sm">{order.customer_name} · {order.customer_email}</p></div><div className="sm:col-span-2"><p className="text-xs text-muted-foreground">UPI transaction reference</p><p className="mt-1 break-all font-mono text-sm">{order.payment_reference || "Not submitted"}</p></div></div>
          {order.payment_screenshot_path ? proofUrl ? <img src={proofUrl} alt={`Payment screenshot for order ${order.order_number}`} className="max-h-80 max-w-full rounded-lg border border-border object-contain" /> : <p role="alert" className="flex items-center gap-2 text-sm text-muted-foreground"><FileImage className="h-4 w-4" />{proofUnavailable ? "The private screenshot could not be opened." : "Loading payment screenshot…"}</p> : <p className="text-sm text-muted-foreground">No payment screenshot was uploaded.</p>}
          <div><Label htmlFor={`payment-internal-notes-${order.id}`}>Internal notes (visible to administrators only)</Label><Textarea id={`payment-internal-notes-${order.id}`} value={internalNotes} onChange={(event) => setInternalNotes(event.target.value)} maxLength={5000} className="mt-1 min-h-20" placeholder="Record payment verification notes for the admin team" /><Button type="button" size="sm" variant="outline" className="mt-2" disabled={saving} onClick={() => void saveNotes()}><ClipboardCheck className="h-4 w-4" />Save internal notes</Button></div>
          {order.payment_status === "pending_review" && <div className="flex flex-wrap gap-2 border-t border-border pt-3"><Button type="button" disabled={saving || !order.payment_reference?.trim()} onClick={() => void reviewPayment("approve")}>{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ClipboardCheck className="h-4 w-4" />}Approve Verified Payment</Button><Button type="button" variant="destructive" disabled={saving} onClick={() => void reviewPayment("reject")}><XCircle className="h-4 w-4" />Reject Payment</Button></div>}
        </section>
        {loading ? <div className="flex justify-center py-8"><LoaderCircle className="h-5 w-5 animate-spin text-accent" /></div> : loadError ? <p role="alert" className="rounded-md border border-destructive/40 p-4 text-sm text-destructive">Could not safely edit this order because its items or delivery details failed to load: {loadError}. Close and reopen the order to try again.</p> : (
          <div className="space-y-4">
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Purchased items and delivery</h3>
              {items.map((item) => {
                const delivery = deliveries.find((record) => record.order_item_id === item.id);
                return (
                  <article key={item.id} className="space-y-3 rounded-sm border border-border p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-medium">{item.product_name}{item.variant_name ? ` · ${item.variant_name}` : ""}</p><p className="mt-1 text-xs text-muted-foreground">Qty {item.quantity} · {formatInr(item.unit_price)}{item.validity_days !== null ? ` · ${item.validity_days} days` : ""}</p></div><span className="text-xs text-muted-foreground">{delivery ? "Delivery saved" : "Not delivered"}</span></div>
                    <div><Label htmlFor={`delivery-${item.id}`}>Digital delivery details</Label><Textarea id={`delivery-${item.id}`} value={deliveryText[item.id] ?? ""} onChange={(event) => setDeliveryText((current) => ({ ...current, [item.id]: event.target.value }))} maxLength={20000} disabled={order.payment_status !== "paid"} placeholder={order.payment_status !== "paid" ? "Approve verified payment before entering delivery details" : "Enter the product key, account details, instructions, or redemption steps"} className="mt-1 min-h-24" /></div>
                    <Button type="button" variant="outline" size="sm" disabled={order.payment_status !== "paid" || deliveryText[item.id]?.trim() === delivery?.delivery_content} onClick={() => void saveDelivery(item)}><Send className="h-4 w-4" />Save delivery</Button>
                  </article>
                );
              })}
            </section>
            <div className="grid gap-4 sm:grid-cols-2"><div><Label>Order status</Label><Select value={status} onValueChange={setStatus}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent>{ORDER_STATES.map((state) => <SelectItem key={state} value={state} disabled={(["paid", "processing", "delivered"].includes(state) && order.payment_status !== "paid") || (state === "delivered" && !canCompleteMarketplaceDelivery(order.payment_status, items, Object.fromEntries(deliveries.map((delivery) => [delivery.order_item_id, delivery.delivery_content]))))}>{readableState(state)}</SelectItem>)}</SelectContent></Select></div><div><Label>Payment verification status</Label><div className="mt-1 flex h-10 items-center rounded-md border border-border px-3 text-sm">{getMarketplacePaymentStatusLabel(order.payment_status)}</div></div></div>
          </div>
        )}
        <DialogFooter className="flex-wrap"><Button type="button" variant="outline" onClick={onClose}>Close</Button><Button type="button" variant="outline" onClick={() => void saveOrder("processing")} disabled={saving || loading || !!loadError || order.payment_status !== "paid"}>{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Process Order</Button><Button type="button" variant="outline" onClick={() => void saveOrder("delivered")} disabled={saving || loading || !!loadError || !canCompleteMarketplaceDelivery(order.payment_status, items, Object.fromEntries(deliveries.map((delivery) => [delivery.order_item_id, delivery.delivery_content])))}><ClipboardCheck className="h-4 w-4" />Complete Digital Delivery</Button><Button type="button" onClick={() => void saveOrder()} disabled={saving || loading || !!loadError}>{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ClipboardCheck className="h-4 w-4" />}Save order</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const OrdersManagement = () => {
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [orderItems, setOrderItems] = useState<MarketplaceOrderItem[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<MarketplaceOrder | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    const { data, error } = await supabase.from("marketplace_orders").select("*").order("created_at", { ascending: false });
    if (error) {
      setLoadError(error.message);
      setLoading(false);
      toast.error("Could not load orders");
      return;
    }
    const loadedOrders = data ?? [];
    const orderIds = loadedOrders.map((order) => order.id);
    const itemResult = orderIds.length
      ? await supabase.from("marketplace_order_items").select("*").in("order_id", orderIds).order("created_at", { ascending: false })
      : { data: [], error: null };
    if (itemResult.error) {
      setLoadError(itemResult.error.message);
      setLoading(false);
      toast.error("Could not load the products attached to orders");
      return;
    }
    setOrders(loadedOrders);
    setOrderItems(itemResult.data ?? []);
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => orders.filter((order) => {
    const matchesText = `${order.order_number} ${order.customer_name} ${order.customer_email}`.toLowerCase().includes(search.toLowerCase());
    return matchesText && (statusFilter === "all" || (statusFilter === "needs_review" ? order.payment_status === "pending_review" : order.status === statusFilter));
  }), [orders, search, statusFilter]);

  return (
    <section className="space-y-5">
      <div><h2 className="font-display text-xl font-bold">Orders and payments</h2><p className="mt-1 text-sm text-muted-foreground">Review manual payments, update order status, and deliver digital items.</p></div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search order, customer, or email" className="pl-9" /></div>
        <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger className="w-full sm:w-52"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All orders</SelectItem><SelectItem value="needs_review">Payment review</SelectItem>{ORDER_STATES.map((state) => <SelectItem key={state} value={state}>{readableState(state)}</SelectItem>)}</SelectContent></Select>
      </div>
      {loading ? <div className="flex justify-center py-16"><LoaderCircle className="h-6 w-6 animate-spin text-accent" /></div> : loadError ? <p role="alert" className="rounded-md border border-destructive/40 p-4 text-sm text-destructive">Orders could not be loaded: {loadError}. Reopen this section to try again.</p> : filtered.length ? <div className="space-y-2">
        {filtered.map((order) => <article key={order.id} className="flex flex-col gap-3 rounded-md border border-border bg-card/60 p-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-muted"><ShoppingBag className="h-5 w-5 text-accent" /></div><div className="min-w-0"><p className="font-semibold">{order.order_number}</p><p className="truncate text-xs text-muted-foreground">{order.customer_name} · {order.customer_email}</p><p className="mt-1 truncate text-xs text-muted-foreground">{orderItems.filter((item) => item.order_id === order.id).map((item) => `${item.product_name} × ${item.quantity}`).join(" · ") || "No product details"}</p></div></div>
          <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end"><div><p className="font-semibold">{formatInr(order.total)}</p><p className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleDateString("en-IN")}</p></div><div className="text-right"><p className="text-sm">{readableState(order.status)}</p><p className={`text-xs ${order.payment_status === "pending_review" ? "text-primary" : "text-muted-foreground"}`}>Payment: {getMarketplacePaymentStatusLabel(order.payment_status)}</p><p className="max-w-40 truncate text-[11px] text-muted-foreground">{order.payment_reference ? `UTR ${order.payment_reference}` : "No reference yet"}</p></div><Button type="button" variant="outline" size="sm" onClick={() => setSelected(order)}>View Payment Details</Button></div>
        </article>)}
      </div> : <div className="rounded-md border border-dashed border-border py-16 text-center"><p className="font-medium">No orders yet</p><p className="mt-1 text-sm text-muted-foreground">Customer orders will appear here.</p></div>}
      {selected && <OrderEditor key={selected.id} order={selected} onClose={() => setSelected(null)} onUpdated={() => { void load(); }} />}
    </section>
  );
};

type ProfileRow = { id: string; name: string | null; email: string; mobile_number: string | null; created_at: string | null };
type CustomerOrderSummary = Pick<MarketplaceOrder, "id" | "order_number" | "total" | "status" | "created_at"> & { user_id: string };

export const CustomersManagement = () => {
  const [customers, setCustomers] = useState<ProfileRow[]>([]);
  const [orders, setOrders] = useState<CustomerOrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [expandedCustomer, setExpandedCustomer] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      supabase.from("profiles").select("id,name,email,mobile_number,created_at").order("created_at", { ascending: false }),
      supabase.from("marketplace_orders").select("id,user_id,order_number,total,status,created_at").order("created_at", { ascending: false }),
    ]).then(([profileResult, orderResult]) => {
      if (profileResult.error || orderResult.error) toast.error("Could not load customer records");
      setCustomers((profileResult.data ?? []) as ProfileRow[]);
      setOrders((orderResult.data ?? []) as CustomerOrderSummary[]);
      setLoading(false);
    });
  }, []);

  const filtered = customers.filter((customer) => `${customer.name ?? ""} ${customer.email} ${customer.mobile_number ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <section className="space-y-5">
      <div><h2 className="font-display text-xl font-bold">Customers</h2><p className="mt-1 text-sm text-muted-foreground">Search existing accounts and review marketplace purchase history.</p></div>
      <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, or phone" className="pl-9" /></div>
      {loading ? <div className="flex justify-center py-16"><LoaderCircle className="h-6 w-6 animate-spin text-accent" /></div> : filtered.length ? <div className="space-y-2">
        {filtered.map((customer) => {
          const customerOrders = orders.filter((order) => order.user_id === customer.id);
          const isExpanded = expandedCustomer === customer.id;
          return <article key={customer.id} className="rounded-md border border-border bg-card/60">
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted"><UserRound className="h-5 w-5 text-accent" /></div><div className="min-w-0"><p className="truncate font-semibold">{customer.name || "Customer"}</p><p className="truncate text-xs text-muted-foreground">{customer.email} · {customer.mobile_number || "No phone"}</p></div></div>
              <div className="flex items-center justify-between gap-4 sm:justify-end"><span className="text-sm text-muted-foreground">{customerOrders.length} order{customerOrders.length === 1 ? "" : "s"}</span><span className="font-semibold">{formatInr(customerOrders.reduce((total, order) => total + order.total, 0))}</span><Button type="button" variant="outline" size="sm" aria-expanded={isExpanded} onClick={() => setExpandedCustomer(isExpanded ? null : customer.id)}>{isExpanded ? "Hide history" : "Purchase history"}</Button></div>
            </div>
            {isExpanded && <div className="border-t border-border px-4 py-3">{customerOrders.length ? <div className="divide-y divide-border">{customerOrders.map((order) => <div key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span>{order.order_number}</span><span className="text-muted-foreground">{new Date(order.created_at).toLocaleDateString("en-IN")} · {readableState(order.status)}</span><span className="font-medium">{formatInr(order.total)}</span></div>)}</div> : <p className="py-2 text-sm text-muted-foreground">No marketplace purchases yet.</p>}</div>}
          </article>;
        })}
      </div> : <div className="rounded-md border border-dashed border-border py-16 text-center text-sm text-muted-foreground">No matching customers.</div>}
    </section>
  );
};

export default OrdersManagement;