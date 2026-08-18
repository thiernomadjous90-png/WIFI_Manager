import crypto from "node:crypto";

// NOTE: chiffrement symétrique AES-256-GCM des identifiants MikroTik avant
// stockage en base (rules.md #9 — jamais de secret en clair au repos).
// La clé provient exclusivement d'une variable d'environnement.
const ALGORITHM = "aes-256-gcm";

function getEncryptionKey(): Buffer {
  const secret = process.env.CREDENTIALS_ENCRYPTION_KEY;
  if (!secret || secret.length < 32) {
    throw new Error(
      "CREDENTIALS_ENCRYPTION_KEY manquante ou trop courte (32 caractères minimum). " +
        "Voir .env.example.",
    );
  }
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptSecret(plainText: string): string {
  const iv = crypto.randomBytes(12);
  const key = getEncryptionKey();
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [iv.toString("hex"), authTag.toString("hex"), encrypted.toString("hex")].join(":");
}

export function decryptSecret(payload: string): string {
  const parts = payload.split(":");
  const ivHex = parts[0];
  const authTagHex = parts[1];
  const dataHex = parts[2];
  if (!ivHex || !authTagHex || !dataHex) {
    throw new Error("Payload chiffré malformé");
  }
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
