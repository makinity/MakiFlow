import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let cachedClient: S3Client | null = null;

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucketName = process.env.R2_BUCKET_NAME;

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    throw new Error(
      "Missing Cloudflare R2 environment variables (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME)."
    );
  }

  return { accountId, accessKeyId, secretAccessKey, bucketName };
}

export function getR2Client(): S3Client {
  if (cachedClient) return cachedClient;

  const { accountId, accessKeyId, secretAccessKey } = getR2Config();
  cachedClient = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });

  return cachedClient;
}

export async function createPresignedUploadUrl(params: {
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const { bucketName } = getR2Config();
  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: params.key,
    ContentType: params.contentType,
  });

  return getSignedUrl(getR2Client(), command, {
    expiresIn: params.expiresInSeconds ?? 600,
  });
}

export async function createPresignedDownloadUrl(
  key: string,
  expiresInSeconds = 3600
): Promise<string> {
  const { bucketName } = getR2Config();
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: key,
  });

  return getSignedUrl(getR2Client(), command, { expiresIn: expiresInSeconds });
}

export async function getAssetAccessUrl(
  key: string,
  expiresInSeconds = 3600
): Promise<string> {
  const publicBase = process.env.R2_PUBLIC_URL?.replace(/\/+$/, "");
  if (publicBase) {
    return `${publicBase}/${key}`;
  }
  return createPresignedDownloadUrl(key, expiresInSeconds);
}

export async function uploadBufferToR2(params: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<void> {
  const { bucketName } = getR2Config();
  await getR2Client().send(
    new PutObjectCommand({
      Bucket: bucketName,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
      ContentLength: params.body.byteLength,
    })
  );
}

export async function uploadRemoteUrlToR2(params: {
  sourceUrl: string;
  targetKey: string;
  fallbackContentType?: string;
}): Promise<{ contentType: string; sizeBytes: number }> {
  const response = await fetch(params.sourceUrl);
  if (!response.ok) {
    throw new Error(
      `Failed to fetch remote media (${response.status} ${response.statusText})`
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  const body = Buffer.from(arrayBuffer);
  const contentType =
    response.headers.get("content-type") ??
    params.fallbackContentType ??
    "application/octet-stream";

  const { bucketName } = getR2Config();
  await getR2Client().send(
    new PutObjectCommand({
      Bucket: bucketName,
      Key: params.targetKey,
      Body: body,
      ContentType: contentType,
      ContentLength: body.byteLength,
    })
  );

  return {
    contentType,
    sizeBytes: body.byteLength,
  };
}

export async function copyObjectInR2(
  sourceKey: string,
  destinationKey: string
): Promise<void> {
  const { bucketName } = getR2Config();
  await getR2Client().send(
    new CopyObjectCommand({
      Bucket: bucketName,
      CopySource: `${bucketName}/${encodeURIComponent(sourceKey).replace(/%2F/g, "/")}`,
      Key: destinationKey,
    })
  );
}

export async function deleteObjectFromR2(key: string): Promise<void> {
  const { bucketName } = getR2Config();
  await getR2Client().send(
    new DeleteObjectCommand({
      Bucket: bucketName,
      Key: key,
    })
  );
}
