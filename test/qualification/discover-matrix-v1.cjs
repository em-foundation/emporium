#!/usr/bin/env node
'use strict';

// Dry run only: read an existing EM•porium installation and emit JSON.
// Usage: node discover-matrix-v1.cjs /path/to/emporium > matrix.json
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

function directories(dir) {
    return fs.readdirSync(dir).sort().filter(name =>
        fs.statSync(path.join(dir, name)).isDirectory());
}

function readMatrix(root) {
    const workspace = path.join(root, 'workspace');
    const yaml = createRequire(path.join(root, 'package.json'))('js-yaml');
    const programs = [];
    const progDir = path.join(workspace, 'em.prog');

    // In RC-26.12, all 19 program entry points export em$run().
    for (const bucket of directories(progDir)) {
        const dir = path.join(progDir, bucket);
        for (const file of fs.readdirSync(dir).sort()) {
            if (!file.endsWith('.em.ts')) continue;
            const source = fs.readFileSync(path.join(dir, file), 'utf8');
            if (/^\s*export\s+function\s+em\$run\s*\(/m.test(source)) {
                programs.push(['em.prog', bucket, file].join('/'));
            }
        }
    }
    if (!programs.length) throw new Error('No program entry points found.');

    const configurations = [];
    const excludedPackages = [];
    for (const pkg of directories(workspace).filter(name => !name.startsWith('.'))) {
        const dir = path.join(workspace, pkg);
        if (!fs.existsSync(path.join(dir, 'em-package.ini'))) continue;
        const setups = fs.readdirSync(dir).sort()
            .filter(name => /^setup-.+\.ini$/.test(name) &&
                fs.statSync(path.join(dir, name)).isFile())
            .map(name => name.slice('setup-'.length, -'.ini'.length));

        const boards = [];
        for (const bucket of directories(dir)) {
            const file = path.join(dir, bucket, 'em-boards');
            if (!fs.existsSync(file)) continue;
            const definitions = yaml.load(fs.readFileSync(file, 'utf8'));
            if (!definitions || typeof definitions !== 'object' ||
                Array.isArray(definitions)) {
                throw new Error('Expected a board mapping in ' + file);
            }
            for (const board of Object.keys(definitions).sort()) {
                if (board === '$DEFAULTS') continue;
                if (board.startsWith('$')) {
                    throw new Error('Unrecognized special board key: ' + board);
                }
                if (!definitions[board] || typeof definitions[board] !== 'object' ||
                    Array.isArray(definitions[board])) {
                    throw new Error('Invalid board definition: ' + board);
                }
                boards.push({ board, distro: pkg + '://' + bucket });
            }
        }
        if (!boards.length) {
            if (setups.length) excludedPackages.push({
                package: pkg, setups, reason: 'No em-boards entries; outside initial board scope'
            });
            continue;
        }
        if (!setups.length) throw new Error('No setups for board package ' + pkg);
        if (new Set(boards.map(b => b.board)).size !== boards.length) {
            throw new Error('Duplicate board names within package ' + pkg);
        }
        for (const { board, distro } of boards) {
            for (const setup of setups) {
                configurations.push({ package: pkg, distro, board, setup: pkg + '://' + setup });
            }
        }
    }
    if (!configurations.length) throw new Error('No board/setup configurations found.');

    // Retain the literal board key (including the simulator suffix).
    // Compatibility and CLI acceptance are not inferred from discovery.
    const builds = configurations.flatMap(config =>
        programs.map(unit => ({ ...config, unit })));
    const inventory = {};
    for (const c of configurations) {
        inventory[c.package] ??= { boards: new Set(), setups: new Set(), configurations: 0 };
        const row = inventory[c.package];
        row.boards.add(c.board);
        row.setups.add(c.setup);
        row.configurations++;
    }
    const summary = Object.entries(inventory).map(([pkg, row]) => ({
        package: pkg, boards: row.boards.size, setups: row.setups.size,
        configurations: row.configurations, builds: row.configurations * programs.length
    }));

    return {
        schemaVersion: 1,
        emporiumRoot: root,
        mode: 'discovery-only',
        programCount: programs.length,
        configurationCount: configurations.length,
        buildCount: builds.length,
        summary, excludedPackages, programs, configurations, builds
    };
}

try {
    if (process.argv.length !== 3) {
        throw new Error('Usage: node discover-matrix-v1.cjs /path/to/emporium');
    }
    const matrix = readMatrix(path.resolve(process.argv[2]));
    console.error('Programs: ' + matrix.programCount +
        ' | Board/setup combinations: ' + matrix.configurationCount +
        ' | Candidate builds: ' + matrix.buildCount);
    for (const row of matrix.summary) {
        console.error(row.package + ': ' + row.boards + ' boards x ' +
            row.setups + ' setups = ' + row.builds + ' builds');
    }
    for (const item of matrix.excludedPackages) {
        console.error('Excluded ' + item.package + ': ' + item.reason);
    }
    console.log(JSON.stringify(matrix, null, 2));
} catch (error) {
    console.error('Discovery failed: ' + error.message);
    process.exitCode = 1;
}
