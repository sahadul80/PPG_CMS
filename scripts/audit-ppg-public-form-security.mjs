import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const checks = [
  ['bounded JSON parser reads streams and enforces a byte ceiling', /getReader\(\)[\s\S]*total > maxBytes/.test(read('packages/cms-kit-core/src/server/publicRequest.ts'))],
  ['form JSON content type is enforced', /application\/json/.test(read('packages/cms-kit-core/src/server/publicRequest.ts'))],
  ['same-origin browser submissions are checked', /isSameOriginFormRequest/.test(read('src/app/api/contactForm/route.ts')) && /isSameOriginFormRequest/.test(read('src/app/api/subscribers/route.ts'))],
  ['contact form uses strict Zod validation', /contactSchema = z\.object/.test(read('src/app/api/contactForm/route.ts')) && /\.strict\(\)/.test(read('src/app/api/contactForm/route.ts'))],
  ['newsletter uses strict Zod email validation', /subscriberSchema = z\.object/.test(read('src/app/api/subscribers/route.ts')) && /z\.email\(\)/.test(read('src/app/api/subscribers/route.ts'))],
  ['contact form has honeypot and persistent rate limits', /body\.website\.trim\(\)/.test(read('src/app/api/contactForm/route.ts')) && /publicFormRateLimit/.test(read('src/app/api/contactForm/route.ts'))],
  ['newsletter has honeypot and persistent rate limits', /parsed\.data\.website\.trim\(\)/.test(read('src/app/api/subscribers/route.ts')) && /publicFormRateLimit/.test(read('src/app/api/subscribers/route.ts'))],
  ['newsletter UI submits a hidden honeypot field', /name=\"website\"/.test(read('src/app/components/template/ppg-template-newsletter-form.tsx')) && /get\('website'\)/.test(read('src/app/components/template/ppg-template-newsletter-form.tsx'))],
  ['job application UI sends honeypot on both upload and submit', /name=\"website\"/.test(read('src/app/components/ppg-job-application-form.tsx')) && /upload\.set\(\"website\", honeypot\)/.test(read('src/app/components/ppg-job-application-form.tsx'))],
  ['rate-limit responses include Retry-After', /Retry-After/.test(read('src/app/api/contactForm/route.ts')) && /Retry-After/.test(read('src/app/api/subscribers/route.ts'))],
  ['job application JSON is bounded and validated', /readBoundedJson\(req, 32 \* 1024\)/.test(read('packages/cms-kit-recruitment/src/api/jobs-apply.ts')) && /schema\.safeParse/.test(read('packages/cms-kit-recruitment/src/api/jobs-apply.ts'))],
  ['job applications have global and trusted-IP budgets', /globalLimit: 500/.test(read('packages/cms-kit-recruitment/src/api/jobs-apply.ts')) && /ipLimit: 12/.test(read('packages/cms-kit-recruitment/src/api/jobs-apply.ts'))],
  ['resume uploads check declared size and rate limits', /MAX_RESUME_BYTES \+ 64 \* 1024/.test(read('packages/cms-kit-recruitment/src/api/jobs-resume.ts')) && /globalLimit: 200/.test(read('packages/cms-kit-recruitment/src/api/jobs-resume.ts'))],
  ['shared MySQL-backed limiter remains atomic', /ON DUPLICATE KEY UPDATE/.test(read('packages/cms-kit-core/src/server/publicRateLimit.ts'))],
]
let failed = 0
for (const [label, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`)
  if (!ok) failed++
}
console.log(`\n${checks.length - failed}/${checks.length} public form security checks passed.`)
if (failed) process.exitCode = 1
