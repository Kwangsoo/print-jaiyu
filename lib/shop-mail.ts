import "server-only";

import net from "node:net";
import tls from "node:tls";
import { orderStatusLabels, type OrderStatus } from "@/lib/database";
import { requestOrigin } from "@/lib/guard";
import { formatMoney } from "@/lib/product-display";
import type { ShopConfig } from "@/lib/shop-config";
import { getShopSettings } from "@/lib/shop-settings";
import { createShopClient } from "@/lib/supabase";

export type MailResult = { ok: true; recipients: number } | { ok: false; message: string };

type OutgoingMail = {
  settings: ShopConfig;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  text: string;
};

export async function sendShopMail(message: OutgoingMail): Promise<MailResult> {
  const { settings } = message;
  if (!settings.smtp.host || !settings.notifications.fromEmail) {
    return { ok: false, message: "Add a mail host and From email first." };
  }
  if (message.to.length === 0) {
    return { ok: false, message: "Add at least one To address." };
  }

  try {
    const recipients = await smtpSend(message);
    return { ok: true, recipients };
  } catch (error) {
    const text = error instanceof Error ? error.message : "The message could not be sent.";
    const password = settings.smtp.password;
    const redacted = password ? text.split(password).join("••••") : text;
    return { ok: false, message: redacted.slice(0, 220) };
  }
}

export async function sendTestOrderMail(settings: ShopConfig): Promise<MailResult> {
  const notes = settings.notifications;
  const result = await sendShopMail({
    settings,
    to: notes.orderToEmails,
    cc: notes.orderCcEmails,
    bcc: notes.orderBccEmails,
    subject: "Test order notification",
    text: [
      "This is a test order notification from the shop settings.",
      "",
      "A real customer order is not attached.",
      `To ${notes.orderToEmails.length}, CC ${notes.orderCcEmails.length}, BCC ${notes.orderBccEmails.length}.`,
    ].join("\n"),
  });
  if (!result.ok) {
    return result;
  }
  return {
    ok: true,
    recipients: result.recipients,
  };
}

export function testMailSummary(result: MailResult, settings: ShopConfig) {
  if (!result.ok) {
    return result.message;
  }
  const notes = settings.notifications;
  return `Sent. The envelope included ${notes.orderToEmails.length} To, ${notes.orderCcEmails.length} CC, and ${notes.orderBccEmails.length} BCC.`;
}

export async function notifyOrderReceived(orderId: string) {
  try {
    const settings = await getShopSettings();
    const notes = settings.notifications;
    if (!notes.orderReceivedEnabled && !notes.customerOrderConfirmationEnabled) {
      return;
    }

    const supabase = createShopClient();
    if (!supabase) {
      return;
    }
    const { data: order, error } = await supabase
      .from("orders")
      .select("order_code, customer_name, customer_email, customer_phone, quantity, total_price, notes, product_id")
      .eq("id", orderId)
      .maybeSingle();
    if (error || !order?.order_code) {
      console.error(error);
      return;
    }
    const { data: product } = await supabase
      .from("products")
      .select("name")
      .eq("id", order.product_id)
      .maybeSingle();

    const origin = await requestOrigin();
    const trackUrl = origin ? `${origin}/track?code=${encodeURIComponent(order.order_code)}` : "";
    const deskUrl = origin ? `${origin}/admin` : "";
    const summary = [
      `Order ${order.order_code}`,
      `${order.customer_name} <${order.customer_email}>`,
      order.customer_phone ? `Phone ${order.customer_phone}` : "",
      `${product?.name ?? "Print job"} · ${order.quantity}`,
      `Total ${formatMoney(order.total_price)}`,
      order.notes ? `Notes: ${order.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    if (notes.orderReceivedEnabled) {
      const shopMail = await sendShopMail({
        settings,
        to: notes.orderToEmails,
        cc: notes.orderCcEmails,
        bcc: notes.orderBccEmails,
        subject: `New order ${order.order_code}`,
        text: [summary, deskUrl ? `Desk: ${deskUrl}` : ""].filter(Boolean).join("\n\n"),
      });
      if (shopMail.ok) {
        console.info(
          `order mail ${order.order_code}: ${shopMail.recipients} shop recipients (to ${notes.orderToEmails.length}, cc ${notes.orderCcEmails.length}, bcc ${notes.orderBccEmails.length})`,
        );
      } else {
        console.error(`order mail ${order.order_code}: ${shopMail.message}`);
      }
    }

    if (notes.customerOrderConfirmationEnabled && order.customer_email) {
      const customerMail = await sendShopMail({
        settings,
        to: [order.customer_email],
        cc: [],
        bcc: [],
        subject: `We received ${order.order_code}`,
        text: [summary, trackUrl ? `Track: ${trackUrl}` : ""].filter(Boolean).join("\n\n"),
      });
      if (!customerMail.ok) {
        console.error(`customer mail ${order.order_code}: ${customerMail.message}`);
      }
    }
  } catch (error) {
    console.error(error);
  }
}

export async function notifyOrderStatus(input: {
  orderCode: string;
  customerEmail: string;
  status: OrderStatus;
  note: string;
}): Promise<MailResult | null> {
  try {
    const settings = await getShopSettings();
    if (!settings.notifications.orderStatusUpdateEmailsEnabled || !input.customerEmail) {
      return null;
    }
    const origin = await requestOrigin();
    const trackUrl = origin ? `${origin}/track?code=${encodeURIComponent(input.orderCode)}` : "";
    return await sendShopMail({
      settings,
      to: [input.customerEmail],
      cc: [],
      bcc: [],
      subject: `${input.orderCode} is now ${orderStatusLabels[input.status]}`,
      text: [
        `Order ${input.orderCode} is now ${orderStatusLabels[input.status]}.`,
        input.note ? input.note : "",
        trackUrl ? `Track: ${trackUrl}` : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    });
  } catch (error) {
    console.error(error);
    return { ok: false, message: "The status email could not be sent." };
  }
}

async function smtpSend(message: OutgoingMail) {
  const smtp = message.settings.smtp;
  const from = message.settings.notifications;
  const socket = await openSocket(smtp.host, smtp.port, smtp.secure);
  let reader = new SmtpReader(socket);
  try {
    expect(await reader.response(), [220], "The mail server did not greet.");
    let hello = await reader.command("EHLO print.jaiyu.com");
    if (hello.code !== 250) {
      hello = await reader.command("HELO print.jaiyu.com");
    }
    expect(hello, [250], "The mail server rejected the greeting.");

    if (!smtp.secure) {
      expect(await reader.command("STARTTLS"), [220], "The mail server did not start TLS.");
      socket.removeAllListeners();
      const secureSocket = await startTls(socket, smtp.host);
      reader = new SmtpReader(secureSocket);
      expect(await reader.command("EHLO print.jaiyu.com"), [250], "The mail server rejected the greeting.");
    }

    const active = reader.socket;
    if (smtp.user) {
      expect(await reader.command("AUTH LOGIN"), [334], "The mail server refused the sign-in.");
      expect(await reader.command(Buffer.from(smtp.user).toString("base64")), [334], "The mail server refused the username.");
      expect(
        await reader.command(Buffer.from(smtp.password).toString("base64")),
        [235],
        "The mail server refused the username or password.",
      );
    }

    expect(await reader.command(`MAIL FROM:<${from.fromEmail}>`), [250], "The mail server rejected the From address.");
    const recipients = [...message.to, ...message.cc, ...message.bcc];
    for (const recipient of recipients) {
      expect(await reader.command(`RCPT TO:<${recipient}>`), [250, 251], "The mail server rejected a recipient.");
    }
    expect(await reader.command("DATA"), [354], "The mail server rejected the message.");
    const body = messageBody(message);
    await writeLine(active, `${body}\r\n.`);
    expect(await reader.response(), [250], "The mail server did not accept the message.");
    await reader.command("QUIT").catch(() => undefined);
    return recipients.length;
  } finally {
    reader.socket.destroy();
  }
}

function messageBody(message: OutgoingMail) {
  const from = message.settings.notifications;
  const headers = [
    `From: ${formatAddress(from.fromName, from.fromEmail)}`,
    `To: ${message.to.map((email) => formatAddress("", email)).join(", ")}`,
    message.cc.length ? `Cc: ${message.cc.map((email) => formatAddress("", email)).join(", ")}` : "",
    from.replyToEmail ? `Reply-To: ${formatAddress("", from.replyToEmail)}` : "",
    `Subject: ${encodeSubject(message.subject)}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
  ].filter(Boolean);
  return `${headers.join("\r\n")}\r\n\r\n${dotStuff(message.text.slice(0, 20000))}`;
}

function formatAddress(name: string, email: string) {
  const safeName = name.replace(/["\\]/g, "").trim();
  if (!safeName) {
    return `<${email}>`;
  }
  return `"${safeName}" <${email}>`;
}

function encodeSubject(value: string) {
  const clean = value.replace(/[\r\n]/g, " ").trim().slice(0, 180) || "Order notification";
  if (/^[\x20-\x7E]*$/.test(clean)) {
    return clean;
  }
  return `=?UTF-8?B?${Buffer.from(clean).toString("base64")}?=`;
}

function dotStuff(value: string) {
  return value
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => (line.startsWith(".") ? `.${line}` : line))
    .join("\r\n");
}

function expect(reply: SmtpReply, codes: number[], fallback: string) {
  if (!codes.includes(reply.code)) {
    const detail = reply.text.replace(/\s+/g, " ").trim().slice(0, 160);
    throw new Error(detail ? `${fallback} ${detail}` : fallback);
  }
}

function openSocket(host: string, port: number, secure: boolean) {
  return new Promise<net.Socket>((resolve, reject) => {
    const socket = secure
      ? tls.connect({ host, port, servername: host })
      : net.connect({ host, port });
    const onError = (error: Error) => {
      socket.destroy();
      reject(error instanceof Error ? error : new Error("The mail server could not be reached."));
    };
    socket.setTimeout(15000);
    socket.once("timeout", () => onError(new Error("The mail server did not answer.")));
    socket.once("error", onError);
    socket.once(secure ? "secureConnect" : "connect", () => {
      socket.removeListener("error", onError);
      resolve(socket);
    });
  });
}

function startTls(socket: net.Socket, host: string) {
  return new Promise<tls.TLSSocket>((resolve, reject) => {
    const secure = tls.connect({ socket, servername: host });
    secure.once("error", reject);
    secure.once("secureConnect", () => resolve(secure));
  });
}

type SmtpReply = { code: number; text: string };

class SmtpReader {
  socket: net.Socket;
  private buffer = "";
  private chunks: string[] = [];
  private waiting: ((chunk: string) => void) | null = null;
  private failed: Error | null = null;

  constructor(socket: net.Socket) {
    this.socket = socket;
    socket.setEncoding("utf8");
    socket.setTimeout(15000);
    socket.on("data", (chunk: string) => {
      if (this.waiting) {
        const resolve = this.waiting;
        this.waiting = null;
        resolve(chunk);
      } else {
        this.chunks.push(chunk);
      }
    });
    socket.on("error", (error: Error) => {
      this.failed = error;
      if (this.waiting) {
        const resolve = this.waiting;
        this.waiting = null;
        resolve("");
      }
    });
    socket.on("timeout", () => {
      this.failed = new Error("The mail server stopped answering.");
      socket.destroy();
    });
  }

  async command(line: string) {
    await writeLine(this.socket, line);
    return this.response();
  }

  async response(): Promise<SmtpReply> {
    for (;;) {
      const lines = this.buffer.split("\r\n");
      const incomplete = lines.pop() ?? "";
      const last = lines.at(-1);
      if (last && /^\d{3} /.test(last)) {
        this.buffer = incomplete;
        return { code: Number(last.slice(0, 3)), text: lines.join(" ") };
      }
      const chunk = await this.nextChunk();
      this.buffer += chunk;
    }
  }

  private nextChunk() {
    if (this.chunks.length > 0) {
      return Promise.resolve(this.chunks.shift() ?? "");
    }
    if (this.failed) {
      return Promise.reject(this.failed);
    }
    return new Promise<string>((resolve, reject) => {
      this.waiting = (chunk) => {
        if (!chunk && this.failed) {
          reject(this.failed);
          return;
        }
        resolve(chunk);
      };
    });
  }
}

function writeLine(socket: net.Socket, line: string) {
  return new Promise<void>((resolve, reject) => {
    socket.write(`${line}\r\n`, (error) => (error ? reject(error) : resolve()));
  });
}
