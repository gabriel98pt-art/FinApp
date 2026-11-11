// Gera assets/icon-dev.png: o ícone atual com uma faixa âmbar em baixo (distingue a variante dev).
// Só PNG RGB 8 bits sem entrelaçamento (o formato de icon.png). Sem dependências.
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync, inflateSync } from "node:zlib";

const crcTabela = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (b) => {
  let c = 0xffffffff;
  for (const x of b) c = crcTabela[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const bloco = (tipo, dados) => {
  const t = Buffer.from(tipo);
  const r = Buffer.alloc(12 + dados.length);
  r.writeUInt32BE(dados.length, 0);
  t.copy(r, 4);
  dados.copy(r, 8);
  r.writeUInt32BE(crc(Buffer.concat([t, dados])), 8 + dados.length);
  return r;
};

const png = readFileSync(new URL("../assets/icon.png", import.meta.url));
let pos = 8;
let largura = 0;
let altura = 0;
const idat = [];
while (pos < png.length) {
  const n = png.readUInt32BE(pos);
  const tipo = png.toString("ascii", pos + 4, pos + 8);
  const dados = png.subarray(pos + 8, pos + 8 + n);
  if (tipo === "IHDR") {
    largura = dados.readUInt32BE(0);
    altura = dados.readUInt32BE(4);
    if (dados[8] !== 8 || dados[9] !== 2 || dados[12] !== 0)
      throw new Error("Só PNG RGB 8 bits sem entrelaçamento.");
  }
  if (tipo === "IDAT") idat.push(dados);
  pos += 12 + n;
}

const bpp = 3;
const linha = largura * bpp;
const cru = inflateSync(Buffer.concat(idat));
const px = Buffer.alloc(linha * altura);
for (let y = 0; y < altura; y++) {
  const f = cru[y * (linha + 1)];
  for (let i = 0; i < linha; i++) {
    const v = cru[y * (linha + 1) + 1 + i];
    const a = i >= bpp ? px[y * linha + i - bpp] : 0;
    const b = y ? px[(y - 1) * linha + i] : 0;
    const c = i >= bpp && y ? px[(y - 1) * linha + i - bpp] : 0;
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
    px[y * linha + i] = (v + [0, a, b, (a + b) >> 1, paeth][f]) & 255;
  }
}

for (let y = Math.floor(altura * 0.78); y < altura; y++) {
  for (let x = 0; x < largura; x++) px.set([0xff, 0xb0, 0x20], y * linha + x * bpp);
}

const saida = Buffer.alloc((linha + 1) * altura);
for (let y = 0; y < altura; y++) px.copy(saida, y * (linha + 1) + 1, y * linha, (y + 1) * linha);
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(largura, 0);
ihdr.writeUInt32BE(altura, 4);
ihdr.set([8, 2, 0, 0, 0], 8);
writeFileSync(
  new URL("../assets/icon-dev.png", import.meta.url),
  Buffer.concat([
    png.subarray(0, 8),
    bloco("IHDR", ihdr),
    bloco("IDAT", deflateSync(saida)),
    bloco("IEND", Buffer.alloc(0)),
  ]),
);
