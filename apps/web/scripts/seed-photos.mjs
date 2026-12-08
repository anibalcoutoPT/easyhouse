// pnpm seed:photos — envia para o Storage local as fotos de demonstração que o seed.sql refere
// (<work_id>/demo-*.png em site_entries, site_diary_photos e change_orders). Só local/staging: usa a service role
// de apps/web/.env.local (nunca versionada). As imagens são geradas aqui (PNG simples, sem dependências).
import fs from "node:fs";
import zlib from "node:zlib";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8").split(/\r?\n/)
    .map((l) => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim()]),
);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY em apps/web/.env.local");
const db = createClient(url, key, { auth: { persistSession: false } });

// --- PNG mínimo: céu, chão e uma "casa" com a cor de cada foto ---
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
function png([r, g, b], w = 480, h = 360) {
  const rows = [];
  for (let y = 0; y < h; y++) {
    const row = Buffer.alloc(1 + w * 3);
    for (let x = 0; x < w; x++) {
      const house = x > 140 && x < 340 && y > 150 && y < 300;
      const roof = y > 90 && y <= 150 && Math.abs(x - 240) < (y - 90) * 1.8;
      const [cr, cg, cb] = y >= 300 ? [196, 186, 160] : house || roof ? [r, g, b] : [222, 234, 246];
      row.set([cr, cg, cb], 1 + x * 3);
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}
const COLORS = { cobertura: [140, 60, 40], janela: [60, 110, 170], estrutura: [120, 120, 130], cozinha: [200, 160, 90] };

const paths = new Set();
for (const [table, col] of [["site_entries", "photo_path"], ["site_diary_photos", "photo_path"], ["change_orders", "photo_path"]]) {
  const { data, error } = await db.from(table).select(col).like(col, "%/demo-%");
  if (error) throw error;
  for (const r of data) paths.add(r[col]);
}
let n = 0;
for (const p of paths) {
  const name = p.match(/demo-([a-z]+)\.png$/)?.[1] ?? "";
  const { error } = await db.storage.from("fotos-obra").upload(p, png(COLORS[name] ?? [90, 90, 90]), { contentType: "image/png", upsert: true });
  if (error) throw error;
  n++;
}
console.log(`Fotos de demonstração enviadas: ${n}`);
