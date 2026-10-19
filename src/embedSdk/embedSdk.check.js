// Self-check for the embed SDK's pure logic — run: node src/embedSdk/embedSdk.check.js
// Fails if the visitor email leaks into the iframe query string (server/CDN logs) or the pill's email gate breaks.
import assert from 'assert'
import { playerSrc } from './modal.js'
import { isAllowedEmail, matchPageRule, isVideoUrl } from './launcher.js'

const src = playerSrc('https://api.livedemo.ai', 'agent1', {
    host: 'https://acme.com',
    demoId: '635f1647fb0c61001ae02868',
    fragment: {
        email: 'jane@acme.com',
        q: 'Show me SSO',
        pageUrl: 'https://acme.com/pricing?utm_source=x',
        name: ''
    }
})
const url = new URL(src)
assert.strictEqual(url.pathname, '/agents/agent1/player')
assert.strictEqual(url.searchParams.get('embed'), '1')
assert.strictEqual(url.searchParams.get('host'), 'https://acme.com')
assert.strictEqual(url.searchParams.get('demo'), '635f1647fb0c61001ae02868')
assert.ok(!url.search.includes('jane'), 'email must not be in the query string')
const hash = new URLSearchParams(url.hash.slice(1))
assert.strictEqual(hash.get('email'), 'jane@acme.com')
assert.strictEqual(hash.get('q'), 'Show me SSO')
assert.strictEqual(hash.get('pageUrl'), 'https://acme.com/pricing?utm_source=x')
assert.ok(!hash.has('name'), 'empty values are dropped')

assert.ok(isAllowedEmail('jane@acme.com', true))
assert.ok(isAllowedEmail('jane@gmail.com', false))
assert.ok(!isAllowedEmail('jane@gmail.com', true), 'free mail must be rejected when work email is required')
assert.ok(!isAllowedEmail('jane@', false))
assert.ok(!isAllowedEmail('', false))

const rules = [{ urlPattern: '/pricing' }, { urlPattern: '/docs/*' }, { urlPattern: '*' }]
assert.strictEqual(matchPageRule(rules, '/pricing/'), 0)
assert.strictEqual(matchPageRule(rules, '/docs'), 1)
assert.strictEqual(matchPageRule(rules, '/docs/setup/sso'), 1)
assert.strictEqual(matchPageRule(rules, '/docsearch'), 2, '/docs/* is a path prefix, not a string prefix')
assert.strictEqual(matchPageRule([{ urlPattern: '/pricing' }], '/blog'), -1)
assert.strictEqual(matchPageRule([{ urlPattern: '/home/#pricing' }], '/home/', '#pricing'), 0)
assert.strictEqual(matchPageRule([{ urlPattern: '/home#pricing' }], '/home', ''), -1, 'hash rule needs the hash')
assert.strictEqual(matchPageRule([{ urlPattern: '/home' }], '/home', '#pricing'), 0, 'plain rule ignores the hash')
assert.ok(isVideoUrl('https://livedemo-cdn.s3.amazonaws.com/screen-videos/agent-embed-preview-x.mp4'))
assert.ok(isVideoUrl('https://cdn/x.WEBM?v=2'))
assert.ok(!isVideoUrl('https://livedemo-cdn.s3.amazonaws.com/story-images/agent-embed-preview-x.png'))
assert.ok(!isVideoUrl('https://cdn/mp4-thumb.jpg'))
assert.ok(!isVideoUrl(''))
console.log('embedSdk.check OK')
