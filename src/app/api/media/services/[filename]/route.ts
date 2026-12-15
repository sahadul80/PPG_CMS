import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME_TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif",
  mp4: "video/mp4", webm: "video/webm",
};

type Props = { params: Promise<{ filename: string }> };

export async function GET(request: Request, { params }: Props) {
  const { filename } = await params;
  if (!/^[a-f0-9-]{36}\.(jpg|jpeg|png|webp|avif|mp4|webm)$/i.test(filename) || path.basename(filename) !== filename) {
    return NextResponse.json({ message: "Media not found." }, { status: 404 });
  }

  try {
    const directory = path.resolve(/*turbopackIgnore: true*/ process.env.PPG_SERVICE_MEDIA_DIR || path.join(process.cwd(), "data", "service-media"));
    const filePath = path.join(/*turbopackIgnore: true*/ directory, filename);
    const bytes = await fs.readFile(/*turbopackIgnore: true*/ filePath);
    const extension = path.extname(filename).slice(1).toLowerCase();
    const commonHeaders = {
      "Content-Type": MIME_TYPES[extension] || "application/octet-stream",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Accept-Ranges": "bytes",
    };
    const range = request.headers.get("range");
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) return new Response(null, { status: 416, headers: { ...commonHeaders, "Content-Range": `bytes */${bytes.byteLength}` } });
      const requestedStart = match[1] ? Number(match[1]) : undefined;
      const requestedEnd = match[2] ? Number(match[2]) : undefined;
      const start = requestedStart === undefined ? Math.max(0, bytes.byteLength - (requestedEnd || 0)) : requestedStart;
      const end = requestedStart === undefined ? bytes.byteLength - 1 : Math.min(requestedEnd ?? bytes.byteLength - 1, bytes.byteLength - 1);
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || start >= bytes.byteLength) {
        return new Response(null, { status: 416, headers: { ...commonHeaders, "Content-Range": `bytes */${bytes.byteLength}` } });
      }
      const partial = bytes.subarray(start, end + 1);
      return new Response(partial, { status: 206, headers: { ...commonHeaders, "Content-Length": String(partial.byteLength), "Content-Range": `bytes ${start}-${end}/${bytes.byteLength}` } });
    }
    return new Response(bytes, { headers: { ...commonHeaders, "Content-Length": String(bytes.byteLength) } });
  } catch {
    return NextResponse.json({ message: "Media not found." }, { status: 404 });
  }
}
