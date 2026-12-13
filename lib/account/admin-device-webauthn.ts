"use client";

import type { SupabaseClient } from "@supabase/supabase-js";

type JsonRecord = Record<string, unknown>;

function base64UrlToArrayBuffer(value: string): ArrayBuffer {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - (normalized.length % 4)) % 4));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function arrayBufferToBase64Url(value: ArrayBuffer): string {
  const bytes = new Uint8Array(value);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function deserializeCreationOptions(value: unknown): PublicKeyCredentialCreationOptions {
  if (!value || typeof value !== "object") {
    throw new Error("The device verification service returned invalid registration options.");
  }

  const raw = value as JsonRecord;
  const user = raw.user as JsonRecord | undefined;
  if (typeof raw.challenge !== "string" || !user || typeof user.id !== "string") {
    throw new Error("The device verification service returned incomplete registration options.");
  }

  const excludeCredentials = Array.isArray(raw.excludeCredentials)
    ? raw.excludeCredentials.map((entry) => {
        const item = entry as JsonRecord;
        return {
          ...item,
          id: base64UrlToArrayBuffer(String(item.id)),
          type: "public-key" as const,
          transports: Array.isArray(item.transports)
            ? item.transports as AuthenticatorTransport[]
            : undefined,
        };
      })
    : undefined;

  return {
    ...raw,
    challenge: base64UrlToArrayBuffer(raw.challenge),
    user: { ...user, id: base64UrlToArrayBuffer(user.id) },
    excludeCredentials,
    authenticatorSelection: {
      ...(raw.authenticatorSelection as AuthenticatorSelectionCriteria | undefined),
      authenticatorAttachment: "platform",
      residentKey: "required",
      requireResidentKey: true,
      userVerification: "required",
    },
  } as PublicKeyCredentialCreationOptions;
}

function deserializeRequestOptions(
  value: unknown,
  credentialId: string,
): PublicKeyCredentialRequestOptions {
  if (!value || typeof value !== "object") {
    throw new Error("The device verification service returned invalid authentication options.");
  }
  const raw = value as JsonRecord;
  if (typeof raw.challenge !== "string") {
    throw new Error("The device verification service returned incomplete authentication options.");
  }

  return {
    ...raw,
    challenge: base64UrlToArrayBuffer(raw.challenge),
    allowCredentials: [
      {
        id: base64UrlToArrayBuffer(credentialId),
        type: "public-key",
        transports: ["internal"],
      },
    ],
    userVerification: "required",
  } as PublicKeyCredentialRequestOptions;
}

function decodeCbor(buffer: ArrayBuffer): unknown {
  const bytes = new Uint8Array(buffer);
  let offset = 0;

  function readLength(additional: number): number {
    if (additional < 24) return additional;
    if (additional === 24) return bytes[offset++]!;
    if (additional === 25) {
      const value = (bytes[offset]! << 8) | bytes[offset + 1]!;
      offset += 2;
      return value;
    }
    if (additional === 26) {
      const value = new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0);
      offset += 4;
      return value;
    }
    if (additional === 27) {
      const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 8);
      const value = Number(view.getBigUint64(0));
      offset += 8;
      if (!Number.isSafeInteger(value)) throw new Error("Invalid WebAuthn attestation data.");
      return value;
    }
    throw new Error("Unsupported WebAuthn attestation encoding.");
  }

  function readValue(depth: number): unknown {
    if (depth > 20 || offset >= bytes.length) {
      throw new Error("Invalid WebAuthn attestation data.");
    }

    const initial = bytes[offset++]!;
    const major = initial >> 5;
    const additional = initial & 31;

    if (major === 0) return readLength(additional);
    if (major === 1) return -1 - readLength(additional);

    if (major === 2 || major === 3) {
      const length = readLength(additional);
      const end = offset + length;
      if (end > bytes.length) throw new Error("Invalid WebAuthn attestation data.");
      const slice = bytes.slice(offset, end);
      offset = end;
      return major === 2 ? slice : new TextDecoder().decode(slice);
    }

    if (major === 4) {
      const length = readLength(additional);
      return Array.from({ length }, () => readValue(depth + 1));
    }

    if (major === 5) {
      const length = readLength(additional);
      const result = new Map<unknown, unknown>();
      for (let index = 0; index < length; index += 1) {
        result.set(readValue(depth + 1), readValue(depth + 1));
      }
      return result;
    }

    if (major === 6) {
      readLength(additional);
      return readValue(depth + 1);
    }

    if (major === 7) {
      if (additional === 20) return false;
      if (additional === 21) return true;
      if (additional === 22 || additional === 23) return null;
      if (additional === 24) {
        offset += 1;
        return null;
      }
      if (additional === 25) {
        offset += 2;
        return null;
      }
      if (additional === 26) {
        offset += 4;
        return null;
      }
      if (additional === 27) {
        offset += 8;
        return null;
      }
    }

    throw new Error("Unsupported WebAuthn attestation encoding.");
  }

  return readValue(0);
}

export interface DeviceAuthenticatorFlags {
  platform: boolean;
  userPresent: boolean;
  userVerified: boolean;
  backupEligible: boolean;
  backupState: boolean;
}

function readAuthenticatorFlags(authenticatorData: Uint8Array, platform: boolean): DeviceAuthenticatorFlags {
  if (authenticatorData.length < 37) {
    throw new Error("The device returned incomplete authenticator data.");
  }
  const flags = authenticatorData[32]!;
  return {
    platform,
    userPresent: (flags & 0x01) !== 0,
    userVerified: (flags & 0x04) !== 0,
    backupEligible: (flags & 0x08) !== 0,
    backupState: (flags & 0x10) !== 0,
  };
}

function registrationAuthenticatorFlags(
  credential: PublicKeyCredential,
): DeviceAuthenticatorFlags {
  const response = credential.response as AuthenticatorAttestationResponse & {
    getAuthenticatorData?: () => ArrayBuffer;
  };

  let authenticatorData: ArrayBuffer | null = null;
  if (typeof response.getAuthenticatorData === "function") {
    authenticatorData = response.getAuthenticatorData();
  } else {
    const decoded = decodeCbor(response.attestationObject);
    if (!(decoded instanceof Map)) throw new Error("Invalid WebAuthn attestation object.");
    const encodedAuthData = decoded.get("authData");
    if (!(encodedAuthData instanceof Uint8Array)) {
      throw new Error("The device did not provide authenticator data.");
    }
    authenticatorData = encodedAuthData.buffer.slice(
      encodedAuthData.byteOffset,
      encodedAuthData.byteOffset + encodedAuthData.byteLength,
    ) as ArrayBuffer;
  }

  return readAuthenticatorFlags(
    new Uint8Array(authenticatorData),
    (credential as PublicKeyCredential & { authenticatorAttachment?: string | null })
      .authenticatorAttachment === "platform",
  );
}

function assertionAuthenticatorFlags(
  credential: PublicKeyCredential,
): DeviceAuthenticatorFlags {
  const response = credential.response as AuthenticatorAssertionResponse;
  return readAuthenticatorFlags(
    new Uint8Array(response.authenticatorData),
    (credential as PublicKeyCredential & { authenticatorAttachment?: string | null })
      .authenticatorAttachment === "platform",
  );
}

function assertDeviceBoundAuthenticator(flags: DeviceAuthenticatorFlags): void {
  if (
    !flags.platform ||
    !flags.userPresent ||
    !flags.userVerified ||
    flags.backupEligible ||
    flags.backupState
  ) {
    throw new Error(
      "Hi-B requires a device-bound platform authenticator with local user verification. Use Windows Hello, Touch ID, or the device's built-in biometric/PIN security.",
    );
  }
}

function serializeCredential(credential: PublicKeyCredential): JsonRecord {
  const jsonCredential = credential as PublicKeyCredential & {
    toJSON?: () => JsonRecord;
    authenticatorAttachment?: string | null;
  };
  if (typeof jsonCredential.toJSON === "function") {
    return jsonCredential.toJSON();
  }

  if (credential.response instanceof AuthenticatorAttestationResponse) {
    return {
      id: credential.id,
      rawId: arrayBufferToBase64Url(credential.rawId),
      response: {
        attestationObject: arrayBufferToBase64Url(credential.response.attestationObject),
        clientDataJSON: arrayBufferToBase64Url(credential.response.clientDataJSON),
      },
      type: "public-key",
      clientExtensionResults: credential.getClientExtensionResults(),
      authenticatorAttachment: jsonCredential.authenticatorAttachment ?? undefined,
    };
  }

  const response = credential.response as AuthenticatorAssertionResponse;
  return {
    id: credential.id,
    rawId: arrayBufferToBase64Url(credential.rawId),
    response: {
      authenticatorData: arrayBufferToBase64Url(response.authenticatorData),
      clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
      signature: arrayBufferToBase64Url(response.signature),
      userHandle: response.userHandle
        ? arrayBufferToBase64Url(response.userHandle)
        : undefined,
    },
    type: "public-key",
    clientExtensionResults: credential.getClientExtensionResults(),
    authenticatorAttachment: jsonCredential.authenticatorAttachment ?? undefined,
  };
}

function assertWebAuthnAvailable(): void {
  if (
    typeof window === "undefined" ||
    !window.isSecureContext ||
    !("PublicKeyCredential" in window) ||
    !navigator.credentials?.create ||
    !navigator.credentials?.get
  ) {
    throw new Error("Device verification requires a supported browser and a secure HTTPS connection.");
  }
}

function normalizeWebAuthnError(
  error: unknown,
  mode: "register" | "authenticate",
): Error {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "AbortError") {
      return new Error(
        mode === "register"
          ? "Passkey prompt timed out or was canceled. Enable Windows Hello, Touch ID, or device PIN, then approve the prompt to register this device."
          : "Passkey prompt timed out or was canceled. Approve your device biometric or PIN prompt to verify this terminal.",
      );
    }
    if (error.name === "InvalidStateError") {
      return new Error("This device already has a passkey registered for this administrator account.");
    }
    if (error.name === "NotSupportedError") {
      return new Error("This browser or operating system does not support platform passkey authentication.");
    }
    if (error.name === "SecurityError") {
      return new Error("Device passkey verification is blocked by browser security settings or an untrusted origin.");
    }
  }

  if (error instanceof Error) {
    const cleaned = error.message.replace(/\s*See:\s*https?:\/\/\S+\.?/gi, "").trim();
    return new Error(cleaned || "Device security verification failed.");
  }

  return new Error("Device security verification failed.");
}

export async function registerDeviceBoundAdminPasskey(
  supabase: SupabaseClient,
): Promise<{ credentialId: string; passkeyRecordId: string }> {
  assertWebAuthnAvailable();

  const { data: options, error: optionsError } =
    await supabase.auth.passkey.startRegistration();
  if (optionsError || !options) {
    throw new Error(optionsError?.message || "Could not start device registration.");
  }

  const publicKey = deserializeCreationOptions(options.options);
  let credential: Credential | null = null;
  try {
    credential = await navigator.credentials.create({ publicKey });
  } catch (createError) {
    throw normalizeWebAuthnError(createError, "register");
  }
  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error("The device did not return a valid security credential.");
  }

  assertDeviceBoundAuthenticator(registrationAuthenticatorFlags(credential));

  const { data, error } = await supabase.auth.passkey.verifyRegistration({
    challengeId: options.challenge_id,
    credential: serializeCredential(credential) as never,
  });
  if (error || !data?.id) {
    throw new Error(error?.message || "The device credential could not be registered.");
  }

  return { credentialId: credential.id, passkeyRecordId: data.id };
}

export async function authenticateDeviceBoundAdminPasskey(
  supabase: SupabaseClient,
  credentialId: string,
): Promise<string> {
  assertWebAuthnAvailable();
  if (!/^[A-Za-z0-9_-]{20,512}$/.test(credentialId)) {
    throw new Error("The saved device credential is invalid.");
  }

  const { data: options, error: optionsError } =
    await supabase.auth.passkey.startAuthentication();
  if (optionsError || !options) {
    throw new Error(optionsError?.message || "Could not start device verification.");
  }

  const publicKey = deserializeRequestOptions(options.options, credentialId);
  let credential: Credential | null = null;
  try {
    credential = await navigator.credentials.get({ publicKey });
  } catch (getError) {
    throw normalizeWebAuthnError(getError, "authenticate");
  }
  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error("The device did not return a valid security assertion.");
  }

  assertDeviceBoundAuthenticator(assertionAuthenticatorFlags(credential));

  const { error } = await supabase.auth.passkey.verifyAuthentication({
    challengeId: options.challenge_id,
    credential: serializeCredential(credential) as never,
  });
  if (error) {
    throw new Error(error.message || "Device verification failed.");
  }

  return credential.id;
}
