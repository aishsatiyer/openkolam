// Wraps img/icon-48.png (the suzhi) into brand-site/favicon.ico (an ICO may hold a PNG), for browsers that ask for /favicon.ico.
import fs from "fs";
const png = fs.readFileSync(new URL("../brand-site/img/icon-48.png", import.meta.url));
const head = Buffer.alloc(22);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
head.writeUInt8(48, 6); head.writeUInt8(48, 7); head.writeUInt8(0, 8); head.writeUInt8(0, 9);
head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
fs.writeFileSync(new URL("../brand-site/favicon.ico", import.meta.url), Buffer.concat([head, png]));
console.log("favicon.ico", 22 + png.length, "bytes");
