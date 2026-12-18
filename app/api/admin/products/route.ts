import { filterAdminProducts, listAdminProducts, createAdminProduct } from "@/lib/admin-products";
import { apiAdmin, apiError } from "@/lib/api-user";

export async function GET(request: Request) {
  const admin = await apiAdmin();
  if (admin instanceof Response) {
    return admin;
  }

  const listed = await listAdminProducts();
  if (!listed.ok) {
    return apiError(listed.message, listed.status);
  }

  const url = new URL(request.url);
  const products = filterAdminProducts(listed.products, {
    q: url.searchParams.get("q") ?? "",
    category: url.searchParams.get("category") ?? "",
    status: url.searchParams.get("status") ?? "",
    color: url.searchParams.get("color") ?? "",
  });
  return Response.json({ products });
}

export async function POST(request: Request) {
  const admin = await apiAdmin();
  if (admin instanceof Response) {
    return admin;
  }

  const body = await readJson(request);
  if (!body) {
    return apiError("The product could not be read.", 400);
  }

  const result = await createAdminProduct({
    name: stringField(body.name),
    slug: stringField(body.slug),
    sku: stringField(body.sku),
    category: stringField(body.category),
    description: stringField(body.description),
    imageUrl: stringField(body.imageUrl),
    isActive: body.isActive === true,
    preset: stringField(body.preset) || "blank",
  });
  if (!result.ok) {
    return apiError(result.message, result.status);
  }

  return Response.json({ id: result.id }, { status: 201 });
}

async function readJson(request: Request) {
  try {
    const body = (await request.json()) as unknown;
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function stringField(value: unknown) {
  return typeof value === "string" ? value : "";
}
