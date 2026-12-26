// Safari before 18.2 lacks RegExp.escape and Uint8Array.prototype.toBase64.

export function escapeRegex(str: string) {
  if (typeof RegExp.escape === "function") {
    return RegExp.escape(str);
  }

  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function base64Unpadded(str: string) {
  const bytes = new TextEncoder().encode(str);

  if (typeof bytes.toBase64 === "function") {
    return bytes.toBase64({ omitPadding: true });
  }

  return btoa(String.fromCharCode(...bytes)).replace(/=+$/, "");
}
