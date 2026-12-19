// Read-only S3 check: config, credentials and bucket privacy. Changes nothing.
import { readStorageConfig } from "../src/storage/config.ts";
import { S3Storage } from "../src/storage/s3-storage.ts";

const config = readStorageConfig();
console.log(`Bucket ${config.bucket} (${config.region}), prefix "${config.prefix}"`);
const report = await new S3Storage(config).checkBucketSecurity();
console.log(`Block Public Access fully on: ${report.publicAccessFullyBlocked}`);
console.log(`ACLs disabled (BucketOwnerEnforced): ${report.aclsDisabled}`);
if (report.problems.length) {
  for (const p of report.problems) console.error(`PROBLEM: ${p}`);
  process.exit(1);
}
console.log("OK: bucket is private.");
