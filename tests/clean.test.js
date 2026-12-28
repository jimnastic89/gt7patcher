'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { mkdir, mkdtemp, readFile, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { clean } = require('../clean.js');

const hash = text => createHash('sha256').update(text).digest('hex');
const spec = {
    path: 'sub/file.bin', required: true, size: 3, sha256: hash('new'),
    inputs: [{ size: 3, sha256: hash('old'), records: [[0, '6e6577']] }]
};

async function fixture(t) {
    const root = await mkdtemp(join(tmpdir(), 'clean-test-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    await mkdir(join(root, 'sub'));
    const input = join(root, spec.path);
    const output = join(root, 'out.zip');
    await writeFile(input, 'old');
    return { root, input, output };
}

test('writes just the restored entry and preserves the input and existing ZIP', async t => {
    const { root, input, output } = await fixture(t);
    const manifest = { files: [spec, { ...spec, path: 'optional', required: false }] };
    await clean(root, output, manifest);
    const zip = await readFile(output);
    assert.equal(zip.readUInt32LE(0), 0x04034b50);
    assert.equal(zip.readUInt16LE(zip.length - 12), 1);
    assert.equal(zip.toString('utf8', 30, 30 + spec.path.length + 3), spec.path + 'new');
    assert.equal(await readFile(input, 'utf8'), 'old');
    await assert.rejects(clean(root, output, manifest), { code: 'EEXIST' });
    assert.deepEqual(await readFile(output), zip);
});

for (const [name, files, error] of [
    ['missing required file', [spec, { ...spec, path: 'missing' }], /Missing required/],
    ['unsupported input', [spec, { ...spec, path: 'extra', required: false }], /Unsupported/],
    ['failed output verification', [{ ...spec, sha256: hash('bad') }], /verification failed/],
    ['already clean', [{ ...spec, sha256: hash('old') }], /already clean/]
]) {
    test(name + ' leaves no ZIP', async t => {
        const { root, output } = await fixture(t);
        await writeFile(join(root, 'extra'), '???');
        await assert.rejects(clean(root, output, { files }), error);
        await assert.rejects(readFile(output), { code: 'ENOENT' });
    });
}
