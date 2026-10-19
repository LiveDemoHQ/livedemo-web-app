// Self-check for player analytics routing — run: node src/injectScript/playerAnalytics.check.js
// Fails if a framed player stops posting to the host, double posts, or misses / repeats completion.
import assert from 'assert'

const posts = []
const host = { postMessage: message => posts.push(message) }

globalThis.window = { config: { storyId: 's1', STEPS: [{}, {}], storyDemo: { name: 'Demo' } } }
window.top = host
window.parent = host

const { default: emitPlayerEvent } = await import('./playerAnalytics.js')

emitPlayerEvent('livedemo_step_view', { step_number: 1, step_count: 2 })
assert.strictEqual(posts.length, 1, 'framed player posts once to the host')
assert.strictEqual(posts[0].type, 'livedemo:event')
assert.strictEqual(posts[0].properties.demo_id, 's1')

emitPlayerEvent('livedemo_step_view', { step_number: 2, step_count: 2 })
assert.deepStrictEqual(posts.map(post => post.name).slice(1), ['livedemo_step_view', 'livedemo_demo_complete'], 'last step also completes')
emitPlayerEvent('livedemo_step_view', { step_number: 2, step_count: 2 })
assert.strictEqual(posts.filter(post => post.name === 'livedemo_demo_complete').length, 1, 'completion fires once')

console.log('playerAnalytics.check: ok')
