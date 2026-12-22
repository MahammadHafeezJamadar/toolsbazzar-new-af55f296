import { useEffect, useState } from "react";
import { ArrowUp, Scale, ShieldCheck } from "lucide-react";
import StoreHeader from "@/components/marketplace/StoreHeader";
import StoreFooter from "@/components/marketplace/StoreFooter";

const sections = [
  {
    title: "Introduction",
    paragraphs: [
      "These Terms & Conditions describe the rules for browsing ToolsBazzar, creating an account, placing orders, making payments, and receiving digital products or services. In these terms, “ToolsBazzar”, “we”, “us”, and “our” refer to [insert the registered legal entity or individual operating ToolsBazzar].",
      "Before publishing, the operator should add its registered legal name and business address. These terms apply together with any product-specific details shown on the listing and at checkout; where a listing gives a more specific product rule, review it before ordering.",
    ],
  },
  {
    title: "Acceptance of Terms",
    paragraphs: [
      "By visiting the website, registering, or placing an order, you confirm that you have read and agree to these terms and any applicable product or subscription conditions presented before purchase. If you do not agree, do not create an account or place an order.",
      "You must meet the minimum age and legal-capacity requirements that apply where you live. The operator must confirm and insert the intended minimum age here: [insert approved minimum-age requirement].",
    ],
  },
  {
    title: "User Account Responsibilities",
    paragraphs: [
      "Keep your account information accurate and current, and use an email address and contact details that you can access. You are responsible for activity carried out through your account, except where applicable law provides otherwise.",
      "Do not impersonate another person, provide misleading order information, or use the account to interfere with the website or another customer’s access. Tell ToolsBazzar promptly if you believe someone has accessed your account without permission.",
    ],
  },
  {
    title: "Digital Products and Services",
    paragraphs: [
      "ToolsBazzar offers digital products and services, which may include software access, subscriptions, digital credentials, or other electronically delivered items. What is included in a particular purchase is limited to the description, plan, quantity, validity, and delivery information shown for that item when you order.",
      "A purchase does not grant ownership of a third-party brand, platform, software, or intellectual property. Use any supplied product only within the permissions and restrictions stated by its provider and the applicable listing.",
    ],
  },
  {
    title: "Product Descriptions and Availability",
    paragraphs: [
      "We aim to display product names, features, options, validity, stock, and applicable warranty information clearly. Review the complete listing and selected option before paying; short summaries do not replace the full product details.",
      "Listings can change or become unavailable. If an item cannot be supplied after an order is placed, ToolsBazzar will contact you about the next step under the approved order and refund policy. The operator should specify that policy here: [insert unavailable-product resolution policy].",
    ],
  },
  {
    title: "Pricing and Payments",
    paragraphs: [
      "Prices and the order total are shown in Indian rupees (INR) unless the checkout clearly states otherwise. The amount displayed at checkout for your confirmed order is the amount to pay. Check the selected product, quantity, and total before completing payment.",
      "Where UPI is offered, use only the payment instructions shown in the checkout for that order. Payment references and optional proof images are reviewed by the ToolsBazzar team; entering a transaction reference or uploading a screenshot does not itself approve a payment. Do not send money to payment details obtained from an unverified source.",
    ],
  },
  {
    title: "Order Confirmation",
    paragraphs: [
      "An order confirmation acknowledges that the website received your order; it is not, by itself, confirmation that payment has cleared or that an item has been delivered. Check your account for the current order and payment status.",
      "For a manual UPI order, the order remains pending verification until the payment is checked independently. If you enter an incorrect amount, reference, or contact detail, contact support with the order number so the team can review it.",
    ],
  },
  {
    title: "Digital Product Delivery",
    paragraphs: [
      "Digital delivery is made through the order or account area, or another method stated on the listing. Delivery can proceed only after the required payment has been approved and the product’s delivery information is available for that order.",
      "Do not treat an order as delivered until its status and delivery details are shown in your account. If an approved order has no accessible delivery details, contact support with the order number; do not share passwords or payment credentials in a public channel.",
    ],
  },
  {
    title: "Account Activation",
    paragraphs: [
      "If a purchase includes activation or account access, the activation steps and any information you must provide will be described on the listing or communicated through the order. The team may need to verify payment and the relevant account details before activation.",
      "Activation timing depends on the product and completion of those checks. No activation time is promised here; any service-specific target must be stated on the relevant listing or in a written confirmation from ToolsBazzar.",
    ],
  },
  {
    title: "Subscription Validity",
    paragraphs: [
      "A subscription’s plan, access scope, start point, and validity period are the details shown on the applicable listing or order confirmation. Please check these details before purchase, especially where a plan is time-limited or has usage limits.",
      "Unless a product page or written confirmation states otherwise, do not assume that a subscription renews automatically, can be transferred, or continues after its displayed validity ends. Any renewal, extension, or cancellation process must be shown for that product.",
    ],
  },
  {
    title: "Warranty Policy",
    paragraphs: [
      "A warranty or support commitment applies only when it is expressly described on the product listing or in a written order confirmation. That description should identify its scope, duration, exclusions, and how to request assistance.",
      "Where no warranty details are shown, no additional product-specific warranty is stated by these terms. This wording does not remove any rights that cannot lawfully be excluded. The operator should insert any general warranty policy here: [insert approved warranty policy, if applicable].",
    ],
  },
  {
    title: "Replacement Policy",
    paragraphs: [
      "Replacement eligibility, evidence required, time limits, and the remedy available depend on the product-specific replacement terms shown before purchase. Contact support promptly if the delivered item does not match the confirmed order or cannot be accessed as described.",
      "No replacement period or automatic replacement guarantee is created by this page. The operator must add the approved general replacement rules here: [insert replacement eligibility, time limits, and remedy].",
    ],
  },
  {
    title: "Refund and Cancellation Policy",
    paragraphs: [
      "Refund and cancellation eligibility can depend on the product, its delivery or activation status, the reason for the request, and applicable law. Check the current refund terms displayed for the product or order before paying.",
      "The website’s general refund rules have not been specified in the information available for this page. Before publication, replace this notice with the approved policy, including eligible cases, exclusions, request process, and any processing method or timeframe: [insert approved refund and cancellation policy]. Nothing here limits rights that applicable law does not allow the operator to limit.",
    ],
  },
  {
    title: "Usage Limits and Quotas",
    paragraphs: [
      "Some products may include usage caps, device limits, credits, or other quotas. Any limits that apply must be stated on the relevant listing, plan, or in-product instructions and form part of that product’s conditions.",
      "Do not attempt to bypass a stated limit, share access in a way that defeats it, or use automation to obtain access beyond the purchased allowance. If a limit is unclear, ask support before relying on additional usage.",
    ],
  },
  {
    title: "Fair Usage Policy",
    paragraphs: [
      "Use products and the website for their intended, lawful purpose and in accordance with the provider’s terms. Do not resell, redistribute, scrape, disrupt, reverse engineer, or use access in a manner prohibited by the applicable product terms or law.",
      "Any product-specific fair-use threshold or restriction should be disclosed on its listing. ToolsBazzar should not apply an undisclosed numerical quota; contact support if a product’s published usage rules are unclear.",
    ],
  },
  {
    title: "Account Security",
    paragraphs: [
      "Use a strong, unique password where the service allows one, keep sign-in and recovery details private, and sign out on devices you do not control. ToolsBazzar will not ask you to post a password, one-time code, or full payment credential in a public support message.",
      "If you suspect compromise, contact support promptly and take any available steps to secure the affected email or third-party account. Do not use another person’s credentials or attempt to access accounts that are not yours.",
    ],
  },
  {
    title: "Third-Party Services",
    paragraphs: [
      "Some digital products rely on services, software, networks, or accounts operated by third parties. Those providers may have their own terms, privacy notices, availability, and support channels, which you should review before using the product.",
      "ToolsBazzar does not control every third-party service or its changes. Any responsibility, remedy, or support commitment for a third-party product must be assessed under the listing and applicable law; do not assume that a provider’s service will remain unchanged or continuously available.",
    ],
  },
  {
    title: "Service Interruptions and Maintenance",
    paragraphs: [
      "The website or a third-party product may occasionally be unavailable because of maintenance, network issues, provider changes, or events outside reasonable control. Where practical, ToolsBazzar will use the available support or account channel to communicate material order-related updates.",
      "No uninterrupted-availability guarantee is made by this page. The operator should add any approved service-level commitment or planned-maintenance notice policy here: [insert commitment, if any].",
    ],
  },
  {
    title: "Account Suspension and Termination",
    paragraphs: [
      "The operator may need to restrict or suspend access to investigate suspected fraud, protect accounts or systems, comply with law, or address a material breach of these terms. Where appropriate and legally permitted, the customer should be told the reason and how to contact support about the decision.",
      "Any effect of suspension or closure on active orders, remaining validity, or refunds must follow the approved product and refund policies and applicable law. The operator should insert the notice and appeal process here: [insert approved suspension and termination procedure].",
    ],
  },
  {
    title: "Customer Support",
    paragraphs: [
      "For help with an order, payment review, or delivery, contact ToolsBazzar through WhatsApp at +91 94486 46624. Include the order number and a short description of the issue. Do not send passwords, one-time codes, or complete payment credentials.",
      "Support availability and response times are not guaranteed by these terms. Any official support hours or response target should be added here only after approval: [insert support hours or response target, if applicable].",
    ],
  },
  {
    title: "Limitation of Liability",
    paragraphs: [
      "Nothing in these terms excludes liability or a remedy that applicable law does not permit the operator to exclude or limit. The operator remains responsible for obligations that cannot lawfully be disclaimed.",
      "The business-specific liability cap, excluded loss categories, and any exceptions have not been supplied. They require review and approval before publication: [insert legally reviewed limitation of liability and exceptions].",
    ],
  },
  {
    title: "Privacy and Data Protection",
    paragraphs: [
      "Account, order, payment-reference, and support information may be needed to operate the marketplace, verify orders, deliver purchases, and respond to requests. The precise data collected, purposes, retention periods, sharing, security practices, and applicable privacy rights must be described in the approved Privacy Policy.",
      "A complete Privacy Policy link and the operator’s approved data-handling disclosures have not been provided for this page. Add them before publication: [insert Privacy Policy URL and approved data-protection details]. Contact support for a copy of the current privacy information while that link is being prepared.",
    ],
  },
  {
    title: "Changes to Terms",
    paragraphs: [
      "The operator may update these terms when the service, products, or legal requirements change. The page should show the date of the latest revision, and material changes should be communicated through an appropriate website or account notice where required.",
      "Changes should not be used to remove rights that already apply to a completed order or to override mandatory legal protections. Review this page periodically and check any product-specific terms again before placing a new order.",
    ],
  },
  {
    title: "Contact Information",
    paragraphs: [
      "For customer support, message ToolsBazzar on WhatsApp at +91 94486 46624. Please include your order number when asking about a purchase, and avoid sending sensitive sign-in credentials.",
      "Registered operator name: [insert registered legal entity or individual name]. Registered or business address: [insert complete address]. Official email: [insert monitored contact email]. Governing law and dispute forum: [insert jurisdiction and dispute process after legal review].",
    ],
  },
] as const;

const sectionId = (index: number) => `terms-section-${index + 1}`;

const Terms = () => {
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const goToSection = (index: number) => {
    setMobileTocOpen(false);
    const targetId = sectionId(index);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  };

  return (
    <div className="storefront-theme min-h-screen bg-background pb-[calc(6rem_+_env(safe-area-inset-bottom,0px))] text-foreground md:pb-0">
      <StoreHeader />
      <main>
        <header className="border-b border-border/70 bg-card/30">
          <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 sm:py-14 lg:py-16">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
              <Scale className="h-4 w-4" aria-hidden="true" /> Legal information
            </p>
            <h1 className="max-w-3xl font-display text-3xl font-extrabold tracking-tight sm:text-5xl">Terms &amp; Conditions</h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">
              Please read these terms before using ToolsBazzar or placing an order. They explain how orders, manual payment review, digital delivery, subscriptions, and customer support work.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span>Last updated: December 22, 2026</span>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />Payments are manually verified</span>
            </div>
            <div role="note" className="mt-6 max-w-4xl rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm leading-6 text-muted-foreground">
              <strong className="text-foreground">Owner review required:</strong> Details in square brackets are placeholders because the approved legal entity, refund, warranty, privacy, and dispute policies were not available in the project. Confirm or replace them before treating this page as final legal advice.
            </div>
          </div>
        </header>

        <div className="mx-auto grid max-w-[1440px] gap-6 px-4 py-7 sm:px-6 sm:py-10 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
          <details className="rounded-2xl border border-border bg-card/70 lg:hidden" open={mobileTocOpen} onToggle={(event) => setMobileTocOpen(event.currentTarget.open)}>
            <summary className="cursor-pointer list-none px-4 py-3 font-display text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              On this page <span className="ml-1 text-xs font-normal text-muted-foreground">({sections.length} sections)</span>
            </summary>
            <nav aria-label="Terms table of contents" className="grid grid-cols-1 gap-1 border-t border-border p-3 sm:grid-cols-2">
              {sections.map((section, index) => (
                <button key={section.title} type="button" aria-label={`${index + 1} ${section.title}`} onClick={() => goToSection(index)} className="rounded-lg px-3 py-2 text-left text-xs leading-5 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="mr-2 font-semibold text-primary">{String(index + 1).padStart(2, "0")}</span>{section.title}
                </button>
              ))}
            </nav>
          </details>

          <aside className="hidden lg:block">
            <nav aria-label="Terms table of contents" className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-2xl border border-border bg-card/60 p-4">
              <h2 className="mb-3 px-2 font-display text-sm font-bold">On this page</h2>
              <ol className="space-y-0.5">
                {sections.map((section, index) => (
                  <li key={section.title}>
                    <button type="button" aria-label={`${index + 1} ${section.title}`} onClick={() => goToSection(index)} className="w-full rounded-lg px-2 py-2 text-left text-xs leading-5 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="mr-2 font-semibold text-primary">{String(index + 1).padStart(2, "0")}</span>{section.title}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>

          <div className="min-w-0 space-y-4 sm:space-y-5">
            {sections.map((section, index) => (
              <section key={section.title} id={sectionId(index)} className="scroll-mt-24 rounded-2xl border border-border/80 bg-card/60 p-5 sm:p-7">
                <div className="mb-3 flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">{String(index + 1).padStart(2, "0")}</span>
                  <h2 className="pt-1 font-display text-lg font-bold sm:text-xl">{section.title}</h2>
                </div>
                <div className="space-y-3 pl-0 sm:pl-11">
                  {section.paragraphs.map((paragraph) => <p key={paragraph} className="text-sm leading-7 text-muted-foreground sm:text-[15px]">{paragraph}</p>)}
                </div>
              </section>
            ))}
            <div className="flex justify-end pt-2">
              <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-primary/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Back to top <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
};

export default Terms;