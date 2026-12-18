import { S3Client } from '@aws-sdk/client-s3';

export function getS3Config() {
  const {
    S3_ENDPOINT: endpoint,
    S3_REGION: region = 'us-east-1',
    S3_BUCKET: bucket,
    S3_ACCESS_KEY_ID: accessKeyId,
    S3_SECRET_ACCESS_KEY: secretAccessKey,
    S3_FORCE_PATH_STYLE: forcePathStyle = 'true',
    S3_PUBLIC_DOMAIN: publicDomain,
  } = process.env;

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    throw new Error('S3 环境变量未配置完整');
  }

  const normalizedEndpoint = endpoint.replace(/\/$/, '');
  const normalizedDomain = (
    publicDomain || `${normalizedEndpoint}/${bucket}`
  ).replace(/\/$/, '');

  return {
    endpoint: normalizedEndpoint,
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
    forcePathStyle: forcePathStyle !== 'false',
    publicDomain: normalizedDomain,
  };
}

export function getS3Client() {
  const config = getS3Config();
  const client = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  return { client, config };
}

export function buildObjectUrl(key, publicDomain) {
  const encodedKey = key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${publicDomain.replace(/\/$/, '')}/${encodedKey}`;
}

export function validateObjectKey(key, { allowTrailingSlash = false } = {}) {
  if (typeof key !== 'string' || !key) return false;
  if (key.includes('..') || key.startsWith('/')) return false;
  if (!allowTrailingSlash && key.endsWith('/')) return false;
  return true;
}
