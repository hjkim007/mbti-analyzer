// Cloudflare Workers(OpenNext) 배포용 설정.
// R2/KV 캐시 버킷 없이 동작하도록 더미 증분 캐시를 씁니다(이 앱은 ISR을 쓰지 않음).
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
