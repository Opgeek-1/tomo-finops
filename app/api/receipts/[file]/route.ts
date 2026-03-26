import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

export async function GET(req: Request, ctx: { params: Promise<{ file: string }> }) {
  try {
    const { file } = await ctx.params;
    if (!file) {
      return NextResponse.json({ error: "file is required" }, { status: 400 });
    }

    const storedName = path.basename(decodeURIComponent(file));
    const filePath = path.join(process.cwd(), ".uploads", "receipts", storedName);
    const buffer = await readFile(filePath);
    const url = new URL(req.url);
    const downloadName = url.searchParams.get("download") || storedName;
    const ext = path.extname(storedName).toLowerCase();
    const contentType =
      ext === ".pdf"
        ? "application/pdf"
        : ext === ".png"
        ? "image/png"
        : ext === ".jpg" || ext === ".jpeg"
        ? "image/jpeg"
        : ext === ".webp"
        ? "image/webp"
        : "application/octet-stream";

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
