const fs = require('fs');
const targetPath = './src/environments/environment.ts';

// Read at build time (Cloudflare: the Worker's Settings → Build → Build variables and secrets). CI builds with none
// set. A value that is set but malformed stops the build, so a typo fails in the build log instead of going live.
const env = (name) => (process.env[name] ?? '').trim();

const apiBaseUrl = env('API_BASE_URL').replace(/\/+$/, '');
const production = env('PRODUCTION') || 'true';

const problems = [];
if (apiBaseUrl && !/^https?:\/\/[^/\s]+$/.test(apiBaseUrl)) {
  problems.push(
    `API_BASE_URL must be the API's origin with its scheme, like https://api.lavrel.app (got "${apiBaseUrl}").`,
  );
}
if (production !== 'true' && production !== 'false') {
  problems.push(`PRODUCTION must be true or false (got "${production}").`);
}
if (problems.length) {
  console.error(`set-env.js: build variables are wrong:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}

const envConfigFile = `export const environment = {
  production: ${production},
  apiBaseUrl: '${apiBaseUrl}',
  firebase: {
    apiKey: '${env('FIREBASE_API_KEY')}',
    authDomain: '${env('FIREBASE_AUTH_DOMAIN')}',
    projectId: '${env('FIREBASE_PROJECT_ID')}',
    appId: '${env('FIREBASE_APP_ID')}'
  }
};\n`;

fs.writeFileSync(targetPath, envConfigFile, 'utf8');
console.log(`Environment variables written to ${targetPath}`);
