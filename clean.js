'use strict';

const { openAsBlob } = require('node:fs');
const { lstat, open, unlink } = require('node:fs/promises');
const { basename, join } = require('node:path');
const { handle } = require('./web/cleaner-worker.js');

async function clean(root, output, manifest) {
    // Match the browser's file list, but require paths relative to the game root.
    const files = [];
    const specs = manifest.files.filter(spec => !spec.unchanged);
    for (const spec of specs) {
        const path = join(root, spec.path);
        let stat;
        try {
            stat = await lstat(path);
        } catch (err) {
            if (err.code === 'ENOENT') continue;
            throw err;
        }
        if (!stat.isFile()) throw Error('Expected a regular file: ' + spec.path);
        files.push(new File([await openAsBlob(path)], basename(path)));
    }

    let scan, archive;
    let unsupported = false;
    function receive(message) {
        if (message.type === 'row') {
            const { path, label, kind } = message.row;
            console.log(path + ': ' + label);
            if (kind === 'unsupported') unsupported = true;
        }
        if (message.type === 'scanned') scan = message;
        if (message.type === 'complete') archive = message.blob;
    }
    await handle({ type: 'scan', files, manifest: { ...manifest, files: specs } }, receive);
    if (scan.missingRequired) throw Error('Missing required files: ' + scan.missingRequired);
    if (unsupported) throw Error('Unsupported input');
    if (!scan.ready) throw Error('All supplied files are already clean');
    await handle({ type: 'convert' }, receive);

    // Write only after the worker has verified every restored file.
    const dest = await open(output, 'wx', 0o600);
    try {
        await dest.writeFile(archive.stream());
        await dest.close();
    } catch (err) {
        await dest.close();
        await unlink(output);
        throw err;
    }
    console.log('Wrote ' + scan.count + ' restored file(s) to ' + output);
}

if (require.main === module) {
    const args = process.argv.slice(2);
    if (args.length !== 2) {
        console.error('Usage: node clean.js <game-folder> <new-output.zip>');
        process.exitCode = args.length === 1 && args[0] === '--help' ? 0 : 1;
    } else {
        clean(args[0], args[1], require('./data/cleaner.json')).catch(err => {
            console.error(err.message);
            process.exitCode = 1;
        });
    }
}

module.exports = { clean };
