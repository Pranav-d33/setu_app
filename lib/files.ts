// Evidence and judgment files: pinned to IPFS through a Kubo node when IPFS_API is set,
// otherwise kept in data/files and addressed by a mock CID. Either way the SHA-256 goes
// into the credential, so anyone can re-hash the file and detect tampering.
// Production note: real evidence must be encrypted before pinning; a CID is public.
import "server-only";
import { createHash } from "node:crypto";
import { kvGet, kvSet, remote } from "./kv";

const IPFS_API = process.env.IPFS_API;

export const sha256Hex = (buf: Buffer) => "0x" + createHash("sha256").update(buf).digest("hex");
export const ipfsLive = () => !!IPFS_API;

export type Stored = { cid: string; uri: string; sha256: string; size: number; mock: boolean };

export async function storeFile(buf: Buffer, name: string): Promise<Stored> {
  const sha256 = sha256Hex(buf);
  if (IPFS_API) {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(buf)]), name);
    const res = await fetch(`${IPFS_API}/api/v0/add?pin=true&cid-version=1`, { method: "POST", body: form, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`IPFS add failed: ${res.status}`);
    const { Hash } = await res.json();
    return { cid: Hash, uri: `ipfs://${Hash}`, sha256, size: buf.length, mock: false };
  }
  const cid = "mock-" + sha256.slice(2, 48);
  if (remote && buf.length > 700_000) throw new Error("File too large for the hosted demo store (700 KB max)");
  await kvSet(`files/${cid}`, buf.toString("base64"));
  return { cid, uri: `ipfs://${cid}`, sha256, size: buf.length, mock: true };
}

export async function readFile(cid: string): Promise<Buffer> {
  if (!/^[A-Za-z0-9-]+$/.test(cid)) throw new Error("Bad CID");
  if (cid.startsWith("mock-")) {
    const b64 = await kvGet(`files/${cid}`);
    if (b64 === null) throw new Error("File not found in the vault store");
    return Buffer.from(b64, "base64");
  }
  if (!IPFS_API) throw new Error("IPFS not configured");
  const res = await fetch(`${IPFS_API}/api/v0/cat?arg=${cid}`, { method: "POST", signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`IPFS cat failed: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

// Demo only: overwrite the stored copy so the re-hash check catches it.
export async function tamperFile(cid: string) {
  if (!cid.startsWith("mock-")) throw new Error("Only local copies can be tampered with in the demo");
  const buf = await readFile(cid);
  await kvSet(`files/${cid}`, Buffer.concat([buf, Buffer.from("\n[altered]")]).toString("base64"));
}

export const cidOf = (uri?: string) => (uri?.startsWith("ipfs://") ? uri.slice(7) : undefined);
