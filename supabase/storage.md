# Artwork storage

Customer print files go in a **private** Supabase Storage bucket named `artwork`. The SQL in `supabase/schema.sql` creates that bucket. You can use the dashboard instead; do not run both in a way that expects two buckets.

Accepted files: PDF, PNG, JPG, AI, and EPS. The limit is 50 MB.

`orders.artwork_url` stores object paths inside the bucket, not a public link. Several files are stored as a JSON array:

```text
["orders/<order_id>/01-card-front.pdf"]
```

## Dashboard

1. Open the Supabase project → **Storage** → **New bucket**.
2. Name it `artwork`.
3. Leave **Public bucket** off.
4. Set the file size limit to `52428800` (50 MB).
5. Restrict MIME types to:
   - `application/pdf`
   - `image/png`
   - `image/jpeg`
   - `application/postscript`
   - `application/illustrator`
   - `application/vnd.adobe.illustrator`
   - `image/x-eps`
   - `application/eps`
6. Save. Do not add a policy that allows public read or public upload.

AI and EPS files are often uploaded as `application/postscript` or `application/octet-stream`. The bucket list covers the specific types. If a browser sends `application/octet-stream`, check the extension on the server (`pdf`, `png`, `jpg`, `jpeg`, `ai`, `eps`) before creating the upload URL.

## Upload flow

The publishable key cannot read orders or this bucket. Create signed URLs on the server with `SUPABASE_SECRET_KEY`.

1. Insert the order (or reserve its id) with the secret key.
2. Create a signed upload URL for `orders/<order_id>/<filename>`.
3. The browser uploads the file with that URL.
4. Save that object path in `orders.artwork_url`.
5. When staff need the file, create a short-lived signed download URL. Do not store that URL on the order.

Changing `orders.status` writes `order_status_history`. To store a note with that change, set `app.order_status_note` in the same transaction before the update. The schema file shows the `set_config` call.
