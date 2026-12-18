"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { saveSettingsAction, sendTestSettingsAction } from "@/app/admin/settings/actions";
import {
  ARTWORK_EXTENSION_CHOICES,
  defaultShopConfig,
  parseEmailList,
  publicSettings,
  type ShopConfigPublic,
  type ShopSettingsWrite,
} from "@/lib/shop-config";

const tabs = [
  ["notifications", "Notifications"],
  ["shop", "Shop"],
  ["checkout", "Checkout"],
  ["artwork", "Artwork"],
  ["branding", "Branding"],
  ["site", "Site"],
] as const;

type TabId = (typeof tabs)[number][0];

type MailText = { to: string; cc: string; bcc: string };

export function ShopSettingsForm({
  initial,
  notice,
}: {
  initial: ShopConfigPublic;
  notice: string;
}) {
  const [baseline, setBaseline] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [mail, setMail] = useState<MailText>(() => mailText(initial));
  const [baselineMail, setBaselineMail] = useState<MailText>(() => mailText(initial));
  const [smtpPassword, setSmtpPassword] = useState("");
  const [clearSmtpPassword, setClearSmtpPassword] = useState(false);
  const [tab, setTab] = useState<TabId>("notifications");
  const [pending, setPending] = useState<"save" | "test" | null>(null);
  const [message, setMessage] = useState("");
  const [testMessage, setTestMessage] = useState("");

  const dirty =
    comparable(draft, mail) !== comparable(baseline, baselineMail) ||
    smtpPassword.length > 0 ||
    clearSmtpPassword;

  useEffect(() => {
    if (!dirty) {
      return;
    }
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    function onClick(event: MouseEvent) {
      const anchor = (event.target as Element | null)?.closest("a");
      if (!anchor || anchor.target === "_blank") {
        return;
      }
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) {
        return;
      }
      if (!window.confirm("Leave without saving these settings?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  function applySaved(config: ShopConfigPublic) {
    const nextMail = mailText(config);
    setBaseline(config);
    setDraft(config);
    setMail(nextMail);
    setBaselineMail(nextMail);
    setSmtpPassword("");
    setClearSmtpPassword(false);
  }

  function resetSaved() {
    setDraft(baseline);
    setMail(baselineMail);
    setSmtpPassword("");
    setClearSmtpPassword(false);
    setMessage("");
    setTestMessage("");
  }

  function resetDefaults() {
    const defaults = publicSettings(defaultShopConfig());
    setDraft(defaults);
    setMail(mailText(defaults));
    setSmtpPassword("");
    setClearSmtpPassword(baseline.smtp.passwordSet);
    setMessage(
      baseline.smtp.passwordSet
        ? "Defaults are in the form. Saving also removes the mail password."
        : "Defaults are in the form. Save to keep them.",
    );
  }

  async function onSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const write = buildWrite(draft, mail, smtpPassword, clearSmtpPassword);
    if ("error" in write) {
      setMessage(write.error);
      return;
    }
    setPending("save");
    setMessage("");
    const result = await saveSettingsAction(write);
    setPending(null);
    setMessage(result.message);
    if (result.ok) {
      applySaved(result.config);
    }
  }

  async function onTest() {
    const write = buildWrite(draft, mail, smtpPassword, clearSmtpPassword);
    if ("error" in write) {
      setTestMessage(write.error);
      return;
    }
    setPending("test");
    setTestMessage("");
    const result = await sendTestSettingsAction(write);
    setPending(null);
    setTestMessage(result.message);
  }

  return (
    <form onSubmit={onSave} className="mt-8">
      {notice ? (
        <p className="border border-accent/40 bg-paper-raised px-4 py-3 text-sm leading-6 text-ink" role="status">
          {notice}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {dirty ? "Unsaved changes" : "All changes saved"}
          {baseline.updatedAt ? ` · Last saved ${formatStamp(baseline.updatedAt)}` : ""}
          {baseline.updatedBy ? ` by ${baseline.updatedBy}` : ""}
        </p>
        <p role={message === "Saved." ? "status" : "alert"} className="text-sm text-ink">
          {message}
        </p>
      </div>
      <div role="tablist" aria-label="Shop settings" className="mt-4 flex gap-2 overflow-x-auto">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => setTab(id)}
            className={
              tab === id
                ? "rounded-full bg-ink px-3 py-1.5 text-sm text-paper"
                : "rounded-full border border-line px-3 py-1.5 text-sm text-ink"
            }
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-6 grid gap-5">
        {tab === "notifications" ? (
          <Notifications
            draft={draft}
            mail={mail}
            smtpPassword={smtpPassword}
            clearSmtpPassword={clearSmtpPassword}
            pending={pending === "test"}
            testMessage={testMessage}
            onDraft={setDraft}
            onMail={setMail}
            onPassword={setSmtpPassword}
            onClear={setClearSmtpPassword}
            onTest={onTest}
          />
        ) : null}
        {tab === "shop" ? <ShopFields draft={draft} onDraft={setDraft} /> : null}
        {tab === "checkout" ? <CheckoutFields draft={draft} onDraft={setDraft} /> : null}
        {tab === "artwork" ? <ArtworkFields draft={draft} onDraft={setDraft} /> : null}
        {tab === "branding" ? <BrandingFields draft={draft} onDraft={setDraft} /> : null}
        {tab === "site" ? <SiteFields draft={draft} onDraft={setDraft} /> : null}
      </div>

      <div className="sticky bottom-0 z-30 mt-8 flex flex-wrap items-center gap-3 border-t border-line bg-paper/95 py-3">
        <button type="submit" disabled={pending !== null} className={buttonClass}>
          {pending === "save" ? "Saving…" : "Save changes"}
        </button>
        <button type="button" onClick={resetSaved} disabled={!dirty || pending !== null} className={quietButtonClass}>
          Reset to last saved
        </button>
        <button type="button" onClick={resetDefaults} disabled={pending !== null} className={quietButtonClass}>
          Reset to defaults
        </button>
      </div>
    </form>
  );
}

function Notifications({
  draft,
  mail,
  smtpPassword,
  clearSmtpPassword,
  pending,
  testMessage,
  onDraft,
  onMail,
  onPassword,
  onClear,
  onTest,
}: {
  draft: ShopConfigPublic;
  mail: MailText;
  smtpPassword: string;
  clearSmtpPassword: boolean;
  pending: boolean;
  testMessage: string;
  onDraft: (next: ShopConfigPublic) => void;
  onMail: (next: MailText) => void;
  onPassword: (value: string) => void;
  onClear: (value: boolean) => void;
  onTest: () => void;
}) {
  const notes = draft.notifications;
  return (
    <>
      <Check
        checked={notes.orderReceivedEnabled}
        onChange={(orderReceivedEnabled) => onDraft(patch(draft, "notifications", { orderReceivedEnabled }))}
        label="Email the shop when a customer order is received"
      />
      <Field label="To" hint="Production desk. Separate addresses with commas.">
        <input
          value={mail.to}
          onChange={(event) => onMail({ ...mail, to: event.target.value })}
          className={fieldClass}
          autoComplete="off"
        />
      </Field>
      <Field label="BCC" hint="Copies sent with every new-order alert. The customer does not see these addresses.">
        <input
          value={mail.bcc}
          onChange={(event) => onMail({ ...mail, bcc: event.target.value })}
          className={fieldClass}
          autoComplete="off"
        />
      </Field>
      <Field label="CC" hint="Optional copies, visible to the other shop recipients.">
        <input
          value={mail.cc}
          onChange={(event) => onMail({ ...mail, cc: event.target.value })}
          className={fieldClass}
          autoComplete="off"
        />
      </Field>
      <Check
        checked={notes.customerOrderConfirmationEnabled}
        onChange={(customerOrderConfirmationEnabled) =>
          onDraft(patch(draft, "notifications", { customerOrderConfirmationEnabled }))
        }
        label="Email the customer a confirmation when the order is received"
      />
      <Check
        checked={notes.orderStatusUpdateEmailsEnabled}
        onChange={(orderStatusUpdateEmailsEnabled) =>
          onDraft(patch(draft, "notifications", { orderStatusUpdateEmailsEnabled }))
        }
        label="Email the customer when the desk changes the order status"
      />
      <p className="text-sm leading-6 text-muted">
        Stock alerts and payment-failure alerts are not sent. This shop does not track inventory or charge cards on the site.
      </p>
      <Field label="From name">
        <input
          value={notes.fromName}
          onChange={(event) => onDraft(patch(draft, "notifications", { fromName: event.target.value }))}
          className={fieldClass}
        />
      </Field>
      <Field label="From email">
        <input
          type="email"
          value={notes.fromEmail}
          onChange={(event) => onDraft(patch(draft, "notifications", { fromEmail: event.target.value }))}
          className={fieldClass}
        />
      </Field>
      <Field label="Reply-To">
        <input
          type="email"
          value={notes.replyToEmail}
          onChange={(event) => onDraft(patch(draft, "notifications", { replyToEmail: event.target.value }))}
          className={fieldClass}
        />
      </Field>
      <Field label="Mail host">
        <input
          value={draft.smtp.host}
          onChange={(event) => onDraft(patch(draft, "smtp", { host: event.target.value }))}
          className={fieldClass}
          placeholder="smtp.example.com"
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Port">
          <input
            type="number"
            min={1}
            max={65535}
            value={draft.smtp.port}
            onChange={(event) => onDraft(patch(draft, "smtp", { port: Number(event.target.value) }))}
            className={fieldClass}
          />
        </Field>
        <Check
          checked={draft.smtp.secure}
          onChange={(secure) => onDraft(patch(draft, "smtp", { secure }))}
          label="Implicit TLS (port 465). Leave off for STARTTLS on 587."
        />
      </div>
      <Field label="Mail username">
        <input
          value={draft.smtp.user}
          onChange={(event) => onDraft(patch(draft, "smtp", { user: event.target.value }))}
          className={fieldClass}
          autoComplete="off"
        />
      </Field>
      <Field
        label="Mail password"
        hint={
          draft.smtp.passwordSet
            ? "A password is saved. Leave this blank to keep it."
            : "Not saved yet. It is stored on the server and is not shown again."
        }
      >
        <input
          type="password"
          value={smtpPassword}
          onChange={(event) => onPassword(event.target.value)}
          className={fieldClass}
          autoComplete="new-password"
          placeholder={draft.smtp.passwordSet ? "••••••••" : ""}
        />
      </Field>
      {draft.smtp.passwordSet ? (
        <Check checked={clearSmtpPassword} onChange={onClear} label="Remove the saved mail password" />
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onTest} disabled={pending} className={quietButtonClass}>
          {pending ? "Sending…" : "Send test order email"}
        </button>
        <p role="status" className="text-sm text-ink">
          {testMessage}
        </p>
      </div>
    </>
  );
}

function ShopFields({
  draft,
  onDraft,
}: {
  draft: ShopConfigPublic;
  onDraft: (next: ShopConfigPublic) => void;
}) {
  const general = draft.general;
  return (
    <>
      <Field label="Store name">
        <input
          value={general.storeName}
          onChange={(event) => onDraft(patch(draft, "general", { storeName: event.target.value }))}
          className={fieldClass}
        />
      </Field>
      <Field label="Legal name">
        <input
          value={general.legalName}
          onChange={(event) => onDraft(patch(draft, "general", { legalName: event.target.value }))}
          className={fieldClass}
        />
      </Field>
      <Field label="Tagline">
        <input
          value={general.tagline}
          onChange={(event) => onDraft(patch(draft, "general", { tagline: event.target.value }))}
          className={fieldClass}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Support email">
          <input
            type="email"
            value={general.supportEmail}
            onChange={(event) => onDraft(patch(draft, "general", { supportEmail: event.target.value }))}
            className={fieldClass}
          />
        </Field>
        <Field label="Support phone">
          <input
            value={general.supportPhone}
            onChange={(event) => onDraft(patch(draft, "general", { supportPhone: event.target.value }))}
            className={fieldClass}
          />
        </Field>
      </div>
      <Field label="Address">
        <textarea
          value={general.address}
          onChange={(event) => onDraft(patch(draft, "general", { address: event.target.value }))}
          className={`${fieldClass} h-auto py-2`}
          rows={3}
        />
      </Field>
      <Field label="Hours">
        <textarea
          value={general.hours}
          onChange={(event) => onDraft(patch(draft, "general", { hours: event.target.value }))}
          className={`${fieldClass} h-auto py-2`}
          rows={2}
        />
      </Field>
      <Field label="Timezone" hint="Used for the noon cutoff on ready dates. Example: America/Los_Angeles.">
        <input
          value={general.timezone}
          onChange={(event) => onDraft(patch(draft, "general", { timezone: event.target.value }))}
          className={fieldClass}
        />
      </Field>
      <p className="text-sm leading-6 text-muted">Catalog prices stay in US dollars (en-US).</p>
    </>
  );
}

function CheckoutFields({
  draft,
  onDraft,
}: {
  draft: ShopConfigPublic;
  onDraft: (next: ShopConfigPublic) => void;
}) {
  const checkout = draft.checkout;
  return (
    <>
      <p className="text-sm leading-6 text-muted">
        Order codes are assigned by the database as JY-YYYY-NNNN. This screen does not change that sequence.
      </p>
      <Check
        checked={checkout.allowGuestCheckout}
        onChange={(allowGuestCheckout) => onDraft(patch(draft, "checkout", { allowGuestCheckout }))}
        label="Allow guest checkout"
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Minimum order (USD)">
          <input
            type="number"
            min={0}
            step="0.01"
            value={checkout.minOrderAmount}
            onChange={(event) =>
              onDraft(patch(draft, "checkout", { minOrderAmount: Number(event.target.value) }))
            }
            className={fieldClass}
          />
        </Field>
        <Field label="Cancellation window (hours)" hint="Shown to the customer. The desk still confirms each cancellation.">
          <input
            type="number"
            min={0}
            max={168}
            value={checkout.cancellationWindowHours}
            onChange={(event) =>
              onDraft(patch(draft, "checkout", { cancellationWindowHours: Number(event.target.value) }))
            }
            className={fieldClass}
          />
        </Field>
      </div>
      <Field label="Tax">
        <select
          value={checkout.taxMode}
          onChange={(event) =>
            onDraft(patch(draft, "checkout", { taxMode: event.target.value as typeof checkout.taxMode }))
          }
          className={fieldClass}
        >
          <option value="disabled">Disabled</option>
          <option value="exclusive">Add the rate on top of the quote</option>
          <option value="inclusive">Quote already includes tax</option>
        </select>
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Tax rate (%)">
          <input
            type="number"
            min={0}
            max={30}
            step="0.01"
            value={checkout.defaultTaxRate}
            onChange={(event) =>
              onDraft(patch(draft, "checkout", { defaultTaxRate: Number(event.target.value) }))
            }
            className={fieldClass}
          />
        </Field>
        <Field label="Tax ID" hint="Printed on the order confirmation when set.">
          <input
            value={checkout.taxId}
            onChange={(event) => onDraft(patch(draft, "checkout", { taxId: event.target.value }))}
            className={fieldClass}
          />
        </Field>
      </div>
      <p className="text-sm leading-6 text-muted">
        Shipping rates are not calculated on this site. Customers arrange delivery with the shop.
      </p>
      <Check
        checked={checkout.localPickupEnabled}
        onChange={(localPickupEnabled) => onDraft(patch(draft, "checkout", { localPickupEnabled }))}
        label="Show local pickup instructions on the order page"
      />
      <Field label="Pickup instructions">
        <textarea
          value={checkout.pickupInstructions}
          onChange={(event) => onDraft(patch(draft, "checkout", { pickupInstructions: event.target.value }))}
          className={`${fieldClass} h-auto py-2`}
          rows={3}
        />
      </Field>
    </>
  );
}

function ArtworkFields({
  draft,
  onDraft,
}: {
  draft: ShopConfigPublic;
  onDraft: (next: ShopConfigPublic) => void;
}) {
  const uploads = draft.uploads;
  return (
    <>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium text-ink">Allowed file types</legend>
        <p className="text-sm leading-6 text-muted">
          The artwork bucket already accepts PDF, PNG, JPG, AI, and EPS. TIFF and PSD also need to be allowed on the bucket before those uploads succeed.
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          {ARTWORK_EXTENSION_CHOICES.map((extension) => (
            <label key={extension} className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={uploads.allowedExtensions.includes(extension)}
                onChange={() => {
                  const next = uploads.allowedExtensions.includes(extension)
                    ? uploads.allowedExtensions.filter((item) => item !== extension)
                    : [...uploads.allowedExtensions, extension];
                  onDraft(patch(draft, "uploads", { allowedExtensions: next }));
                }}
              />
              {extension.toUpperCase()}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Max file size (MB)" hint="50 MB is the bucket limit.">
        <input
          type="number"
          min={1}
          max={50}
          value={uploads.maxFileSizeMb}
          onChange={(event) => onDraft(patch(draft, "uploads", { maxFileSizeMb: Number(event.target.value) }))}
          className={fieldClass}
        />
      </Field>
      <Check
        checked={uploads.requireArtworkAtCheckout}
        onChange={(requireArtworkAtCheckout) => onDraft(patch(draft, "uploads", { requireArtworkAtCheckout }))}
        label="Require a file before the order is placed"
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Bleed warning (inches)">
          <input
            type="number"
            min={0}
            max={1}
            step="0.001"
            value={uploads.bleedInches}
            onChange={(event) => onDraft(patch(draft, "uploads", { bleedInches: Number(event.target.value) }))}
            className={fieldClass}
          />
        </Field>
        <Field label="Minimum DPI warning">
          <input
            type="number"
            min={72}
            max={600}
            value={uploads.minimumDpi}
            onChange={(event) => onDraft(patch(draft, "uploads", { minimumDpi: Number(event.target.value) }))}
            className={fieldClass}
          />
        </Field>
      </div>
      <Check
        checked={uploads.proofRequired}
        onChange={(proofRequired) => onDraft(patch(draft, "uploads", { proofRequired }))}
        label="Tell customers a proof is required before production"
      />
    </>
  );
}

function BrandingFields({
  draft,
  onDraft,
}: {
  draft: ShopConfigPublic;
  onDraft: (next: ShopConfigPublic) => void;
}) {
  const branding = draft.branding;
  return (
    <>
      <Field label="Logo URL" hint="https link or a path such as /logo.png. Shown in the header.">
        <input
          value={branding.logoUrl}
          onChange={(event) => onDraft(patch(draft, "branding", { logoUrl: event.target.value }))}
          className={fieldClass}
        />
      </Field>
      <Field label="Favicon URL">
        <input
          value={branding.faviconUrl}
          onChange={(event) => onDraft(patch(draft, "branding", { faviconUrl: event.target.value }))}
          className={fieldClass}
        />
      </Field>
      <Field label="Share image URL">
        <input
          value={branding.ogImageUrl}
          onChange={(event) => onDraft(patch(draft, "branding", { ogImageUrl: event.target.value }))}
          className={fieldClass}
        />
      </Field>
      <Field label="Default meta title" hint="Leave blank to use the store name.">
        <input
          value={branding.defaultMetaTitle}
          onChange={(event) => onDraft(patch(draft, "branding", { defaultMetaTitle: event.target.value }))}
          className={fieldClass}
        />
      </Field>
      <Field label="Default meta description">
        <textarea
          value={branding.defaultMetaDescription}
          onChange={(event) => onDraft(patch(draft, "branding", { defaultMetaDescription: event.target.value }))}
          className={`${fieldClass} h-auto py-2`}
          rows={3}
        />
      </Field>
      <Check
        checked={branding.indexingEnabled}
        onChange={(indexingEnabled) => onDraft(patch(draft, "branding", { indexingEnabled }))}
        label="Allow search engines to index the site"
      />
      <Check
        checked={branding.announcementEnabled}
        onChange={(announcementEnabled) => onDraft(patch(draft, "branding", { announcementEnabled }))}
        label="Show an announcement banner"
      />
      <Field label="Announcement">
        <textarea
          value={branding.announcement}
          onChange={(event) => onDraft(patch(draft, "branding", { announcement: event.target.value }))}
          className={`${fieldClass} h-auto py-2`}
          rows={2}
        />
      </Field>
    </>
  );
}

function SiteFields({
  draft,
  onDraft,
}: {
  draft: ShopConfigPublic;
  onDraft: (next: ShopConfigPublic) => void;
}) {
  const site = draft.integrations;
  return (
    <>
      <p className="text-sm leading-6 text-muted">
        The shop confirms payment with the customer and does not store cards. Sandbox or live here is a label for the desk, not a card processor.
      </p>
      <Field label="Payment label">
        <select
          value={site.paymentMode}
          onChange={(event) =>
            onDraft(patch(draft, "integrations", { paymentMode: event.target.value as typeof site.paymentMode }))
          }
          className={fieldClass}
        >
          <option value="sandbox">Sandbox / test</option>
          <option value="live">Live / production</option>
        </select>
      </Field>
      <Check
        checked={site.analyticsEnabled}
        onChange={(analyticsEnabled) => onDraft(patch(draft, "integrations", { analyticsEnabled }))}
        label="Load the analytics tag on the storefront"
      />
      <Field label="Analytics ID" hint="G-…, GTM-…, or a numeric Meta pixel id.">
        <input
          value={site.analyticsId}
          onChange={(event) => onDraft(patch(draft, "integrations", { analyticsId: event.target.value }))}
          className={fieldClass}
        />
      </Field>
      <Field
        label="Session timeout (minutes)"
        hint="Applies when Remember me is off. A remembered sign-in still lasts 30 days."
      >
        <input
          type="number"
          min={15}
          max={1440}
          value={site.sessionTimeoutMinutes}
          onChange={(event) =>
            onDraft(patch(draft, "integrations", { sessionTimeoutMinutes: Number(event.target.value) }))
          }
          className={fieldClass}
        />
      </Field>
      <p className="text-sm leading-6 text-muted">
        Staff access is the STAFF_EMAILS list. Sign-in is handled by Supabase Auth.
      </p>
      <Check
        checked={site.maintenanceMode}
        onChange={(maintenanceMode) => onDraft(patch(draft, "integrations", { maintenanceMode }))}
        label="Storefront maintenance mode. Signed-in admins can still browse."
      />
      <Field label="Maintenance message">
        <textarea
          value={site.maintenanceMessage}
          onChange={(event) => onDraft(patch(draft, "integrations", { maintenanceMessage: event.target.value }))}
          className={`${fieldClass} h-auto py-2`}
          rows={3}
        />
      </Field>
    </>
  );
}

function patch<K extends keyof ShopConfigPublic>(
  draft: ShopConfigPublic,
  section: K,
  value: Partial<ShopConfigPublic[K]>,
): ShopConfigPublic {
  const current = draft[section];
  if (!current || typeof current !== "object") {
    return draft;
  }
  return { ...draft, [section]: { ...current, ...value } };
}

function buildWrite(
  draft: ShopConfigPublic,
  mail: MailText,
  smtpPassword: string,
  clearSmtpPassword: boolean,
): ShopSettingsWrite | { error: string } {
  const to = parseEmailList(mail.to, "To");
  const cc = parseEmailList(mail.cc, "CC");
  const bcc = parseEmailList(mail.bcc, "BCC");
  if ("error" in to) return to;
  if ("error" in cc) return cc;
  if ("error" in bcc) return bcc;
  return {
    config: {
      ...draft,
      notifications: {
        ...draft.notifications,
        orderToEmails: to.emails,
        orderCcEmails: cc.emails,
        orderBccEmails: bcc.emails,
      },
    },
    smtpPassword,
    clearSmtpPassword,
  };
}

function mailText(config: ShopConfigPublic): MailText {
  return {
    to: config.notifications.orderToEmails.join(", "),
    cc: config.notifications.orderCcEmails.join(", "),
    bcc: config.notifications.orderBccEmails.join(", "),
  };
}

function comparable(config: ShopConfigPublic, mail: MailText) {
  return JSON.stringify({
    ...config,
    updatedAt: "",
    updatedBy: "",
    notifications: {
      ...config.notifications,
      orderToEmails: mail.to,
      orderCcEmails: mail.cc,
      orderBccEmails: mail.bcc,
    },
  });
}

function formatStamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-ink">
      {label}
      {children}
      {hint ? <span className="text-sm font-normal leading-6 text-muted">{hint}</span> : null}
    </label>
  );
}

function Check({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-start gap-2 text-sm text-ink">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1"
      />
      <span>{label}</span>
    </label>
  );
}

const fieldClass = "h-11 w-full border border-line bg-paper px-3 text-sm font-normal text-ink outline-none";
const buttonClass =
  "inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-paper hover:bg-press disabled:opacity-60";
const quietButtonClass =
  "inline-flex h-11 items-center rounded-full border border-line px-4 text-sm font-medium text-ink hover:border-ink disabled:opacity-60";
