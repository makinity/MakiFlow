import crypto from "node:crypto";
import type { AuthenticatedContext } from "@/lib/auth";

export interface JitsiJoinConfig {
  provider: "jaas" | "jitsi_public";
  domain: string;
  scriptUrl: string;
  roomName: string;
  fullRoomName: string;
  jwt: string | null;
  appId: string | null;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function signJaasJwt(params: {
  appId: string;
  apiKeyId: string;
  privateKey: string;
  ctx: AuthenticatedContext;
}): string {
  const now = Math.floor(Date.now() / 1000);
  const header = {
    alg: "RS256",
    typ: "JWT",
    kid: params.apiKeyId,
  };

  const payload = {
    iss: "chat",
    aud: "jitsi",
    sub: params.appId,
    iat: now,
    exp: now + 3600,
    room: "*",
    context: {
      user: {
        id: params.ctx.userId,
        name: params.ctx.profile.full_name || params.ctx.email,
        email: params.ctx.email,
        avatar: params.ctx.profile.avatar_url || "",
        moderator: "true",
      },
      features: {
        livestreaming: "false",
        recording: "false",
        transcription: "false",
        "outbound-call": "false",
      },
    },
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const normalizedKey = params.privateKey.replace(/\\n/g, "\n");
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(normalizedKey);

  return `${signingInput}.${base64UrlEncode(signature)}`;
}

export function buildJitsiJoinConfig(
  ctx: AuthenticatedContext,
  roomName: string
): JitsiJoinConfig {
  const appId = process.env.JAAS_APP_ID?.trim();
  const apiKeyId = process.env.JAAS_API_KEY_ID?.trim();
  const privateKey = process.env.JAAS_PRIVATE_KEY?.trim();

  if (appId && apiKeyId && privateKey) {
    try {
      const jwt = signJaasJwt({ appId, apiKeyId, privateKey, ctx });
      return {
        provider: "jaas",
        domain: "8x8.vc",
        scriptUrl: `https://8x8.vc/${appId}/external_api.js`,
        roomName,
        fullRoomName: `${appId}/${roomName}`,
        jwt,
        appId,
      };
    } catch (err) {
      console.warn(
        "Failed to sign JaaS JWT, falling back to public Jitsi Meet:",
        err
      );
    }
  }

  return {
    provider: "jitsi_public",
    domain: "meet.jit.si",
    scriptUrl: "https://meet.jit.si/external_api.js",
    roomName,
    fullRoomName: roomName,
    jwt: null,
    appId: null,
  };
}
