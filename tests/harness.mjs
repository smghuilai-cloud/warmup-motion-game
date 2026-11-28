// Minimal in-process test harness. `node --test` spawns child processes with
// pipes, which some Windows sandboxes deny; this runner stays in one process.

const tests = [];

export function test(name, fn) {
  tests.push({ name, fn });
}

export async function run() {
  let failed = 0;
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  ok  ${name}`);
    } catch (err) {
      failed += 1;
      console.error(`  FAIL ${name}`);
      console.error(`       ${err.message}`);
      if (err.expected !== undefined) {
        console.error(`       expected: ${JSON.stringify(err.expected)}`);
        console.error(`       actual:   ${JSON.stringify(err.actual)}`);
      }
    }
  }
  console.log(`\n${tests.length - failed} passed, ${failed} failed`);
  if (failed) process.exitCode = 1;
}
